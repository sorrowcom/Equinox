// Browser commands, shared by keyboard shortcuts, menus and the command palette.
import { activeTab, useStore } from "../state/store";
import { HOME, internalPage, resolveInput } from "../lib/url";
import { getFrame, setMuted, stopLoading } from "./frames";
import { toast } from "../components/ui/toast";

const S = () => useStore.getState();

export function openUrl(input: string, opts: { newTab?: boolean; private?: boolean } = {}) {
	const s = S();
	const url = resolveInput(input, s.settings.searchEngine);
	if (url !== input.trim() && !/^https?:\/\//i.test(input.trim()) && !internalPage(input)) s.addSearch(input.trim());
	const page = internalPage(url);
	if (page && page !== "home") {
		s.setUI({ panel: page as never });
		return;
	}
	if (opts.newTab || opts.private) {
		s.newTab(url, { private: opts.private });
		return;
	}
	s.navigate(s.activeId, url);
}

export function goBack() {
	getFrame(S().activeId)?.frame.back();
}
export function goForward() {
	getFrame(S().activeId)?.frame.forward();
}
export function reload() {
	const t = activeTab();
	const f = getFrame(t.id);
	if (f) {
		S().updateTab(t.id, { loading: true, error: undefined });
		f.frame.reload();
	} else if (t.url !== HOME) S().navigate(t.id, t.url);
}
export function stop() {
	const id = S().activeId;
	stopLoading(id);
	S().updateTab(id, { loading: false });
}
export function goHome() {
	S().navigate(S().activeId, HOME);
}

export function toggleMute(id = S().activeId) {
	const t = S().tabs.find((x) => x.id === id);
	if (!t) return;
	setMuted(id, !t.muted);
	S().updateTab(id, { muted: !t.muted });
}

export async function copyUrl(id = S().activeId) {
	const t = S().tabs.find((x) => x.id === id);
	if (!t || t.url === HOME) return;
	try {
		await navigator.clipboard.writeText(t.url);
		toast("Link copied", { kind: "success" });
	} catch {
		toast("Couldn't copy: clipboard access was blocked", { kind: "error" });
	}
}

/** Opens the real site directly in the browser, outside the proxy. */
export function openExternally(id = S().activeId) {
	const t = S().tabs.find((x) => x.id === id);
	if (t && /^https?:/.test(t.url)) window.open(t.url, "_blank", "noopener,noreferrer");
}

export function bookmarkActive() {
	const t = activeTab();
	if (!/^https?:/.test(t.url)) return;
	const s = S();
	const existing = s.bookmarks.find((b) => b.url === t.url);
	if (existing) {
		s.removeBookmark(existing.id);
		toast("Bookmark removed");
	} else {
		s.addBookmark({ url: t.url, title: t.title });
		toast("Bookmarked", { kind: "success", action: { label: "Undo", run: () => S().removeBookmark(S().bookmarks.find((b) => b.url === t.url)!.id) } });
	}
}

export async function toggleFullscreen() {
	try {
		if (document.fullscreenElement) await document.exitFullscreen();
		else await document.documentElement.requestFullscreen();
	} catch {
		// iOS Safari has no element fullscreen; fall back to hiding the chrome.
		S().setUI({ toolbarHidden: !S().toolbarHidden });
	}
}

export function cycleTab(dir: 1 | -1) {
	const { tabs, activeId, activate } = S();
	const i = tabs.findIndex((t) => t.id === activeId);
	activate(tabs[(i + dir + tabs.length) % tabs.length].id);
}

export function zoom(delta: number | null) {
	const s = S();
	const v = delta === null ? 1 : Math.min(1.3, Math.max(0.8, Math.round((s.settings.uiScale + delta) * 100) / 100));
	s.setSettings({ uiScale: v });
	toast(`Interface zoom ${Math.round(v * 100)}%`);
}

export const ACTIONS: Record<string, { label: string; run: () => void }> = {
	newTab: { label: "New tab", run: () => S().newTab() },
	privateTab: { label: "New private tab", run: () => S().newTab(HOME, { private: true }) },
	closeTab: { label: "Close tab", run: () => S().closeTab(S().activeId) },
	reopenTab: { label: "Reopen closed tab", run: () => S().reopenClosed() },
	nextTab: { label: "Next tab", run: () => cycleTab(1) },
	prevTab: { label: "Previous tab", run: () => cycleTab(-1) },
	focusAddress: { label: "Focus address bar", run: () => S().focusAddress() },
	reload: { label: "Reload page", run: reload },
	home: { label: "Go home", run: goHome },
	palette: { label: "Command palette", run: () => S().setUI({ paletteOpen: !S().paletteOpen }) },
	settings: { label: "Open settings", run: () => S().setUI({ panel: "settings" }) },
	history: { label: "Open history", run: () => S().setUI({ panel: "history" }) },
	bookmarks: { label: "Open bookmarks", run: () => S().setUI({ panel: "bookmarks" }) },
	bookmarkPage: { label: "Bookmark this page", run: bookmarkActive },
	find: { label: "Find in page", run: () => S().setUI({ findOpen: true }) },
	fullscreen: { label: "Toggle fullscreen", run: toggleFullscreen },
	toggleToolbar: { label: "Hide or show toolbar", run: () => S().setUI({ toolbarHidden: !S().toolbarHidden }) },
	toggleVerticalTabs: { label: "Toggle vertical tabs", run: () => S().setSettings({ verticalTabs: !S().settings.verticalTabs }) },
	duplicateTab: { label: "Duplicate tab", run: () => S().duplicateTab(S().activeId) },
	zoomIn: { label: "Zoom interface in", run: () => zoom(0.05) },
	zoomOut: { label: "Zoom interface out", run: () => zoom(-0.05) },
	zoomReset: { label: "Reset interface zoom", run: () => zoom(null) },
};

/* ---------- keyboard ---------- */
export function comboOf(e: KeyboardEvent): string {
	const k = e.key.toLowerCase();
	const named: Record<string, string> = { ",": "comma", "=": "equal", "+": "equal", "-": "minus", " ": "space" };
	// With Alt held, macOS reports special characters in e.key, so prefer the physical key.
	const code = e.code.startsWith("Key") ? e.code.slice(3).toLowerCase() : e.code.startsWith("Digit") ? e.code.slice(5) : null;
	const key = named[k] || (e.altKey && code ? code : k);
	const parts = [];
	if (e.ctrlKey || e.metaKey) parts.push("mod");
	if (e.altKey) parts.push("alt");
	if (e.shiftKey) parts.push("shift");
	parts.push(key);
	return parts.join("+");
}

export function handleKey(e: KeyboardEvent): boolean {
	if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return false;
	const combo = comboOf(e);
	const binds = S().settings.keybinds;
	for (const [action, c] of Object.entries(binds)) {
		if (c === combo && ACTIONS[action]) {
			e.preventDefault();
			e.stopPropagation();
			ACTIONS[action].run();
			return true;
		}
	}
	return false;
}
