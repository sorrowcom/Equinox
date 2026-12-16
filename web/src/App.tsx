import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useStore } from "./state/store";
import { HOME } from "./lib/url";
import { Toolbar, BookmarksBar, FindBar } from "./browser/Toolbar";
import { TabSidebar } from "./browser/Tabs";
import { TabView } from "./browser/TabView";
import { Home } from "./home/Home";
import { Toaster, toast } from "./components/ui/toast";
import { MenuHost } from "./components/ui/primitives";
import { CommandPalette } from "./components/CommandPalette";
import { CursorTrail } from "./components/CursorTrail";
import { handleKey, cycleTab } from "./browser/actions";
import { startStatusPolling, useStatus } from "./lib/status";
import { endPrivateSession, startEngine } from "./proxy/engine";
import { prefersReducedMotion } from "./lib/perf";
import { Onboarding } from "./components/Onboarding";

const Intro = lazy(() => import("./intro/Intro").then((m) => ({ default: m.Intro })));
const SettingsPanel = lazy(() => import("./panels/Settings").then((m) => ({ default: m.SettingsPanel })));
const Panels = lazy(() => import("./panels"));

function useApplySettings() {
	const st = useStore((s) => s.settings);
	useEffect(() => {
		const html = document.documentElement;
		html.dataset.theme = st.theme;
		html.dataset.density = st.density;
		html.style.setProperty("--ui-scale", String(st.uiScale));
		html.style.setProperty("--accent-a", st.accentA);
		html.style.setProperty("--accent-b", st.accentB);
		const reduce = st.reducedMotion === "on" || (st.reducedMotion === "system" && prefersReducedMotion());
		html.dataset.reducedMotion = String(reduce);
	}, [st]);
}

function useTabSuspension() {
	useEffect(() => {
		const t = setInterval(() => {
			const { tabs, activeId, settings, updateTab } = useStore.getState();
			if (!settings.suspendAfterMin) return;
			const cutoff = Date.now() - settings.suspendAfterMin * 60_000;
			for (const tab of tabs) {
				if (tab.id !== activeId && !tab.suspended && !tab.pinned && tab.url !== HOME && tab.lastActive < cutoff) updateTab(tab.id, { suspended: true });
			}
		}, 30_000);
		return () => clearInterval(t);
	}, []);
}

function useReconnectNotices() {
	useEffect(() => {
		startStatusPolling();
		let wasOnline: boolean | null = null;
		return useStatus.subscribe((s) => {
			if (!s.checked) return;
			if (wasOnline === true && !s.online) toast("Lost connection to the Equinox server. Reconnecting…", { kind: "error", ttl: 0 });
			if (wasOnline === false && s.online) toast("Reconnected to the Equinox server", { kind: "success" });
			if (s.restarted) {
				toast("The server restarted. Reload tabs if pages stop responding.");
				useStatus.setState({ restarted: false });
			}
			wasOnline = s.online;
		});
	}, []);
}

function useServiceWorkerUpdates() {
	useEffect(() => {
		navigator.serviceWorker?.getRegistration("/").then((reg) => {
			if (!reg) return;
			reg.addEventListener("updatefound", () => {
				const nw = reg.installing;
				nw?.addEventListener("statechange", () => {
					if (nw.state === "installed" && navigator.serviceWorker.controller) toast("An Equinox update is ready", { ttl: 0, action: { label: "Reload", run: () => location.reload() } });
				});
			});
			setInterval(() => reg.update().catch(() => {}), 60 * 60_000);
		});
	}, []);
}

/** Swipe left/right on the toolbar to switch tabs (touch screens). */
function useSwipe(ref: React.RefObject<HTMLElement | null>) {
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let x0 = 0;
		let y0 = 0;
		const start = (e: TouchEvent) => {
			x0 = e.touches[0].clientX;
			y0 = e.touches[0].clientY;
		};
		const end = (e: TouchEvent) => {
			const dx = e.changedTouches[0].clientX - x0;
			const dy = e.changedTouches[0].clientY - y0;
			if (Math.abs(dx) > 70 && Math.abs(dy) < 40 && !(e.target as HTMLElement).closest("input")) cycleTab(dx < 0 ? 1 : -1);
		};
		el.addEventListener("touchstart", start, { passive: true });
		el.addEventListener("touchend", end, { passive: true });
		return () => {
			el.removeEventListener("touchstart", start);
			el.removeEventListener("touchend", end);
		};
	}, [ref]);
}

export default function App() {
	useApplySettings();
	useTabSuspension();
	useReconnectNotices();
	useServiceWorkerUpdates();
	const tabs = useStore((s) => s.tabs);
	const activeId = useStore((s) => s.activeId);
	const panel = useStore((s) => s.panel);
	const setUI = useStore((s) => s.setUI);
	const toolbarHidden = useStore((s) => s.toolbarHidden);
	const st = useStore((s) => s.settings);
	const active = tabs.find((t) => t.id === activeId) || tabs[0];
	const chromeRef = useRef<HTMLDivElement>(null);
	useSwipe(chromeRef);

	const reduce = document.documentElement.dataset.reducedMotion === "true" || prefersReducedMotion();
	const [showIntro, setShowIntro] = useState(() => !reduce && (st.intro === "always" || (st.intro === "first" && !st.introSeen)));
	const [introDone, setIntroDone] = useState(!showIntro);
	const [peek, setPeek] = useState(false);

	useEffect(() => {
		const k = (e: KeyboardEvent) => handleKey(e);
		addEventListener("keydown", k, true);
		// Warm up the proxy in the background so the first page loads faster. Never blocks the UI.
		const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback || ((cb: () => void) => setTimeout(cb, 800));
		idle(() => startEngine().catch(() => {}));
		// Links escaped from proxied pages come back as ?open=<url>.
		const open = new URLSearchParams(location.search).get("open");
		if (open && /^https?:\/\//.test(open)) {
			history.replaceState(null, "", "/");
			useStore.getState().newTab(open);
		}
		const s = useStore.getState();
		const restored = s.tabs.filter((t) => t.url !== HOME).length;
		if (s.settings.startup === "restore" && restored > 0) toast(`Restored ${restored} tab${restored === 1 ? "" : "s"} from your last session`);
		if (s.settings.lastVersion && s.settings.lastVersion !== __APP_VERSION__) toast(`Equinox was updated to ${__APP_VERSION__}`, { kind: "success" });
		s.setSettings({ lastVersion: __APP_VERSION__ });
		const fs = () => setUI({ fullscreen: !!document.fullscreenElement });
		document.addEventListener("fullscreenchange", fs);
		const confirmClose = (e: BeforeUnloadEvent) => {
			const st = useStore.getState();
			if (st.settings.confirmCloseMany && st.tabs.filter((t) => t.url !== HOME).length > 5) e.preventDefault();
		};
		addEventListener("beforeunload", confirmClose);
		return () => {
			removeEventListener("keydown", k, true);
			document.removeEventListener("fullscreenchange", fs);
			removeEventListener("beforeunload", confirmClose);
		};
	}, [setUI]);

	// End the private session (drop its cookie jar) once the last private tab closes.
	const hasPrivate = tabs.some((t) => t.private);
	const hadPrivate = useRef(false);
	useEffect(() => {
		if (hadPrivate.current && !hasPrivate) {
			endPrivateSession();
			toast("Private session ended. Its cookies were discarded.");
		}
		hadPrivate.current = hasPrivate;
	}, [hasPrivate]);

	useEffect(() => {
		document.title = active.url === HOME ? "Equinox" : `${active.title} · Equinox`;
	}, [active.url, active.title]);

	const onHome = active.url === HOME;
	const chromeVisible = !toolbarHidden || peek;

	return (
		<MotionConfig reducedMotion={reduce ? "always" : "never"} transition={{ duration: 0.25 * st.motionIntensity }}>
			<div className="flex h-full w-full">
				<AnimatePresence initial={false}>{st.verticalTabs && chromeVisible && <TabSidebar />}</AnimatePresence>
				<div className="relative flex min-w-0 flex-1 flex-col">
					{toolbarHidden && <div className="absolute inset-x-0 top-0 z-40 h-2" onPointerEnter={() => setPeek(true)} aria-hidden="true" />}
					<AnimatePresence initial={false}>
						{chromeVisible && (
							<motion.header
								ref={chromeRef}
								initial={{ height: 0, opacity: 0 }}
								animate={{ height: "auto", opacity: 1 }}
								exit={{ height: 0, opacity: 0 }}
								transition={{ type: "spring", stiffness: 400, damping: 40 }}
								onPointerLeave={() => setPeek(false)}
								className={`relative z-30 shrink-0 border-b border-line bg-umbra ${toolbarHidden ? "absolute inset-x-0 top-0 shadow-2xl" : ""} ${active.private ? "shadow-[inset_0_-1px_0_0_var(--color-private)]" : ""}`}
							>
								<Toolbar />
								{st.showBookmarksBar && <BookmarksBar />}
							</motion.header>
						)}
					</AnimatePresence>
					<main className="relative min-h-0 flex-1 overflow-hidden">
						<Home visible={onHome} isPrivate={active.private} introDone={introDone} />
						{tabs.map((t) => (
							<TabView key={t.id} tab={t} active={t.id === activeId} />
						))}
						<FindBar />
					</main>
				</div>
			</div>
			<Suspense fallback={null}>
				<SettingsPanel open={panel === "settings"} onClose={() => setUI({ panel: null })} />
				<Panels panel={panel} onClose={() => setUI({ panel: null })} />
			</Suspense>
			<CommandPalette />
			<MenuHost />
			<Toaster />
			<CursorTrail />
			{introDone && !st.onboarded && <Onboarding />}
			{showIntro && (
				<Suspense fallback={<div className="fixed inset-0 z-[200] bg-void" />}>
					<Intro
						onDone={() => {
							setShowIntro(false);
							setIntroDone(true);
							useStore.getState().setSettings({ introSeen: true });
						}}
					/>
				</Suspense>
			)}
		</MotionConfig>
	);
}
