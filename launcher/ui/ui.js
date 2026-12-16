const $ = (id) => document.getElementById(id);
const api = window.launcher;
let snap = null;

const LABEL = { stopped: "Server stopped", starting: "Starting server…", running: "Server running", stopping: "Stopping…", crashed: "Server stopped unexpectedly" };

function fmtUptime(s) {
	if (s == null) return "–";
	const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
	return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}
const fmtMB = (b) => `${(b / 1048576).toFixed(0)} MB`;

function renderState(s) {
	snap = s;
	$("ver").textContent = `v${s.version}`;
	$("dot").dataset.s = s.state;
	$("stateText").textContent = LABEL[s.state] || s.state;
	const d = $("stateDetail");
	d.classList.toggle("err", !!s.lastError);
	d.textContent = s.lastError || (s.state === "running" ? `Listening on port ${s.port}${s.settings.lan ? " (local network)" : " (this computer only)"}` : s.state === "stopped" ? "Start it to use Equinox in your browser." : "");
	const running = s.state === "running";
	$("open").disabled = !running;
	$("toggle").textContent = running || s.state === "starting" ? "Stop server" : "Start server";
	$("toggle").disabled = s.state === "stopping";
	$("restart").disabled = !running;
	if (!running) for (const k of ["mHealth", "mUptime", "mCpu", "mMem", "mConn"]) $(k).textContent = "–";

	const ul = $("urls");
	ul.replaceChildren();
	if (!s.urls.length) {
		const li = document.createElement("li");
		li.className = "empty";
		li.textContent = "Available once the server is running.";
		ul.append(li);
	}
	for (const u of s.urls) {
		const li = document.createElement("li");
		const lbl = document.createElement("span");
		lbl.className = "lbl";
		lbl.textContent = u.label;
		const code = document.createElement("code");
		code.textContent = u.url;
		const b = document.createElement("button");
		b.className = "ghost";
		b.textContent = "Copy";
		b.onclick = async () => {
			await api.copy(u.url);
			b.textContent = "Copied";
			setTimeout(() => (b.textContent = "Copy"), 1200);
		};
		li.append(lbl, code, b);
		ul.append(li);
	}

	const st = s.settings;
	if (document.activeElement !== $("port")) $("port").value = st.port;
	for (const k of ["lan", "autoStart", "openOnStart", "closeToTray", "checkUpdates"]) $(k).checked = st[k];
}

function renderStats(x) {
	if (!snap || snap.state !== "running") return;
	$("mHealth").textContent = x.healthy ? "Healthy" : "Not responding";
	if (x.error) return;
	$("mUptime").textContent = fmtUptime(x.uptime);
	$("mCpu").textContent = x.cpuPct == null ? "…" : `${x.cpuPct.toFixed(1)}%`;
	$("mMem").textContent = fmtMB(x.memory.rss);
	$("mConn").textContent = `${x.connections.active}`;
}

const logEl = $("log");
function addLog(e) {
	if ($("errorsOnly").checked && e.level !== "error") return;
	const atBottom = logEl.scrollTop + logEl.clientHeight >= logEl.scrollHeight - 8;
	const line = document.createElement("div");
	if (e.level === "error") line.className = "e";
	else if (e.level === "warn") line.className = "w";
	line.textContent = `${new Date(e.t).toLocaleTimeString()}  ${e.line}`;
	logEl.append(line);
	while (logEl.childElementCount > 1500) logEl.firstChild.remove();
	if (atBottom) logEl.scrollTop = logEl.scrollHeight;
}
async function reloadLogs() {
	logEl.replaceChildren();
	(await api.logs()).forEach(addLog);
}

$("open").onclick = () => api.open();
$("toggle").onclick = () => (snap && (snap.state === "running" || snap.state === "starting") ? api.stop() : api.start());
$("restart").onclick = () => api.restart();
$("openLogs").onclick = () => api.openLogs();
$("errorsOnly").onchange = reloadLogs;

async function saveSetting(patch) {
	const r = await api.setSettings(patch);
	const note = $("settingsNote");
	note.hidden = !r.needsRestart;
	note.textContent = "Restart the server to apply the new port or network setting.";
}
$("port").onchange = () => {
	const p = Number($("port").value);
	if (Number.isInteger(p) && p >= 1024 && p <= 65535) saveSetting({ port: p });
	else $("port").value = snap.settings.port;
};
for (const k of ["lan", "autoStart", "openOnStart", "closeToTray", "checkUpdates"]) $(k).onchange = () => saveSetting({ [k]: $(k).checked });

async function checkUpdate() {
	const r = await api.checkUpdate();
	if (!r.ok || !r.newer) return;
	const el = $("update");
	el.hidden = false;
	el.textContent = `Version ${r.latest} is available.`;
	const b = document.createElement("button");
	b.className = "ghost";
	b.textContent = "View release";
	b.onclick = () => api.openUrl(r.url);
	el.append(b);
}

api.onState(renderState);
api.onStats(renderStats);
api.onLog(addLog);
api.snapshot().then((s) => {
	renderState(s);
	if (s.settings.checkUpdates) checkUpdate();
});
reloadLogs();
