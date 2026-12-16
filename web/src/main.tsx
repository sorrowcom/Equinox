// Temporary smoke test for the proxy engine; replaced by the full app.
import { createFrame, startEngine } from "./proxy/engine";

const root = document.getElementById("root")!;
root.innerHTML = `<form id="f"><input id="u" value="https://example.com" style="width:400px"/><button>go</button></form><p id="s">idle</p><iframe id="fr" style="width:100%;height:80vh;border:0;background:#fff"></iframe>`;
const s = document.getElementById("s")!;
const fr = document.getElementById("fr") as HTMLIFrameElement;
let frame: Awaited<ReturnType<typeof createFrame>> | null = null;
document.getElementById("f")!.addEventListener("submit", async (e) => {
	e.preventDefault();
	try {
		s.textContent = "starting";
		await startEngine();
		frame ||= await createFrame(fr, false, { onUrl: (u) => (s.textContent = "url " + u), onNewTab: () => {}, onLoad: () => (s.textContent += " loaded") });
		frame.go((document.getElementById("u") as HTMLInputElement).value);
	} catch (err) {
		s.textContent = "error " + err;
	}
});
