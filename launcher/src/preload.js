// Narrow bridge between the sandboxed UI and the main process.
const { contextBridge, ipcRenderer } = require("electron");

const on = (ch) => (cb) => {
	const h = (_e, d) => cb(d);
	ipcRenderer.on(ch, h);
	return () => ipcRenderer.removeListener(ch, h);
};

contextBridge.exposeInMainWorld("launcher", {
	snapshot: () => ipcRenderer.invoke("snapshot"),
	logs: () => ipcRenderer.invoke("logs"),
	start: () => ipcRenderer.invoke("start"),
	stop: () => ipcRenderer.invoke("stop"),
	restart: () => ipcRenderer.invoke("restart"),
	open: () => ipcRenderer.invoke("open"),
	copy: (t) => ipcRenderer.invoke("copy", t),
	openLogs: () => ipcRenderer.invoke("openLogs"),
	openUrl: (u) => ipcRenderer.invoke("openUrl", u),
	checkUpdate: () => ipcRenderer.invoke("checkUpdate"),
	setSettings: (p) => ipcRenderer.invoke("setSettings", p),
	onState: on("state"),
	onStats: on("stats"),
	onLog: on("log"),
});
