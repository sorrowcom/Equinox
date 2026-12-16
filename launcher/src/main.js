// Equinox Launcher main process: supervises the Equinox server (run on Electron's own Node via
// ELECTRON_RUN_AS_NODE), restarts it after crashes, and feeds status, stats and logs to the UI.
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, clipboard } = require("electron");
const { fork } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const REPO = "sorrowcom/Equinox";
const VERSION = app.getVersion();

if (!app.requestSingleInstanceLock()) app.quit();

const userDir = app.getPath("userData");
const settingsFile = path.join(userDir, "settings.json");
const logDir = path.join(userDir, "logs");
const DEFAULTS = { port: 8080, lan: false, autoStart: true, openOnStart: false, closeToTray: true, checkUpdates: true };

function loadSettings() {
	try {
		return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile, "utf8")) };
	} catch {
		return { ...DEFAULTS };
	}
}
let settings = loadSettings();
const saveSettings = () => fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));

// Packaged: resources/server. Development: launcher/resources/server (npm run prepare-server).
const serverRoot = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", "resources", "server");
const serverEntry = path.join(serverRoot, "server", "index.js");

// ---- logs: in-memory ring for the UI plus a size-capped file ----
const LOG_MAX = 1500;
const logs = [];
fs.mkdirSync(logDir, { recursive: true });
const logFile = path.join(logDir, "server.log");
try {
	if (fs.statSync(logFile).size > 2 * 1024 * 1024) fs.renameSync(logFile, logFile + ".1");
} catch {}
const logStream = fs.createWriteStream(logFile, { flags: "a" });
function log(line, level = "info") {
	const entry = { t: Date.now(), level, line: String(line).replace(/\s+$/, "") };
	if (!entry.line) return;
	logs.push(entry);
	if (logs.length > LOG_MAX) logs.shift();
	logStream.write(`${new Date(entry.t).toISOString()} ${level.toUpperCase()} ${entry.line}\n`);
	send("log", entry);
}

// ---- server supervision ----
let child = null;
let state = "stopped"; // stopped | starting | running | stopping | crashed
let port = null;
let startedAt = 0;
let lastError = "";
let wantRunning = false;
let crashes = [];
let restartTimer = null;
let adminToken = randomBytes(24).toString("base64url");

function setState(s, err = "") {
	state = s;
	if (err) lastError = err;
	if (s === "running") lastError = "";
	send("state", snapshot());
	updateTray();
}

function snapshot() {
	return { state, port, pid: child?.pid ?? null, startedAt, lastError, settings, urls: urls(), version: VERSION, serverPresent: fs.existsSync(serverEntry) };
}

function urls() {
	if (!port) return [];
	const list = [{ label: "This computer", url: `http://localhost:${port}`, works: true }];
	if (settings.lan) {
		for (const n of Object.values(os.networkInterfaces()).flat()) {
			if (n && n.family === "IPv4" && !n.internal) list.push({ label: "Other devices (needs HTTPS to proxy)", url: `http://${n.address}:${port}`, works: false });
		}
	}
	return list;
}

function portFree(p, host) {
	return new Promise((resolve) => {
		const s = net.createServer();
		s.once("error", () => resolve(false));
		s.once("listening", () => s.close(() => resolve(true)));
		s.listen(p, host);
	});
}

async function findPort(from, host) {
	for (let p = from; p < from + 20; p++) if (await portFree(p, host)) return p;
	return null;
}

async function start() {
	if (child) return;
	clearTimeout(restartTimer);
	wantRunning = true;
	if (!fs.existsSync(serverEntry)) return setState("crashed", "Server files are missing from this installation. Reinstall Equinox Launcher.");
	setState("starting");
	const host = settings.lan ? "0.0.0.0" : "127.0.0.1";
	const p = await findPort(settings.port, host);
	if (!p) return setState("crashed", `Ports ${settings.port}–${settings.port + 19} are all in use. Choose another port in Settings.`);
	if (p !== settings.port) log(`Port ${settings.port} is in use; using ${p} instead.`, "warn");
	adminToken = randomBytes(24).toString("base64url");
	child = fork(serverEntry, [], {
		cwd: serverRoot,
		stdio: ["ignore", "pipe", "pipe", "ipc"],
		env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production", PORT: String(p), HOST: host, EQUINOX_ADMIN_TOKEN: adminToken, EQUINOX_LOG_LEVEL: "warn", EQUINOX_FORCE_HTTPS: "false" },
	});
	const proc = child;
	proc.stdout.on("data", (d) => String(d).split("\n").forEach((l) => log(l)));
	proc.stderr.on("data", (d) => String(d).split("\n").forEach((l) => log(l, "error")));
	proc.on("message", (m) => {
		if (m && m.type === "ready") {
			port = m.port;
			startedAt = Date.now();
			setState("running");
			if (settings.openOnStart && !openedOnce) {
				openedOnce = true;
				shell.openExternal(`http://localhost:${port}`);
			}
		}
	});
	proc.on("exit", (code, signal) => {
		if (child === proc) child = null;
		port = null;
		if (!wantRunning) return setState("stopped");
		// Unexpected exit: restart with backoff, give up after 5 crashes in 2 minutes.
		const now = Date.now();
		crashes = crashes.filter((t) => now - t < 120_000).concat(now);
		log(`Server exited unexpectedly (${signal || `code ${code}`}).`, "error");
		if (crashes.length >= 5) {
			wantRunning = false;
			return setState("crashed", "The server crashed 5 times in 2 minutes. Check the logs, then start it again.");
		}
		const delay = Math.min(30_000, 1000 * 2 ** (crashes.length - 1));
		setState("crashed", `Server stopped unexpectedly. Restarting in ${Math.round(delay / 1000)}s.`);
		restartTimer = setTimeout(start, delay);
	});
}
let openedOnce = false;

function stop() {
	wantRunning = false;
	clearTimeout(restartTimer);
	if (!child) return Promise.resolve(setState("stopped"));
	setState("stopping");
	const proc = child;
	return new Promise((resolve) => {
		const kill = setTimeout(() => proc.kill("SIGKILL"), 6000);
		proc.once("exit", () => {
			clearTimeout(kill);
			resolve();
		});
		try {
			proc.send({ type: "shutdown" });
		} catch {
			proc.kill();
		}
	});
}

async function restart() {
	await stop();
	crashes = [];
	await start();
}

// ---- stats: server-reported numbers, CPU % from the delta of cumulative cpuUsage ----
let lastCpu = null;
async function pollStats() {
	if (state !== "running" || !port) return;
	try {
		const ctl = AbortSignal.timeout(2500);
		const [h, s] = await Promise.all([
			fetch(`http://127.0.0.1:${port}/api/health`, { signal: ctl }),
			fetch(`http://127.0.0.1:${port}/api/admin/stats`, { headers: { Authorization: `Bearer ${adminToken}` }, signal: ctl }),
		]);
		const stats = await s.json();
		const cpuTotal = stats.cpu.user + stats.cpu.system;
		let cpuPct = null;
		if (lastCpu) cpuPct = Math.max(0, (cpuTotal - lastCpu.v) / ((Date.now() - lastCpu.t) * 1000)) * 100;
		lastCpu = { v: cpuTotal, t: Date.now() };
		send("stats", { healthy: h.ok, cpuPct, ...stats });
	} catch (e) {
		send("stats", { healthy: false, error: String(e.message || e) });
	}
}

// ---- updates: compares against the latest GitHub release; never downloads anything itself ----
async function checkUpdate() {
	try {
		const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "Equinox-Launcher" }, signal: AbortSignal.timeout(8000) });
		if (!r.ok) return { ok: false, error: `GitHub returned ${r.status}` };
		const rel = await r.json();
		const latest = String(rel.tag_name || "").replace(/^v/, "");
		return { ok: true, current: VERSION, latest, newer: newer(latest, VERSION), url: rel.html_url };
	} catch (e) {
		return { ok: false, error: String(e.message || e) };
	}
}
function newer(a, b) {
	const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
	for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
	return false;
}

// ---- window and tray ----
let win = null;
let tray = null;
let quitting = false;
function send(ch, data) {
	if (win && !win.isDestroyed()) win.webContents.send(ch, data);
}

function createWindow() {
	win = new BrowserWindow({
		width: 940,
		height: 720,
		minWidth: 720,
		minHeight: 560,
		backgroundColor: "#060608",
		title: "Equinox Launcher",
		icon: path.join(__dirname, "..", "build", "icon.png"),
		autoHideMenuBar: true,
		show: false,
		webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
	});
	win.loadFile(path.join(__dirname, "..", "ui", "index.html"));
	win.once("ready-to-show", () => win.show());
	win.on("close", (e) => {
		if (!quitting && settings.closeToTray && tray) {
			e.preventDefault();
			win.hide();
		}
	});
	// The UI never navigates; links open in the user's browser.
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (/^https?:\/\//.test(url)) shell.openExternal(url);
		return { action: "deny" };
	});
	win.webContents.on("will-navigate", (e) => e.preventDefault());
}

function updateTray() {
	if (!tray) return;
	const running = state === "running";
	tray.setToolTip(`Equinox Launcher: ${state}${running ? ` on port ${port}` : ""}`);
	tray.setContextMenu(Menu.buildFromTemplate([
		{ label: running ? `Running on port ${port}` : `Server ${state}`, enabled: false },
		{ type: "separator" },
		{ label: "Open Equinox", enabled: running, click: () => shell.openExternal(`http://localhost:${port}`) },
		{ label: "Show launcher", click: () => (win ? win.show() : createWindow()) },
		{ label: running ? "Stop server" : "Start server", click: () => (running ? stop() : start()) },
		{ label: "Restart server", enabled: running, click: restart },
		{ type: "separator" },
		{ label: "Quit", click: () => app.quit() },
	]));
}

ipcMain.handle("snapshot", () => snapshot());
ipcMain.handle("logs", () => logs);
ipcMain.handle("start", () => start());
ipcMain.handle("stop", () => stop());
ipcMain.handle("restart", () => restart());
ipcMain.handle("open", () => port && shell.openExternal(`http://localhost:${port}`));
ipcMain.handle("copy", (_e, text) => clipboard.writeText(String(text)));
ipcMain.handle("openLogs", () => shell.openPath(logDir));
ipcMain.handle("openUrl", (_e, url) => /^https:\/\/github\.com\//.test(url) && shell.openExternal(url));
ipcMain.handle("checkUpdate", () => checkUpdate());
ipcMain.handle("setSettings", async (_e, patch) => {
	const clean = {};
	if (Number.isInteger(patch.port) && patch.port >= 1024 && patch.port <= 65535) clean.port = patch.port;
	for (const k of ["lan", "autoStart", "openOnStart", "closeToTray", "checkUpdates"]) if (typeof patch[k] === "boolean") clean[k] = patch[k];
	const needsRestart = ("port" in clean && clean.port !== settings.port) || ("lan" in clean && clean.lan !== settings.lan);
	settings = { ...settings, ...clean };
	saveSettings();
	send("state", snapshot());
	return { needsRestart: needsRestart && state === "running" };
});

app.on("second-instance", () => {
	if (!win) createWindow();
	win.show();
	win.focus();
});

app.whenReady().then(() => {
	createWindow();
	const icon = nativeImage.createFromPath(path.join(__dirname, "..", "build", "icon.png")).resize({ width: 16, height: 16 });
	tray = new Tray(icon);
	tray.on("click", () => (win ? win.show() : createWindow()));
	updateTray();
	log(`Equinox Launcher ${VERSION} (Electron ${process.versions.electron}, Node ${process.versions.node})`);
	if (settings.autoStart) start();
	setInterval(pollStats, 2000);
});

app.on("before-quit", async (e) => {
	if (quitting) return;
	quitting = true;
	if (child) {
		e.preventDefault();
		await stop();
		app.quit();
	}
});
app.on("window-all-closed", () => {
	if (!tray || !settings.closeToTray) app.quit();
});
process.on("uncaughtException", (err) => log(`Launcher error: ${err.stack || err}`, "error"));
