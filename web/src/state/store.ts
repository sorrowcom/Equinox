// Application state. Persisted to localStorage (key "equinox:v1"); private tabs are never persisted.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { HOME, type SearchEngineId } from "../lib/url";
import { SITES } from "../lib/sites";

export const uid = () => Math.random().toString(36).slice(2, 10);

export type Tab = {
	id: string;
	url: string;
	title: string;
	favicon?: string;
	loading: boolean;
	pinned: boolean;
	private: boolean;
	muted: boolean;
	groupId?: string;
	lastActive: number;
	suspended?: boolean;
	error?: string;
	/** Incremented to ask the view to navigate to `url` (e.g. typed in the address bar). */
	navSeq: number;
};
export type TabGroup = { id: string; name: string; color: string; collapsed: boolean };
export type ClosedTab = { url: string; title: string; favicon?: string; closedAt: number };
export type HistoryEntry = { url: string; title: string; favicon?: string; visitedAt: number; visits: number };
export type Bookmark = { id: string; url: string; title: string; folder: string; createdAt: number };
export type Shortcut = { id: string; title: string; url: string; icon?: string; folder?: string; pinned: boolean; favorite: boolean };

export type TrailMode = "particles" | "glow" | "line" | "off";
export type GraphicsPreset = "performance" | "balanced" | "quality" | "custom";

export type Settings = {
	theme: "eclipse" | "graphite" | "midnight" | "oled";
	accentA: string;
	accentB: string;
	background: "globe" | "starfield" | "plain" | "image";
	backgroundImage: string;
	searchEngine: SearchEngineId;
	searchSuggestions: boolean;
	startup: "home" | "restore";
	intro: "always" | "first" | "never";
	density: "compact" | "comfortable";
	uiScale: number;
	verticalTabs: boolean;
	showBookmarksBar: boolean;
	tabWidth: "compact" | "regular" | "wide";
	shortcutStyle: "tiles" | "minimal";
	homeShowQuickAccess: boolean;
	homeShowRecent: boolean;
	homeShowStatus: boolean;
	homeShowGlobe: boolean;
	trail: { mode: TrailMode; color: string; density: number; length: number; speed: number; glow: number };
	graphics: { preset: GraphicsPreset; particles: number; globeQuality: "low" | "medium" | "high"; dpr: number; autoAdapt: boolean };
	reducedMotion: "system" | "on" | "off";
	motionIntensity: number;
	suspendAfterMin: number; // 0 = never
	historyRetentionDays: number; // 0 = forever
	keepHistory: boolean;
	keepSearchHistory: boolean;
	openPrivateByDefault: boolean;
	confirmCloseMany: boolean;
	keybinds: Record<string, string>;
	onboarded: boolean;
	introSeen: boolean;
	lastVersion: string;
};

export const DEFAULT_KEYBINDS: Record<string, string> = {
	newTab: "alt+t",
	closeTab: "alt+w",
	reopenTab: "alt+shift+t",
	privateTab: "alt+shift+p",
	nextTab: "alt+arrowright",
	prevTab: "alt+arrowleft",
	focusAddress: "alt+l",
	reload: "alt+r",
	home: "alt+h",
	palette: "mod+k",
	settings: "alt+comma",
	history: "alt+y",
	bookmarks: "alt+b",
	bookmarkPage: "alt+d",
	find: "alt+f",
	fullscreen: "alt+enter",
	toggleToolbar: "alt+shift+h",
	toggleVerticalTabs: "alt+shift+v",
	duplicateTab: "alt+shift+d",
	zoomIn: "alt+equal",
	zoomOut: "alt+minus",
	zoomReset: "alt+0",
};

export const DEFAULT_SETTINGS: Settings = {
	theme: "eclipse",
	accentA: "#aab6cc",
	accentB: "#eadcc2",
	background: "globe",
	backgroundImage: "",
	searchEngine: "duckduckgo",
	searchSuggestions: true,
	startup: "restore",
	intro: "first",
	density: "compact",
	uiScale: 1,
	verticalTabs: false,
	showBookmarksBar: true,
	tabWidth: "regular",
	shortcutStyle: "tiles",
	homeShowQuickAccess: true,
	homeShowRecent: true,
	homeShowStatus: true,
	homeShowGlobe: true,
	trail: { mode: "particles", color: "#eadcc2", density: 0.6, length: 0.5, speed: 0.5, glow: 0.6 },
	graphics: { preset: "balanced", particles: 0.6, globeQuality: "medium", dpr: 1.5, autoAdapt: true },
	reducedMotion: "system",
	motionIntensity: 1,
	suspendAfterMin: 30,
	historyRetentionDays: 90,
	keepHistory: true,
	keepSearchHistory: true,
	openPrivateByDefault: false,
	confirmCloseMany: true,
	keybinds: DEFAULT_KEYBINDS,
	onboarded: false,
	introSeen: false,
	lastVersion: "",
};

export const GRAPHICS_PRESETS: Record<Exclude<GraphicsPreset, "custom">, Settings["graphics"]> = {
	performance: { preset: "performance", particles: 0.25, globeQuality: "low", dpr: 1, autoAdapt: true },
	balanced: { preset: "balanced", particles: 0.6, globeQuality: "medium", dpr: 1.5, autoAdapt: true },
	quality: { preset: "quality", particles: 1, globeQuality: "high", dpr: 2, autoAdapt: false },
};

const defaultShortcuts = (): Shortcut[] =>
	SITES.filter((s) => s.quick).map((s) => ({ id: s.id, title: s.name, url: s.url, icon: s.icon, pinned: true, favorite: false }));

export type Panel = null | "settings" | "history" | "bookmarks" | "directory" | "help" | "downloads" | "tabsearch";

type State = {
	tabs: Tab[];
	groups: TabGroup[];
	activeId: string;
	closed: ClosedTab[];
	history: HistoryEntry[];
	searchHistory: string[];
	bookmarks: Bookmark[];
	shortcuts: Shortcut[];
	settings: Settings;
	// transient UI (not persisted)
	panel: Panel;
	settingsSection: string;
	paletteOpen: boolean;
	findOpen: boolean;
	toolbarHidden: boolean;
	fullscreen: boolean;
	focusAddressSeq: number;
};

type Actions = {
	newTab: (url?: string, opts?: { private?: boolean; background?: boolean; after?: string }) => string;
	closeTab: (id: string) => void;
	closeOthers: (id: string) => void;
	closeRight: (id: string) => void;
	activate: (id: string) => void;
	updateTab: (id: string, patch: Partial<Tab>) => void;
	navigate: (id: string, url: string) => void;
	reopenClosed: () => void;
	moveTab: (from: string, to: string) => void;
	reorderTabs: (ids: string[]) => void;
	duplicateTab: (id: string) => void;
	togglePin: (id: string) => void;
	groupTab: (id: string, groupId: string | null) => void;
	createGroup: (name: string, tabIds: string[]) => string;
	updateGroup: (id: string, patch: Partial<TabGroup>) => void;
	removeGroup: (id: string) => void;
	addHistory: (e: { url: string; title: string; favicon?: string }) => void;
	removeHistory: (url: string) => void;
	clearHistory: (sinceMs?: number) => void;
	addSearch: (q: string) => void;
	clearSearchHistory: () => void;
	addBookmark: (b: { url: string; title: string; folder?: string }) => void;
	removeBookmark: (id: string) => void;
	updateBookmark: (id: string, patch: Partial<Bookmark>) => void;
	setBookmarks: (b: Bookmark[]) => void;
	setShortcuts: (s: Shortcut[]) => void;
	addShortcut: (s: Omit<Shortcut, "id" | "pinned" | "favorite"> & Partial<Shortcut>) => void;
	updateShortcut: (id: string, patch: Partial<Shortcut>) => void;
	removeShortcut: (id: string) => void;
	setSettings: (patch: Partial<Settings>) => void;
	resetSettings: (keys?: (keyof Settings)[]) => void;
	setUI: (patch: Partial<Pick<State, "panel" | "settingsSection" | "paletteOpen" | "findOpen" | "toolbarHidden" | "fullscreen">>) => void;
	focusAddress: () => void;
	factoryReset: () => void;
};

const homeTab = (): Tab => ({ id: uid(), url: HOME, title: "New tab", loading: false, pinned: false, private: false, muted: false, lastActive: Date.now(), navSeq: 0 });

const firstTab = homeTab();

export const useStore = create<State & Actions>()(
	persist(
		(set, get) => ({
			tabs: [firstTab],
			groups: [],
			activeId: firstTab.id,
			closed: [],
			history: [],
			searchHistory: [],
			bookmarks: [],
			shortcuts: defaultShortcuts(),
			settings: DEFAULT_SETTINGS,
			panel: null,
			settingsSection: "appearance",
			paletteOpen: false,
			findOpen: false,
			toolbarHidden: false,
			fullscreen: false,
			focusAddressSeq: 0,

			newTab(url = HOME, opts = {}) {
				const priv = opts.private ?? (get().settings.openPrivateByDefault && url === HOME);
				const tab: Tab = { ...homeTab(), url, title: url === HOME ? (priv ? "Private tab" : "New tab") : url, private: !!priv, loading: url !== HOME };
				set((s) => {
					const tabs = [...s.tabs];
					const afterIdx = opts.after ? tabs.findIndex((t) => t.id === opts.after) : -1;
					if (afterIdx >= 0) tabs.splice(afterIdx + 1, 0, tab);
					else tabs.push(tab);
					return { tabs, activeId: opts.background ? s.activeId : tab.id, panel: null };
				});
				if (url === HOME && !opts.background) get().focusAddress();
				return tab.id;
			},
			closeTab(id) {
				set((s) => {
					const idx = s.tabs.findIndex((t) => t.id === id);
					if (idx < 0) return s;
					const tab = s.tabs[idx];
					const closed = tab.private || tab.url === HOME ? s.closed : [{ url: tab.url, title: tab.title, favicon: tab.favicon, closedAt: Date.now() }, ...s.closed].slice(0, 25);
					let tabs = s.tabs.filter((t) => t.id !== id);
					if (!tabs.length) tabs = [homeTab()];
					// Closing the active tab activates its right neighbour, else its left one.
					const activeId = s.activeId === id ? (tabs[idx] || tabs[idx - 1] || tabs[0]).id : s.activeId;
					return { tabs, closed, activeId };
				});
			},
			closeOthers(id) {
				get().tabs.filter((t) => t.id !== id && !t.pinned).forEach((t) => get().closeTab(t.id));
			},
			closeRight(id) {
				const idx = get().tabs.findIndex((t) => t.id === id);
				get().tabs.slice(idx + 1).filter((t) => !t.pinned).forEach((t) => get().closeTab(t.id));
			},
			activate(id) {
				set((s) => ({ activeId: id, tabs: s.tabs.map((t) => (t.id === id ? { ...t, lastActive: Date.now(), suspended: false } : t)) }));
			},
			updateTab(id, patch) {
				set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
			},
			navigate(id, url) {
				set((s) => ({
					tabs: s.tabs.map((t) => (t.id === id ? { ...t, url, loading: url !== "equinox://home", error: undefined, navSeq: t.navSeq + 1, suspended: false, title: t.url === url ? t.title : url } : t)),
					panel: null,
				}));
			},
			reopenClosed() {
				const [last, ...rest] = get().closed;
				if (!last) return;
				set({ closed: rest });
				get().newTab(last.url);
			},
			moveTab(from, to) {
				set((s) => {
					const tabs = [...s.tabs];
					const a = tabs.findIndex((t) => t.id === from);
					const b = tabs.findIndex((t) => t.id === to);
					if (a < 0 || b < 0) return s;
					const [t] = tabs.splice(a, 1);
					tabs.splice(b, 0, t);
					return { tabs };
				});
			},
			reorderTabs(ids) {
				set((s) => ({ tabs: ids.map((id) => s.tabs.find((t) => t.id === id)!).filter(Boolean).concat(s.tabs.filter((t) => !ids.includes(t.id))) }));
			},
			duplicateTab(id) {
				const t = get().tabs.find((x) => x.id === id);
				if (t) get().newTab(t.url, { private: t.private, after: id });
			},
			togglePin(id) {
				set((s) => {
					const tabs = s.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t));
					// Pinned tabs live at the front.
					return { tabs: [...tabs.filter((t) => t.pinned), ...tabs.filter((t) => !t.pinned)] };
				});
			},
			groupTab(id, groupId) {
				set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, groupId: groupId || undefined } : t)) }));
			},
			createGroup(name, tabIds) {
				const colors = ["#aab6cc", "#eadcc2", "#9fd3b4", "#e8c98a", "#a99ae8", "#e5816f"];
				const g: TabGroup = { id: uid(), name, color: colors[get().groups.length % colors.length], collapsed: false };
				set((s) => ({ groups: [...s.groups, g], tabs: s.tabs.map((t) => (tabIds.includes(t.id) ? { ...t, groupId: g.id } : t)) }));
				return g.id;
			},
			updateGroup(id, patch) {
				set((s) => ({ groups: s.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) }));
			},
			removeGroup(id) {
				set((s) => ({ groups: s.groups.filter((g) => g.id !== id), tabs: s.tabs.map((t) => (t.groupId === id ? { ...t, groupId: undefined } : t)) }));
			},
			addHistory({ url, title, favicon }) {
				if (!get().settings.keepHistory || url.startsWith("equinox://")) return;
				set((s) => {
					const existing = s.history.find((h) => h.url === url);
					const entry: HistoryEntry = { url, title: title || existing?.title || url, favicon: favicon || existing?.favicon, visitedAt: Date.now(), visits: (existing?.visits || 0) + 1 };
					return { history: [entry, ...s.history.filter((h) => h.url !== url)].slice(0, 5000) };
				});
			},
			removeHistory(url) {
				set((s) => ({ history: s.history.filter((h) => h.url !== url) }));
			},
			clearHistory(sinceMs) {
				set((s) => ({ history: sinceMs ? s.history.filter((h) => h.visitedAt < Date.now() - sinceMs) : [], closed: sinceMs ? s.closed : [] }));
			},
			addSearch(q) {
				if (!get().settings.keepSearchHistory) return;
				set((s) => ({ searchHistory: [q, ...s.searchHistory.filter((x) => x !== q)].slice(0, 100) }));
			},
			clearSearchHistory() {
				set({ searchHistory: [] });
			},
			addBookmark({ url, title, folder = "Bookmarks bar" }) {
				if (get().bookmarks.some((b) => b.url === url)) return;
				set((s) => ({ bookmarks: [...s.bookmarks, { id: uid(), url, title, folder, createdAt: Date.now() }] }));
			},
			removeBookmark(id) {
				set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) }));
			},
			updateBookmark(id, patch) {
				set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
			},
			setBookmarks(bookmarks) {
				set({ bookmarks });
			},
			setShortcuts(shortcuts) {
				set({ shortcuts });
			},
			addShortcut(s) {
				set((st) => ({ shortcuts: [...st.shortcuts, { pinned: true, favorite: false, ...s, id: uid() }] }));
			},
			updateShortcut(id, patch) {
				set((s) => ({ shortcuts: s.shortcuts.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
			},
			removeShortcut(id) {
				set((s) => ({ shortcuts: s.shortcuts.filter((x) => x.id !== id) }));
			},
			setSettings(patch) {
				set((s) => ({ settings: { ...s.settings, ...patch } }));
			},
			resetSettings(keys) {
				set((s) => ({
					settings: keys ? { ...s.settings, ...Object.fromEntries(keys.map((k) => [k, DEFAULT_SETTINGS[k]])) } : { ...DEFAULT_SETTINGS, onboarded: true, introSeen: true, lastVersion: s.settings.lastVersion },
				}));
			},
			setUI(patch) {
				set(patch);
			},
			focusAddress() {
				set((s) => ({ focusAddressSeq: s.focusAddressSeq + 1 }));
			},
			factoryReset() {
				localStorage.removeItem("equinox:v1");
				location.reload();
			},
		}),
		{
			name: "equinox:v1",
			version: 1,
			storage: createJSONStorage(() => localStorage),
			partialize: (s) => ({
				tabs: s.settings.startup === "restore" ? s.tabs.filter((t) => !t.private).map((t) => ({ ...t, loading: false, error: undefined, suspended: t.id !== s.activeId })) : [],
				groups: s.groups,
				activeId: s.activeId,
				closed: s.closed,
				history: s.history,
				searchHistory: s.searchHistory,
				bookmarks: s.bookmarks,
				shortcuts: s.shortcuts,
				settings: s.settings,
			}),
			merge: (persisted, current) => {
				const p = (persisted || {}) as Partial<State>;
				const settings = { ...DEFAULT_SETTINGS, ...(p.settings || {}) };
				settings.keybinds = { ...DEFAULT_KEYBINDS, ...(p.settings?.keybinds || {}) };
				settings.trail = { ...DEFAULT_SETTINGS.trail, ...(p.settings?.trail || {}) };
				settings.graphics = { ...DEFAULT_SETTINGS.graphics, ...(p.settings?.graphics || {}) };
				let tabs = p.tabs && p.tabs.length ? p.tabs : current.tabs;
				let activeId = p.activeId && tabs.some((t) => t.id === p.activeId) ? p.activeId : tabs[0].id;
				if (settings.startup === "home" || !p.tabs?.length) {
					tabs = current.tabs;
					activeId = current.activeId;
				}
				// Apply history retention on load.
				const cutoff = settings.historyRetentionDays ? Date.now() - settings.historyRetentionDays * 86400_000 : 0;
				const history = (p.history || []).filter((h) => h.visitedAt >= cutoff);
				return { ...current, ...p, settings, tabs, activeId, history, panel: null, paletteOpen: false, findOpen: false };
			},
		},
	),
);

export const activeTab = () => {
	const s = useStore.getState();
	return s.tabs.find((t) => t.id === s.activeId)!;
};
