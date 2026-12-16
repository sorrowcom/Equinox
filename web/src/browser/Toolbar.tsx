// Navigation toolbar, bookmarks bar and find bar.
import { AnimatePresence, motion } from "motion/react";
import {
	ArrowLeft,
	ArrowRight,
	RotateCw,
	X,
	House,
	Star,
	EllipsisVertical,
	EyeOff,
	Settings,
	History,
	Bookmark,
	LayoutGrid,
	Maximize2,
	Copy,
	ExternalLink,
	Plus,
	PanelLeft,
	CircleHelp,
	Search,
	ChevronUp,
	ChevronDown,
	Command,
	Download,
	Folder,
	ShieldCheck,
	TriangleAlert,
	Ban,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStore } from "../state/store";
import { HOME, displayUrl, hostOf } from "../lib/url";
import { IconButton, openMenu, Tooltip } from "../components/ui/primitives";
import { SiteIcon } from "../components/ui/SiteIcon";
import { Omnibox, type OmniboxHandle } from "./Omnibox";
import { bookmarkActive, copyUrl, goBack, goForward, goHome, openExternally, reload, stop, toggleFullscreen, openUrl } from "./actions";
import { findInFrame } from "./frames";
import { compatOf, siteForUrl } from "../lib/sites";
import { TabStrip } from "./Tabs";
import { Logo } from "../components/ui/Logo";

function CompatBadge({ url }: { url: string }) {
	const site = siteForUrl(url);
	if (!site) return null;
	const c = compatOf(site.id);
	if (c.status === "untested") return null;
	const map = {
		works: { I: ShieldCheck, cls: "text-ok", text: `${site.name} loaded in Equinox's compatibility test${c.testedAt ? ` (${c.testedAt})` : ""}. ${c.note || ""}` },
		partial: { I: TriangleAlert, cls: "text-warn", text: `${site.name}: ${c.note || "some features may not work"}` },
		blocked: { I: Ban, cls: "text-danger", text: `${site.name}: ${c.note || "does not work through the proxy"}` },
	} as const;
	const m = map[c.status];
	return (
		<Tooltip label={m.text}>
			<span className={`grid size-6 place-items-center ${m.cls}`} tabIndex={0} aria-label={m.text}>
				<m.I size={13} strokeWidth={1.75} />
			</span>
		</Tooltip>
	);
}

function mainMenu(e: React.MouseEvent) {
	const s = useStore.getState();
	const t = s.tabs.find((x) => x.id === s.activeId)!;
	const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
	openMenu({ clientX: r.right - 230, clientY: r.bottom + 6 }, [
		{ label: "New tab", icon: Plus, hint: "Alt+T", onSelect: () => s.newTab() },
		{ label: "New private tab", icon: EyeOff, hint: "Alt+Shift+P", onSelect: () => s.newTab(HOME, { private: true }) },
		{ divider: true },
		{ label: "History", icon: History, hint: "Alt+Y", onSelect: () => s.setUI({ panel: "history" }) },
		{ label: "Bookmarks", icon: Bookmark, hint: "Alt+B", onSelect: () => s.setUI({ panel: "bookmarks" }) },
		{ label: "Website directory", icon: LayoutGrid, onSelect: () => s.setUI({ panel: "directory" }) },
		{ label: "Downloads", icon: Download, onSelect: () => s.setUI({ panel: "downloads" }) },
		{ label: "Command palette", icon: Command, hint: "Ctrl+K", onSelect: () => s.setUI({ paletteOpen: true }) },
		{ divider: true },
		{ label: "Find in page", icon: Search, hint: "Alt+F", disabled: t.url === HOME, onSelect: () => s.setUI({ findOpen: true }) },
		{ label: "Copy link", icon: Copy, disabled: t.url === HOME, onSelect: () => copyUrl() },
		{ label: "Open site directly", icon: ExternalLink, disabled: t.url === HOME, onSelect: () => openExternally() },
		{ label: "Fullscreen", icon: Maximize2, hint: "Alt+Enter", onSelect: toggleFullscreen },
		{ label: s.settings.verticalTabs ? "Horizontal tabs" : "Vertical tabs", icon: PanelLeft, onSelect: () => s.setSettings({ verticalTabs: !s.settings.verticalTabs }) },
		{ divider: true },
		{ label: "Help", icon: CircleHelp, onSelect: () => s.setUI({ panel: "help" }) },
		{ label: "Settings", icon: Settings, hint: "Alt+,", onSelect: () => s.setUI({ panel: "settings" }) },
	]);
}

export function Toolbar() {
	const tab = useStore((s) => s.tabs.find((t) => t.id === s.activeId)!);
	const bookmarked = useStore((s) => s.bookmarks.some((b) => b.url === tab.url));
	const focusSeq = useStore((s) => s.focusAddressSeq);
	const vertical = useStore((s) => s.settings.verticalTabs);
	const omni = useRef<OmniboxHandle>(null);
	useEffect(() => {
		if (focusSeq) omni.current?.focus();
	}, [focusSeq]);
	const isHome = tab.url === HOME;
	return (
		<div className="relative">
			{!vertical && (
				<div className="flex items-center gap-1 pl-2 pr-1.5 pt-1">
					<button onClick={goHome} aria-label="Equinox home" className="mr-1 grid size-7 place-items-center rounded-[var(--radius-sm)] hover:bg-umbra-2">
						<Logo size={17} />
					</button>
					<TabStrip />
				</div>
			)}
			<div className="flex h-11 items-center gap-0.5 px-1.5">
				<IconButton icon={ArrowLeft} label="Back" onClick={goBack} disabled={isHome} magnetic />
				<IconButton icon={ArrowRight} label="Forward" onClick={goForward} disabled={isHome} magnetic />
				{tab.loading ? <IconButton icon={X} label="Stop loading" onClick={stop} magnetic /> : <IconButton icon={RotateCw} label="Reload" hint="Alt+R" onClick={reload} disabled={isHome} magnetic />}
				<IconButton icon={House} label="Home" hint="Alt+H" onClick={goHome} className="hidden sm:grid" magnetic />
				<div className="mx-1.5 flex min-w-0 flex-1 items-center gap-1">
					{tab.private && (
						<Tooltip label="Private tab: not saved to history, cookies discarded when closed">
							<span className="flex h-6 items-center gap-1 rounded-[5px] bg-private/12 px-1.5 text-[11.5px] text-private" tabIndex={0}>
								<EyeOff size={12} /> <span className="hidden md:inline">Private</span>
							</span>
						</Tooltip>
					)}
					{!isHome && <CompatBadge url={tab.url} />}
					<Omnibox ref={omni} value={isHome ? "" : tab.url} variant="toolbar" />
				</div>
				<IconButton icon={Star} label={bookmarked ? "Remove bookmark" : "Bookmark this page"} hint="Alt+D" onClick={bookmarkActive} disabled={isHome} active={bookmarked} className={bookmarked ? "text-dawn" : ""} />
				<IconButton icon={EllipsisVertical} label="Menu" onClick={mainMenu} />
			</div>
			<AnimatePresence>{tab.loading && <motion.div key="lb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.4 } }} className="loading-bar absolute bottom-0 left-0 right-0 h-px" />}</AnimatePresence>
		</div>
	);
}

export function BookmarksBar() {
	const all = useStore((s) => s.bookmarks);
	const bookmarks = all.filter((b) => b.folder === "Bookmarks bar");
	const other = all.filter((b) => b.folder !== "Bookmarks bar");
	const remove = useStore((s) => s.removeBookmark);
	if (!bookmarks.length && !other.length) return null;
	return (
		<div className="no-scrollbar flex h-8 items-center gap-0.5 overflow-x-auto px-2 text-[12px]">
			{bookmarks.map((b) => (
				<button
					key={b.id}
					onClick={(e) => openUrl(b.url, { newTab: e.ctrlKey || e.metaKey })}
					onAuxClick={(e) => e.button === 1 && openUrl(b.url, { newTab: true })}
					onContextMenu={(e) =>
						openMenu(e, [
							{ label: "Open in new tab", icon: Plus, onSelect: () => openUrl(b.url, { newTab: true }) },
							{ label: "Open in private tab", icon: EyeOff, onSelect: () => openUrl(b.url, { private: true }) },
							{ label: "Remove", icon: X, danger: true, onSelect: () => remove(b.id) },
						])
					}
					className="flex h-6 max-w-[180px] shrink-0 items-center gap-1.5 rounded-[5px] px-2 text-silver hover:bg-umbra-2 hover:text-corona"
					title={b.url}
				>
					<SiteIcon icon={siteForUrl(b.url)?.icon} size={12} />
					<span className="truncate">{b.title || hostOf(b.url)}</span>
				</button>
			))}
			{other.length > 0 && (
				<button
					onClick={(e) => openMenu(e, other.slice(0, 30).map((b) => ({ label: b.title || displayUrl(b.url), onSelect: () => openUrl(b.url) })))}
					className="ml-auto flex h-6 shrink-0 items-center gap-1.5 rounded-[5px] px-2 text-silver hover:bg-umbra-2"
				>
					<Folder size={12} /> Other bookmarks
				</button>
			)}
		</div>
	);
}

export function FindBar() {
	const open = useStore((s) => s.findOpen);
	const activeId = useStore((s) => s.activeId);
	const setUI = useStore((s) => s.setUI);
	const [q, setQ] = useState("");
	const [result, setResult] = useState<boolean | null | undefined>(undefined);
	const run = (back = false) => q && setResult(findInFrame(activeId, q, back));
	return (
		<AnimatePresence>
			{open && (
				<motion.div
					initial={{ opacity: 0, y: -8 }}
					animate={{ opacity: 1, y: 0 }}
					exit={{ opacity: 0, y: -6 }}
					className="absolute right-3 top-2 z-30 flex items-center gap-1 rounded-[var(--radius-md)] border border-line bg-umbra-2 p-1 pl-3 shadow-xl"
				>
					<Search size={13} className="text-mute" />
					<input
						autoFocus
						value={q}
						onChange={(e) => {
							setQ(e.target.value);
							setResult(undefined);
						}}
						onKeyDown={(e) => {
							if (e.key === "Enter") run(e.shiftKey);
							if (e.key === "Escape") setUI({ findOpen: false });
						}}
						placeholder="Find in page"
						aria-label="Find in page"
						className="w-48 bg-transparent px-1 text-[13px] outline-none placeholder:text-mute"
					/>
					<span className="w-24 text-[11px] text-mute">{result === null ? "Not supported here" : result === false ? "No matches" : ""}</span>
					<IconButton icon={ChevronUp} label="Previous match" onClick={() => run(true)} />
					<IconButton icon={ChevronDown} label="Next match" onClick={() => run(false)} />
					<IconButton icon={X} label="Close find" onClick={() => setUI({ findOpen: false })} />
				</motion.div>
			)}
		</AnimatePresence>
	);
}
