// The new-tab page: horizon globe, wordmark, search, quick access, recents and status.
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { EyeOff, LayoutGrid, Clock, TrendingUp } from "lucide-react";
import { useStore } from "../state/store";
import { Wordmark } from "./Wordmark";
import { Omnibox } from "../browser/Omnibox";
import { QuickAccess } from "./QuickAccess";
import { SiteIcon } from "../components/ui/SiteIcon";
import { displayUrl, hostOf } from "../lib/url";
import { openUrl } from "../browser/actions";
import { rise, stagger } from "../lib/motion";
import { useServerStatus } from "../lib/status";
import { engineState, onEngineState } from "../proxy/engine";
import { siteForUrl } from "../lib/sites";
import { webglSupported } from "../lib/perf";
import { GRAPHICS_PRESETS } from "../state/store";

const Globe = lazy(() => import("./Globe"));

function Starfield() {
	const stars = useMemo(() => Array.from({ length: 90 }, () => ({ x: Math.random() * 100, y: Math.random() * 100, s: Math.random() * 1.4 + 0.3, o: Math.random() * 0.6 + 0.15 })), []);
	return (
		<svg className="absolute inset-0 h-full w-full" aria-hidden="true">
			{stars.map((s, i) => (
				<circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.s} fill="var(--color-silver)" opacity={s.o} />
			))}
		</svg>
	);
}

function Background({ visible }: { visible: boolean }) {
	const st = useStore((s) => s.settings);
	const setSettings = useStore((s) => s.setSettings);
	const [hidden, setHidden] = useState(document.hidden);
	useEffect(() => {
		const v = () => setHidden(document.hidden);
		document.addEventListener("visibilitychange", v);
		return () => document.removeEventListener("visibilitychange", v);
	}, []);
	// Adaptive quality: if the globe can't hold ~40fps, step the graphics preset down once.
	const onFps = (fps: number) => {
		if (!st.graphics.autoAdapt || fps > 40) return;
		const g = st.graphics;
		if (g.globeQuality === "high") setSettings({ graphics: { ...GRAPHICS_PRESETS.balanced } });
		else if (g.globeQuality === "medium") setSettings({ graphics: { ...GRAPHICS_PRESETS.performance } });
	};
	const reduce = document.documentElement.dataset.reducedMotion === "true";
	return (
		<div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
			{/* Low, cool light from the horizon. */}
			<div className="absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(60%_55%_at_50%_100%,color-mix(in_oklab,var(--accent-a)_14%,transparent),transparent_70%)]" />
			{st.background === "starfield" && <Starfield />}
			{st.background === "image" && st.backgroundImage && <div className="absolute inset-0 bg-cover bg-center opacity-60" style={{ backgroundImage: `url("${st.backgroundImage.replace(/"/g, "")}")` }} />}
			{st.background === "globe" && st.homeShowGlobe && webglSupported() && (
				<Suspense fallback={null}>
					<motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}>
						<Globe
							quality={st.graphics.globeQuality}
							particles={st.graphics.particles}
							dpr={st.graphics.dpr}
							accentA={st.accentA}
							accentB={st.accentB}
							paused={!visible || hidden || reduce}
							onFps={onFps}
						/>
					</motion.div>
				</Suspense>
			)}
			<div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-void to-transparent" />
		</div>
	);
}

function StatusLine() {
	const server = useServerStatus();
	const [eng, setEng] = useState(engineState().state);
	useEffect(() => {
		const off = onEngineState(setEng);
		return () => void off();
	}, []);
	const ok = server.online;
	return (
		<div className="flex items-center gap-4 text-[11.5px] text-mute">
			<span className="flex items-center gap-1.5">
				<span className={`size-1.5 rounded-full ${ok ? "bg-ok" : server.checked ? "bg-danger" : "bg-mute"}`} />
				{ok ? "Server online" : server.checked ? "Server unreachable" : "Checking server"}
				{ok && server.latency != null && <span className="tabular-nums">{server.latency} ms</span>}
			</span>
			<span className="hidden sm:inline">Proxy {eng === "ready" ? "ready" : eng === "starting" ? "starting" : eng === "error" ? "failed to start" : "starts on first visit"}</span>
			<span className="hidden sm:inline">v{__APP_VERSION__}</span>
		</div>
	);
}

function Recents() {
	const history = useStore((s) => s.history);
	const recent = history.slice(0, 6);
	const frequent = useMemo(() => [...history].sort((a, b) => b.visits - a.visits).filter((h) => h.visits > 1).slice(0, 6), [history]);
	if (!recent.length) return null;
	const Row = ({ title, icon: I, items }: { title: string; icon: typeof Clock; items: typeof recent }) => (
		<div className="min-w-0 flex-1">
			<h3 className="mb-1.5 flex items-center gap-1.5 text-[11.5px] text-mute">
				<I size={12} /> {title}
			</h3>
			<ul className="flex flex-col">
				{items.map((h) => (
					<li key={h.url}>
						<button onClick={(e) => openUrl(h.url, { newTab: e.ctrlKey || e.metaKey })} className="group flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-left hover:bg-umbra/80">
							<SiteIcon icon={siteForUrl(h.url)?.icon} favicon={h.favicon} size={14} />
							<span className="min-w-0 flex-1 truncate text-[12.5px] text-silver group-hover:text-corona">{h.title || hostOf(h.url)}</span>
							<span className="hidden max-w-[40%] truncate font-mono text-[11px] text-mute md:block">{displayUrl(h.url)}</span>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
	return (
		<div className="flex w-full max-w-[720px] flex-col gap-4 rounded-[var(--radius-lg)] bg-umbra/55 p-3 backdrop-blur-md hairline sm:flex-row">
			<Row title="Recently visited" icon={Clock} items={recent} />
			{frequent.length > 0 && <Row title="Most visited" icon={TrendingUp} items={frequent} />}
		</div>
	);
}

export function Home({ visible, isPrivate, introDone }: { visible: boolean; isPrivate: boolean; introDone: boolean }) {
	const st = useStore((s) => s.settings);
	const setUI = useStore((s) => s.setUI);
	return (
		<div className={`absolute inset-0 overflow-hidden bg-void ${visible ? "" : "invisible"}`}>
			<Background visible={visible} />
			<div className="relative h-full overflow-y-auto">
				<motion.div variants={stagger(0.08, 0.15)} initial="hidden" animate={introDone ? "show" : "hidden"} className="mx-auto flex min-h-full max-w-[760px] flex-col items-center px-5 pb-24 pt-[9vh] sm:pt-[12vh]">
					<Wordmark play={introDone && visible} className="text-[clamp(2.6rem,9vw,5.6rem)]" />
					{isPrivate && (
						<motion.p variants={rise} className="mt-3 flex items-center gap-2 text-[12.5px] text-private">
							<EyeOff size={13} /> Private tab. History isn't saved and cookies are discarded when you close it. Websites and your network can still see your activity.
						</motion.p>
					)}
					<motion.div variants={rise} className="mt-8 w-full max-w-[600px]">
						<Omnibox value="" variant="hero" />
					</motion.div>
					{st.homeShowQuickAccess && (
						<motion.div variants={rise} className="mt-7">
							<QuickAccess />
						</motion.div>
					)}
					{st.homeShowRecent && !isPrivate && (
						<motion.div variants={rise} className="mt-6 w-full max-w-[720px]">
							<Recents />
						</motion.div>
					)}
				</motion.div>
				<div className="pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between px-4 pb-3">
					<div className="pointer-events-auto">{st.homeShowStatus && <StatusLine />}</div>
					<button onClick={() => setUI({ panel: "directory" })} className="pointer-events-auto flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 text-[11.5px] text-mute hover:bg-umbra hover:text-corona">
						<LayoutGrid size={12} /> All sites
					</button>
				</div>
			</div>
		</div>
	);
}
