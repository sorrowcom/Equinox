// Settings: searchable, with animated section navigation, live preview and per-setting reset.
import { AnimatePresence, motion } from "motion/react";
import { Palette, Compass, ShieldCheck, Gauge, Wrench, Search, RotateCcw, Settings as SettingsIcon, Download, Upload, AppWindow, Maximize2, MonitorDown, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_KEYBINDS, DEFAULT_SETTINGS, GRAPHICS_PRESETS, useStore, type Settings as S } from "../state/store";
import { Kbd, Segmented, Select, Sheet, Slider, Switch } from "../components/ui/primitives";
import { SEARCH_ENGINES } from "../lib/url";
import { ACTIONS, comboOf, toggleFullscreen } from "../browser/actions";
import { deviceProfile } from "../lib/perf";
import { Logo } from "../components/ui/Logo";
import { toast } from "../components/ui/toast";
import { downloadFile } from "../lib/io";
import { clearProxyData, engineState } from "../proxy/engine";
import { DiagnosticsBlock, resetServiceWorker } from "./Help";
import { useStatus } from "../lib/status";
import { canInstall, promptInstall, openStandaloneWindow } from "../lib/pwa";

type Row = { id: string; section: string; label: string; desc?: string; keys?: string; control: ReactNode; reset?: (keyof S)[] };

const SECTIONS = [
	{ id: "appearance", label: "Appearance", icon: Palette },
	{ id: "browsing", label: "Browsing", icon: Compass },
	{ id: "privacy", label: "Privacy & security", icon: ShieldCheck },
	{ id: "performance", label: "Performance", icon: Gauge },
	{ id: "advanced", label: "Advanced", icon: Wrench },
] as const;

const ACCENTS = [
	{ a: "#aab6cc", b: "#eadcc2", name: "Equinox" },
	{ a: "#c9ccd3", b: "#f3f1ec", name: "Silver" },
	{ a: "#8fb3d9", b: "#c9e2f5", name: "Glacier" },
	{ a: "#b7a3e0", b: "#e6d6f2", name: "Twilight" },
	{ a: "#9fcbb4", b: "#e3efd8", name: "Aurora" },
	{ a: "#d9a38f", b: "#f2dcc9", name: "Ember" },
];

function KeyRecorder({ action }: { action: string }) {
	const combo = useStore((s) => s.settings.keybinds[action]);
	const setSettings = useStore((s) => s.setSettings);
	const binds = useStore((s) => s.settings.keybinds);
	const [rec, setRec] = useState(false);
	useEffect(() => {
		if (!rec) return;
		const k = (e: KeyboardEvent) => {
			if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
			e.preventDefault();
			e.stopPropagation();
			if (e.key === "Escape") return setRec(false);
			const c = comboOf(e);
			const clash = Object.entries(binds).find(([a, v]) => v === c && a !== action);
			setSettings({ keybinds: { ...binds, [action]: c, ...(clash ? { [clash[0]]: "" } : {}) } });
			if (clash) toast(`Removed ${c} from “${ACTIONS[clash[0]]?.label}”`);
			setRec(false);
		};
		addEventListener("keydown", k, true);
		return () => removeEventListener("keydown", k, true);
	}, [rec, action, binds, setSettings]);
	return (
		<button onClick={() => setRec(true)} className={`flex h-7 min-w-[120px] items-center justify-end rounded-[var(--radius-sm)] px-2 ${rec ? "bg-penumbra text-dawn" : "hover:bg-umbra-2"}`} aria-label={`Change shortcut for ${ACTIONS[action].label}`}>
			{rec ? <span className="text-[12px]">Press keys…</span> : combo ? <Kbd combo={combo} /> : <span className="text-[12px] text-mute">Not set</span>}
		</button>
	);
}

function Preview() {
	const st = useStore((s) => s.settings);
	return (
		<div className="relative mb-2 overflow-hidden rounded-[var(--radius-md)] bg-void p-4 hairline" aria-label="Appearance preview">
			<div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[radial-gradient(60%_80%_at_50%_100%,color-mix(in_oklab,var(--accent-a)_20%,transparent),transparent)]" />
			<div className="relative flex items-center gap-3">
				<Logo size={30} glow />
				<div className="flex-1">
					<div className="flex gap-1">
						<span className="relative flex h-6 items-center gap-1.5 rounded-[5px] bg-penumbra px-2 text-[11.5px]">
							<Logo size={11} /> New tab
							<span className="equinox-line absolute -bottom-1 left-1.5 right-1.5 h-[1.5px] rounded-full" />
						</span>
						<span className="flex h-6 items-center px-2 text-[11.5px] text-silver">Wikipedia</span>
					</div>
					<div className="mt-2 h-6 rounded-[5px] bg-umbra-2 hairline" />
				</div>
			</div>
			<p className="relative mt-3 text-[11px] text-mute">
				Theme {st.theme}, density {st.density}, zoom {Math.round(st.uiScale * 100)}%
			</p>
		</div>
	);
}

function useRows(): Row[] {
	const st = useStore((s) => s.settings);
	const set = useStore((s) => s.setSettings);
	const s = useStore.getState;
	const status = useStatus();
	const profile = useMemo(() => deviceProfile(), []);
	const trail = (p: Partial<S["trail"]>) => set({ trail: { ...st.trail, ...p } });
	const gfx = (p: Partial<S["graphics"]>) => set({ graphics: { ...st.graphics, ...p, preset: "custom" } });
	const [swInfo, setSwInfo] = useState("Checking…");
	useEffect(() => {
		navigator.serviceWorker?.getRegistration("/").then((r) => setSwInfo(r?.active ? `Active, scope ${new URL(r.scope).pathname}` : "Not registered")).catch(() => setSwInfo("Unavailable"));
	}, []);
	const btn = "flex h-8 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[12.5px] hairline hover:bg-umbra-2";

	return [
		// Appearance
		{ id: "preview", section: "appearance", label: "Preview", control: null },
		{ id: "theme", section: "appearance", label: "Theme", keys: "dark oled midnight graphite", reset: ["theme"], control: <Segmented label="Theme" value={st.theme} onChange={(v) => set({ theme: v })} options={[{ value: "eclipse", label: "Eclipse" }, { value: "graphite", label: "Graphite" }, { value: "midnight", label: "Midnight" }, { value: "oled", label: "OLED" }]} /> },
		{
			id: "accent",
			section: "appearance",
			label: "Accent",
			desc: "Used for the logo ring, active tab and focus outlines.",
			keys: "color colour",
			reset: ["accentA", "accentB"],
			control: (
				<div className="flex items-center gap-1.5">
					{ACCENTS.map((a) => (
						<button key={a.name} title={a.name} aria-label={`${a.name} accent`} aria-pressed={st.accentA === a.a} onClick={() => set({ accentA: a.a, accentB: a.b })} className={`size-6 rounded-full ${st.accentA === a.a ? "ring-2 ring-corona ring-offset-2 ring-offset-umbra" : ""}`} style={{ background: `linear-gradient(135deg, ${a.a}, ${a.b})` }} />
					))}
					<input type="color" aria-label="Custom accent" value={st.accentB} onChange={(e) => set({ accentB: e.target.value })} className="size-6 cursor-pointer rounded-full border-0 bg-transparent" />
				</div>
			),
		},
		{ id: "bg", section: "appearance", label: "Home background", keys: "wallpaper globe image starfield", reset: ["background", "backgroundImage"], control: <Select label="Home background" value={st.background} onChange={(v) => set({ background: v })} options={[{ value: "globe", label: "Animated globe" }, { value: "starfield", label: "Starfield" }, { value: "plain", label: "Plain" }, { value: "image", label: "Custom image" }]} /> },
		...(st.background === "image"
			? [
					{
						id: "bgimg",
						section: "appearance",
						label: "Background image",
						desc: "Choose an image from your device (under 3 MB). It stays in this browser.",
						control: (
							<label className={`${btn} cursor-pointer`}>
								<Upload size={13} /> Choose image
								<input
									type="file"
									accept="image/*"
									className="sr-only"
									onChange={(e) => {
										const f = e.target.files?.[0];
										if (!f) return;
										if (f.size > 3_000_000) return toast("Choose an image under 3 MB", { kind: "error" });
										const r = new FileReader();
										r.onload = () => set({ backgroundImage: String(r.result) });
										r.readAsDataURL(f);
									}}
								/>
							</label>
						),
					} as Row,
				]
			: []),
		{ id: "globe", section: "appearance", label: "Show globe on home", keys: "earth 3d", reset: ["homeShowGlobe"], control: <Switch label="Show globe" checked={st.homeShowGlobe} onChange={(v) => set({ homeShowGlobe: v })} /> },
		{ id: "trailmode", section: "appearance", label: "Cursor trail", desc: "Off automatically on touch screens and with reduced motion.", keys: "mouse pointer particles", reset: ["trail"], control: <Segmented label="Cursor trail" value={st.trail.mode} onChange={(v) => trail({ mode: v })} options={[{ value: "particles", label: "Particles" }, { value: "glow", label: "Glow" }, { value: "line", label: "Line" }, { value: "off", label: "Off" }]} /> },
		...(st.trail.mode !== "off"
			? ([
					{ id: "trailcolor", section: "appearance", label: "Trail color", keys: "cursor", control: <input type="color" aria-label="Trail color" value={st.trail.color} onChange={(e) => trail({ color: e.target.value })} className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent" /> },
					{ id: "traildensity", section: "appearance", label: "Trail density", keys: "cursor particles", control: <Slider label="Trail density" value={st.trail.density} onChange={(v) => trail({ density: v })} /> },
					{ id: "traillength", section: "appearance", label: "Trail length", keys: "cursor", control: <Slider label="Trail length" value={st.trail.length} onChange={(v) => trail({ length: v })} /> },
					{ id: "trailspeed", section: "appearance", label: "Trail speed", keys: "cursor", control: <Slider label="Trail speed" value={st.trail.speed} onChange={(v) => trail({ speed: v })} /> },
					{ id: "trailglow", section: "appearance", label: "Glow intensity", keys: "cursor", control: <Slider label="Glow intensity" value={st.trail.glow} onChange={(v) => trail({ glow: v })} /> },
				] as Row[])
			: []),
		{ id: "motion", section: "appearance", label: "Animation intensity", keys: "motion speed", reset: ["motionIntensity"], control: <Slider label="Animation intensity" value={st.motionIntensity} onChange={(v) => set({ motionIntensity: v })} format={(v) => `${Math.round(v * 100)}%`} /> },
		{ id: "density", section: "appearance", label: "Interface density", keys: "compact spacing", reset: ["density"], control: <Segmented label="Density" value={st.density} onChange={(v) => set({ density: v })} options={[{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }]} /> },
		{ id: "zoom", section: "appearance", label: "Interface zoom", desc: "Scales Equinox itself, not the websites you visit.", keys: "size scale font typography", reset: ["uiScale"], control: <Slider label="Interface zoom" min={0.8} max={1.3} step={0.05} value={st.uiScale} onChange={(v) => set({ uiScale: v })} format={(v) => `${Math.round(v * 100)}%`} /> },
		{ id: "tabwidth", section: "appearance", label: "Tab width", reset: ["tabWidth"], control: <Segmented label="Tab width" value={st.tabWidth} onChange={(v) => set({ tabWidth: v })} options={[{ value: "compact", label: "Compact" }, { value: "regular", label: "Regular" }, { value: "wide", label: "Wide" }]} /> },
		{ id: "shortcutstyle", section: "appearance", label: "Shortcut style", reset: ["shortcutStyle"], control: <Segmented label="Shortcut style" value={st.shortcutStyle} onChange={(v) => set({ shortcutStyle: v })} options={[{ value: "tiles", label: "Tiles" }, { value: "minimal", label: "Minimal" }]} /> },
		{ id: "intro", section: "appearance", label: "Loading intro", keys: "startup animation splash", reset: ["intro"], control: <Select label="Loading intro" value={st.intro} onChange={(v) => set({ intro: v })} options={[{ value: "first", label: "First visit only" }, { value: "always", label: "Every launch" }, { value: "never", label: "Never" }]} /> },
		{ id: "homeqa", section: "appearance", label: "Home: quick access", keys: "layout shortcuts", control: <Switch label="Quick access" checked={st.homeShowQuickAccess} onChange={(v) => set({ homeShowQuickAccess: v })} /> },
		{ id: "homerecent", section: "appearance", label: "Home: recent sites", keys: "layout", control: <Switch label="Recent sites" checked={st.homeShowRecent} onChange={(v) => set({ homeShowRecent: v })} /> },
		{ id: "homestatus", section: "appearance", label: "Home: status line", keys: "layout server", control: <Switch label="Status line" checked={st.homeShowStatus} onChange={(v) => set({ homeShowStatus: v })} /> },

		// Browsing
		{ id: "engine", section: "browsing", label: "Search engine", desc: "Startpage and Bing returned results in Equinox's tests. Google, DuckDuckGo and Brave Search showed bot checks or errors.", keys: "default search", reset: ["searchEngine"], control: <Select label="Search engine" value={st.searchEngine} onChange={(v) => set({ searchEngine: v })} options={Object.entries(SEARCH_ENGINES).map(([k, v]) => ({ value: k as S["searchEngine"], label: v.name }))} /> },
		{ id: "suggest", section: "browsing", label: "Search suggestions", desc: "Sends what you type to DuckDuckGo's suggestion service through the Equinox server.", reset: ["searchSuggestions"], control: <Switch label="Search suggestions" checked={st.searchSuggestions} onChange={(v) => set({ searchSuggestions: v })} /> },
		{ id: "startup", section: "browsing", label: "On startup", keys: "session restore homepage", reset: ["startup"], control: <Select label="On startup" value={st.startup} onChange={(v) => set({ startup: v })} options={[{ value: "restore", label: "Restore last session" }, { value: "home", label: "Open the home page" }]} /> },
		{ id: "vtabs", section: "browsing", label: "Vertical tabs", keys: "sidebar", reset: ["verticalTabs"], control: <Switch label="Vertical tabs" checked={st.verticalTabs} onChange={(v) => set({ verticalTabs: v })} /> },
		{ id: "bmbar", section: "browsing", label: "Bookmarks bar", reset: ["showBookmarksBar"], control: <Switch label="Bookmarks bar" checked={st.showBookmarksBar} onChange={(v) => set({ showBookmarksBar: v })} /> },
		{ id: "closemany", section: "browsing", label: "Confirm before closing many tabs", keys: "tab behavior", reset: ["confirmCloseMany"], control: <Switch label="Confirm closing" checked={st.confirmCloseMany} onChange={(v) => set({ confirmCloseMany: v })} /> },
		{
			id: "quickaccess",
			section: "browsing",
			label: "Quick access",
			desc: "Restore the default shortcuts on the home page.",
			control: (
				<button
					className={btn}
					onClick={() => {
						import("../lib/sites").then(({ SITES }) => s().setShortcuts(SITES.filter((x) => x.quick).map((x) => ({ id: x.id, title: x.name, url: x.url, icon: x.icon, pinned: true, favorite: false }))));
						toast("Quick access restored");
					}}
				>
					<RotateCcw size={13} /> Restore defaults
				</button>
			),
		},
		{ id: "downloads", section: "browsing", label: "Downloads", desc: "Downloads go to your browser's download manager and its download folder.", control: null },
		...Object.keys(ACTIONS).map((a) => ({ id: `kb-${a}`, section: "browsing", label: ACTIONS[a].label, keys: "keyboard shortcut hotkey keybind", control: <KeyRecorder action={a} /> }) as Row),
		{ id: "kbreset", section: "browsing", label: "Reset keyboard shortcuts", keys: "keyboard", control: <button className={btn} onClick={() => set({ keybinds: DEFAULT_KEYBINDS })}><RotateCcw size={13} /> Reset shortcuts</button> },

		// Privacy
		{ id: "privdefault", section: "privacy", label: "Open new tabs as private", desc: "New blank tabs start private. Private tabs keep no history and discard cookies when closed.", keys: "incognito", reset: ["openPrivateByDefault"], control: <Switch label="Private by default" checked={st.openPrivateByDefault} onChange={(v) => set({ openPrivateByDefault: v })} /> },
		{ id: "keephistory", section: "privacy", label: "Save browsing history", reset: ["keepHistory"], control: <Switch label="Save history" checked={st.keepHistory} onChange={(v) => set({ keepHistory: v })} /> },
		{ id: "keepsearch", section: "privacy", label: "Save search history", reset: ["keepSearchHistory"], control: <Switch label="Save searches" checked={st.keepSearchHistory} onChange={(v) => set({ keepSearchHistory: v })} /> },
		{ id: "retention", section: "privacy", label: "Keep history for", keys: "retention delete", reset: ["historyRetentionDays"], control: <Select label="Keep history for" value={String(st.historyRetentionDays) as "0"} onChange={(v) => set({ historyRetentionDays: Number(v) })} options={[{ value: "1" as "0", label: "1 day" }, { value: "7" as "0", label: "7 days" }, { value: "30" as "0", label: "30 days" }, { value: "90" as "0", label: "90 days" }, { value: "0", label: "Forever" }]} /> },
		{ id: "clearhist", section: "privacy", label: "Clear browsing history", control: <button className={btn} onClick={() => confirm("Clear all browsing history?") && (s().clearHistory(), toast("History cleared"))}><Trash2 size={13} /> Clear history</button> },
		{ id: "clearsearch", section: "privacy", label: "Clear search history", control: <button className={btn} onClick={() => (s().clearSearchHistory(), toast("Search history cleared"))}><Trash2 size={13} /> Clear searches</button> },
		{ id: "clearsession", section: "privacy", label: "Clear site data", desc: "Removes cookies, caches and storage that proxied sites saved. You'll be signed out of sites.", keys: "cookies cache session", control: <button className={btn} onClick={async () => { await clearProxyData(); toast("Site data cleared", { kind: "success" }); }}><Trash2 size={13} /> Clear site data</button> },
		{ id: "sessions", section: "privacy", label: "Saved session", desc: `${useStore.getState().tabs.filter((t) => !t.private).length} tabs will be restored next time. Private tabs are never saved.`, keys: "session management restore", control: <button className={btn} onClick={() => { useStore.setState({ closed: [] }); set({ startup: "home" }); toast("Session won't be restored"); }}>Forget session</button> },
		{ id: "perms", section: "privacy", label: "Site permissions", desc: "Camera, microphone, location, USB and payment access are blocked for every proxied site.", keys: "camera microphone location", control: null },
		{ id: "privacyinfo", section: "privacy", label: "What the server sees", desc: "The Equinox server relays your traffic, so it can see which sites you visit. It doesn't log page addresses. Your network and the sites themselves can still see your activity; Equinox isn't an anonymity tool.", control: null },

		// Performance
		{ id: "preset", section: "performance", label: "Graphics", desc: `Recommended for this device: ${profile.recommended} (${profile.cores} cores, ${profile.memory}+ GB${profile.touch ? ", touch" : ""}).`, keys: "quality preset gpu", reset: ["graphics"], control: <Segmented label="Graphics preset" value={st.graphics.preset} onChange={(v) => v !== "custom" && set({ graphics: { ...GRAPHICS_PRESETS[v] } })} options={[{ value: "performance", label: "Performance" }, { value: "balanced", label: "Balanced" }, { value: "quality", label: "Quality" }, { value: "custom", label: "Custom" }]} /> },
		{ id: "particles", section: "performance", label: "Particle quality", keys: "graphics", control: <Slider label="Particle quality" value={st.graphics.particles} onChange={(v) => gfx({ particles: v })} /> },
		{ id: "globeq", section: "performance", label: "Globe detail", keys: "graphics", control: <Segmented label="Globe detail" value={st.graphics.globeQuality} onChange={(v) => gfx({ globeQuality: v })} options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]} /> },
		{ id: "dpr", section: "performance", label: "Render resolution", keys: "graphics pixel ratio", control: <Slider label="Render resolution" min={0.75} max={2} step={0.25} value={st.graphics.dpr} onChange={(v) => gfx({ dpr: v })} format={(v) => `${v}x`} /> },
		{ id: "adapt", section: "performance", label: "Adapt automatically", desc: "Lowers graphics if the globe drops below 40 frames per second.", control: <Switch label="Adapt automatically" checked={st.graphics.autoAdapt} onChange={(v) => set({ graphics: { ...st.graphics, autoAdapt: v } })} /> },
		{ id: "reduced", section: "performance", label: "Reduced motion", keys: "animation accessibility", reset: ["reducedMotion"], control: <Segmented label="Reduced motion" value={st.reducedMotion} onChange={(v) => set({ reducedMotion: v })} options={[{ value: "system", label: "System" }, { value: "on", label: "On" }, { value: "off", label: "Off" }]} /> },
		{ id: "suspend", section: "performance", label: "Suspend background tabs after", desc: "Suspended tabs free their memory and reload when you return to them.", keys: "memory sleep", reset: ["suspendAfterMin"], control: <Select label="Suspend tabs" value={String(st.suspendAfterMin) as "0"} onChange={(v) => set({ suspendAfterMin: Number(v) })} options={[{ value: "5" as "0", label: "5 minutes" }, { value: "15" as "0", label: "15 minutes" }, { value: "30" as "0", label: "30 minutes" }, { value: "60" as "0", label: "1 hour" }, { value: "0", label: "Never" }]} /> },

		// Advanced
		{ id: "proxystatus", section: "advanced", label: "Proxy connection", desc: `Engine: ${engineState().state}. Server: ${status.online ? `online, ${status.latency} ms` : "unreachable"}. Transport: libcurl over Wisp.`, keys: "status network", control: null },
		{ id: "swinfo", section: "advanced", label: "Service worker", desc: swInfo, control: <button className={btn} onClick={resetServiceWorker}><RotateCcw size={13} /> Reset</button> },
		{ id: "diag", section: "advanced", label: "Network diagnostics", keys: "troubleshoot test", control: <DiagnosticsBlock /> },
		{ id: "version", section: "advanced", label: "Version", desc: `Equinox ${__APP_VERSION__}, server ${status.version || "unknown"}`, keys: "about update", control: null },
		{ id: "server", section: "advanced", label: "Server", desc: `${location.origin}${status.load ? `, load ${status.load}` : ""}`, control: null },
		{ id: "standalone", section: "advanced", label: "Open in its own window", desc: "Opens Equinox in a minimal popup window. Your browser may block popups; allow them for this site if nothing happens.", keys: "standalone popup window", control: <button className={btn} onClick={openStandaloneWindow}><AppWindow size={13} /> Open window</button> },
		{ id: "install", section: "advanced", label: "Install as an app", desc: canInstall() ? "Adds Equinox to your device like a regular app." : "Use your browser's Install or Add to Home Screen option. On iPhone and iPad: Share, then Add to Home Screen.", keys: "pwa", control: canInstall() ? <button className={btn} onClick={promptInstall}><MonitorDown size={13} /> Install</button> : null },
		{ id: "fullscreen", section: "advanced", label: "Fullscreen", keys: "presentation", control: <button className={btn} onClick={toggleFullscreen}><Maximize2 size={13} /> Toggle fullscreen</button> },
		{
			id: "export",
			section: "advanced",
			label: "Export settings",
			desc: "Settings, shortcuts and bookmarks as a JSON file. History is not included.",
			keys: "backup",
			control: (
				<button className={btn} onClick={() => { const { settings, shortcuts, bookmarks } = s(); downloadFile("equinox-settings.json", JSON.stringify({ app: "equinox", version: 1, settings, shortcuts, bookmarks }, null, 2), "application/json"); }}>
					<Download size={13} /> Export
				</button>
			),
		},
		{
			id: "import",
			section: "advanced",
			label: "Import settings",
			keys: "restore backup",
			control: (
				<label className={`${btn} cursor-pointer`}>
					<Upload size={13} /> Import
					<input
						type="file"
						accept="application/json,.json"
						className="sr-only"
						onChange={async (e) => {
							const f = e.target.files?.[0];
							if (!f) return;
							try {
								const d = JSON.parse(await f.text());
								if (d.app !== "equinox") throw new Error();
								const clean: Partial<S> = Object.fromEntries(Object.entries(d.settings || {}).filter(([k]) => k in DEFAULT_SETTINGS));
								set(clean);
								if (Array.isArray(d.shortcuts)) s().setShortcuts(d.shortcuts.filter((x: { url?: string }) => typeof x.url === "string" && /^https?:/.test(x.url)));
								if (Array.isArray(d.bookmarks)) s().setBookmarks(d.bookmarks.filter((x: { url?: string }) => typeof x.url === "string" && /^https?:/.test(x.url)));
								toast("Settings imported", { kind: "success" });
							} catch {
								toast("That file isn't an Equinox settings export", { kind: "error" });
							}
						}}
					/>
				</label>
			),
		},
		{ id: "resetall", section: "advanced", label: "Reset all settings", desc: "Keeps your history, bookmarks and shortcuts.", control: <button className={btn} onClick={() => confirm("Reset every setting to its default?") && (s().resetSettings(), toast("Settings reset"))}><RotateCcw size={13} /> Reset settings</button> },
		{ id: "factory", section: "advanced", label: "Factory reset", desc: "Erases everything Equinox stores in this browser: tabs, history, bookmarks, shortcuts and settings.", control: <button className={`${btn} text-danger`} onClick={async () => { if (confirm("Erase all Equinox data in this browser? This can't be undone.")) { await clearProxyData(); s().factoryReset(); } }}><Trash2 size={13} /> Erase everything</button> },
	];
}

export function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
	const section = useStore((s) => s.settingsSection);
	const setUI = useStore((s) => s.setUI);
	const settings = useStore((s) => s.settings);
	const resetSettings = useStore((s) => s.resetSettings);
	const [q, setQ] = useState("");
	const rows = useRows();
	const lq = q.trim().toLowerCase();
	const visible = lq ? rows.filter((r) => (r.label + " " + (r.desc || "") + " " + (r.keys || "") + " " + r.section).toLowerCase().includes(lq)) : rows.filter((r) => r.section === section);
	const changed = (keys?: (keyof S)[]) => !!keys && keys.some((k) => JSON.stringify(settings[k]) !== JSON.stringify(DEFAULT_SETTINGS[k]));

	return (
		<Sheet open={open} onClose={onClose} title="Settings" icon={SettingsIcon} width={920}>
			<div className="flex h-full min-h-0 flex-col sm:flex-row">
				<nav className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-line p-2 sm:w-52 sm:flex-col sm:border-b-0 sm:border-r" aria-label="Settings sections">
					<label className="mb-2 hidden h-8 items-center gap-2 rounded-[var(--radius-sm)] bg-umbra-2 px-2.5 hairline focus-within:bg-penumbra sm:flex">
						<Search size={13} className="text-mute" />
						<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" aria-label="Search settings" className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-mute" />
					</label>
					{SECTIONS.map((s) => (
						<button
							key={s.id}
							onClick={() => (setUI({ settingsSection: s.id }), setQ(""))}
							aria-current={!lq && section === s.id}
							className={`relative flex h-8 shrink-0 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 text-[12.5px] ${!lq && section === s.id ? "text-corona" : "text-silver hover:text-corona"}`}
						>
							{!lq && section === s.id && <motion.span layoutId="settings-nav" transition={{ type: "spring", stiffness: 500, damping: 40 }} className="absolute inset-0 rounded-[var(--radius-sm)] bg-penumbra" />}
							<s.icon size={14} strokeWidth={1.75} className="relative" />
							<span className="relative">{s.label}</span>
						</button>
					))}
				</nav>
				<div className="min-h-0 flex-1 overflow-y-auto">
					<label className="flex h-10 items-center gap-2 border-b border-line px-4 sm:hidden">
						<Search size={13} className="text-mute" />
						<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" aria-label="Search settings" className="w-full bg-transparent text-[13px] outline-none" />
					</label>
					<AnimatePresence mode="wait">
						<motion.div key={lq ? "search" : section} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0, transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } }} exit={{ opacity: 0, x: -6, transition: { duration: 0.1 } }} className="p-4 sm:p-6">
							{visible.length === 0 && <p className="py-10 text-center text-[13px] text-mute">No settings match “{q}”.</p>}
							{visible.map((r) =>
								r.id === "preview" ? (
									<Preview key="preview" />
								) : (
									<div key={r.id} className="flex flex-col gap-2 border-b border-line/70 py-3.5 last:border-0 sm:flex-row sm:items-center sm:gap-6">
										<div className="min-w-0 flex-1">
											<div className="flex items-center gap-2 text-[13px]">
												{r.label}
												{lq && <span className="text-[11px] text-mute">{SECTIONS.find((s) => s.id === r.section)?.label}</span>}
											</div>
											{r.desc && <p className="mt-0.5 max-w-[56ch] text-[12px] leading-relaxed text-mute">{r.desc}</p>}
										</div>
										<div className="flex shrink-0 items-center gap-2">
											{r.control}
											{changed(r.reset) && (
												<button aria-label={`Reset ${r.label}`} title="Reset to default" onClick={() => resetSettings(r.reset)} className="grid size-7 place-items-center rounded text-mute hover:bg-umbra-2 hover:text-corona">
													<RotateCcw size={12} />
												</button>
											)}
										</div>
									</div>
								),
							)}
						</motion.div>
					</AnimatePresence>
				</div>
			</div>
		</Sheet>
	);
}
