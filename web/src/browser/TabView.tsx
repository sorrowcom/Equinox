// One proxied tab. The iframe stays mounted while the tab is in the background so its page state
// survives tab switches; suspended tabs unmount it and reload on activation.
import { memo, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RotateCw, ShieldAlert, ExternalLink, Moon } from "lucide-react";
import { createFrame, readFrameMeta, type ScramFrame } from "../proxy/engine";
import { useStore, type Tab } from "../state/store";
import { HOME, hostOf, unproxy } from "../lib/url";
import { registerFrame, setMuted, unregisterFrame } from "./frames";
import { handleKey, openExternally } from "./actions";
import { compatOf, siteForUrl } from "../lib/sites";

const SLOW_MS = 20_000;

function ProxyTab({ tab, active }: { tab: Tab; active: boolean }) {
	const ref = useRef<HTMLIFrameElement>(null);
	const frameRef = useRef<ScramFrame | null>(null);
	const navSeen = useRef(-1);
	const [slow, setSlow] = useState(false);
	const update = useStore((s) => s.updateTab);

	// Create the Scramjet frame once per mount.
	useEffect(() => {
		let disposed = false;
		const el = ref.current!;
		const id = tab.id;
		const S = useStore.getState;
		createFrame(el, tab.private, {
			onUrl(url) {
				const real = unproxy(url);
				if (!/^https?:/.test(real)) return;
				const t = S().tabs.find((x) => x.id === id);
				if (t && t.url !== real) S().updateTab(id, { url: real });
			},
			onNewTab(url) {
				S().newTab(url, { private: tab.private, after: id, background: false });
			},
			onLoad() {
				const meta = readFrameMeta(el);
				const t = S().tabs.find((x) => x.id === id);
				if (!t) return;
				// Scramjet reports real URLs; load the icon through this frame's proxy prefix so it
				// never contacts the site directly. Without <link rel=icon>, try /favicon.ico.
				let favicon: string | undefined;
				try {
					const real = meta.favicon && /^https?:/.test(meta.favicon) ? meta.favicon : new URL(t.url).origin + "/favicon.ico";
					const prefix = frameRef.current?.prefix;
					if (prefix) favicon = prefix + encodeURIComponent(real);
				} catch {}
				const title = meta.title || hostOf(t.url) || t.url;
				S().updateTab(id, { loading: false, title, favicon, error: undefined });
				if (!t.private) S().addHistory({ url: t.url, title, favicon });
				if (t.muted) setMuted(id, true);
				// Shortcuts must keep working while focus is inside the page.
				try {
					const w = el.contentWindow!;
					w.addEventListener("keydown", (e) => handleKey(e), true);
					w.addEventListener("pagehide", () => S().updateTab(id, { loading: true }));
				} catch {}
			},
		})
			.then((frame) => {
				if (disposed) return;
				frameRef.current = frame;
				registerFrame(id, { frame, el });
				navSeen.current = useStore.getState().tabs.find((x) => x.id === id)?.navSeq ?? 0;
				frame.go(useStore.getState().tabs.find((x) => x.id === id)!.url);
			})
			.catch((err) => update(id, { loading: false, error: err instanceof Error ? err.message : String(err) }));
		return () => {
			disposed = true;
			unregisterFrame(id);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [tab.id]);

	// Navigate when the address bar (or anything else) bumps navSeq.
	useEffect(() => {
		const f = frameRef.current;
		if (!f || tab.navSeq === navSeen.current) return;
		navSeen.current = tab.navSeq;
		if (tab.url !== HOME) f.go(tab.url);
	}, [tab.navSeq, tab.url]);

	useEffect(() => {
		if (!tab.loading) return setSlow(false);
		const t = setTimeout(() => setSlow(true), SLOW_MS);
		return () => clearTimeout(t);
	}, [tab.loading, tab.navSeq]);

	const site = siteForUrl(tab.url);
	const compat = site ? compatOf(site.id) : null;

	return (
		<div className={`absolute inset-0 ${active ? "" : "pointer-events-none invisible"}`} aria-hidden={!active}>
			<iframe ref={ref} className="eqx-frame" title={tab.title} allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture" allowFullScreen />
			<AnimatePresence>
				{tab.error && <ErrorView key="err" title="Equinox couldn't start the proxy" detail={tab.error} onRetry={() => location.reload()} />}
				{!tab.error && slow && tab.loading && (
					<motion.div
						key="slow"
						initial={{ opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0 }}
						className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-[var(--radius-md)] border border-line bg-umbra-2/95 px-4 py-2.5 text-[12.5px] text-silver shadow-xl"
					>
						<span>{hostOf(tab.url)} is taking longer than usual.</span>
						{compat && compat.status !== "works" && compat.status !== "untested" && <span className="text-warn">Known issue: {compat.note || compat.status}</span>}
						<button className="flex items-center gap-1.5 text-corona hover:text-dawn" onClick={() => frameRef.current?.reload()}>
							<RotateCw size={13} /> Retry
						</button>
						<button className="flex items-center gap-1.5 text-corona hover:text-dawn" onClick={() => openExternally(tab.id)}>
							<ExternalLink size={13} /> Open directly
						</button>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}

export function ErrorView({ title, detail, onRetry }: { title: string; detail: string; onRetry: () => void }) {
	return (
		<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-void">
			<div className="max-w-md px-6 text-center">
				<ShieldAlert size={28} strokeWidth={1.5} className="mx-auto text-danger" />
				<h2 className="mt-4 text-[17px] font-medium">{title}</h2>
				<p className="mt-2 text-[13px] leading-relaxed text-silver">{detail}</p>
				<button onClick={onRetry} className="mt-5 inline-flex items-center gap-2 rounded-[var(--radius-sm)] bg-corona px-3.5 py-1.5 text-[13px] font-medium text-void hover:bg-white">
					<RotateCw size={14} /> Try again
				</button>
			</div>
		</motion.div>
	);
}

function SuspendedView({ tab }: { tab: Tab }) {
	return (
		<div className="absolute inset-0 grid place-items-center bg-void">
			<div className="text-center text-[13px] text-silver">
				<Moon size={22} strokeWidth={1.5} className="mx-auto text-mute" />
				<p className="mt-3">This tab was suspended to save memory.</p>
				<button className="mt-3 text-corona underline-offset-4 hover:underline" onClick={() => useStore.getState().activate(tab.id)}>
					Reload {hostOf(tab.url)}
				</button>
			</div>
		</div>
	);
}

export const TabView = memo(function TabView({ tab, active }: { tab: Tab; active: boolean }) {
	if (tab.url === HOME) return null;
	if (tab.suspended) return active ? <SuspendedView tab={tab} /> : null;
	return <ProxyTab tab={tab} active={active} />;
});
