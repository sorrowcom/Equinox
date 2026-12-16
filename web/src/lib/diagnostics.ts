// Connection diagnostics: each check reports what it actually measured.
import { engineState, serviceWorkerSupported, startEngine } from "../proxy/engine";

export type DiagResult = { name: string; ok: boolean; warn?: boolean; detail: string };

async function timed<T>(fn: () => Promise<T>): Promise<[T, number]> {
	const t = performance.now();
	const v = await fn();
	return [v, Math.round(performance.now() - t)];
}

export async function runDiagnostics(): Promise<DiagResult[]> {
	const out: DiagResult[] = [];
	out.push({ name: "Secure context", ok: window.isSecureContext, detail: window.isSecureContext ? "HTTPS or localhost" : "Not secure: service workers are unavailable. Use HTTPS." });
	out.push({ name: "Service workers", ok: serviceWorkerSupported(), detail: serviceWorkerSupported() ? "Supported" : "Unavailable in this browser or mode (some private windows disable them)" });
	try {
		const [r, ms] = await timed(() => fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(6000) }));
		const d = await r.json();
		out.push({ name: "Server", ok: r.ok, detail: `${r.status} in ${ms} ms, version ${d.version}, up ${d.uptime}s` });
	} catch (e) {
		out.push({ name: "Server", ok: false, detail: `Unreachable: ${(e as Error).message}` });
	}
	try {
		const [ok, ms] = await timed(
			() =>
				new Promise<boolean>((resolve) => {
					const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/wisp/`);
					ws.binaryType = "arraybuffer";
					const t = setTimeout(() => (ws.close(), resolve(false)), 6000);
					ws.onmessage = () => (clearTimeout(t), ws.close(), resolve(true));
					ws.onerror = () => (clearTimeout(t), resolve(false));
				}),
		);
		out.push({ name: "Wisp relay (WebSocket)", ok, detail: ok ? `Connected in ${ms} ms` : "Couldn't open the WebSocket. A firewall or reverse proxy may be blocking WebSocket upgrades." });
	} catch {
		out.push({ name: "Wisp relay (WebSocket)", ok: false, detail: "WebSocket unavailable" });
	}
	const reg = await navigator.serviceWorker?.getRegistration?.("/");
	out.push({ name: "Service worker state", ok: !!reg?.active, warn: !reg?.active, detail: reg?.active ? `Active (${reg.active.scriptURL.replace(location.origin, "")})` : "Not registered yet; it registers on first page load" });
	try {
		const [, ms] = await timed(() => startEngine());
		out.push({ name: "Proxy engine", ok: true, detail: `Ready (${ms} ms)` });
	} catch {
		out.push({ name: "Proxy engine", ok: false, detail: engineState().error || "Failed to start" });
	}
	return out;
}
