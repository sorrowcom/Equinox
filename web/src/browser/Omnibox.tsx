// Combined search and address input with animated suggestions. Used in the toolbar and on Home.
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Clock, Search, Star, Globe2, Command } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useStore } from "../state/store";
import { SEARCH_ENGINES, displayUrl, resolveInput } from "../lib/url";
import { SITES } from "../lib/sites";
import { SiteIcon } from "../components/ui/SiteIcon";
import { ease } from "../lib/motion";
import { openUrl } from "./actions";

type Suggestion = { kind: "search" | "url" | "history" | "bookmark" | "site" | "recent-search"; label: string; sub?: string; value: string; icon?: string; favicon?: string };

function useRemoteSuggestions(q: string, enabled: boolean) {
	const [list, setList] = useState<string[]>([]);
	useEffect(() => {
		if (!enabled || q.length < 2 || /^https?:\/\//.test(q)) return setList([]);
		const ctl = new AbortController();
		const t = setTimeout(() => {
			fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: ctl.signal })
				.then((r) => (r.ok ? r.json() : []))
				.then((d: string[]) => setList(Array.isArray(d) ? d.slice(0, 5) : []))
				.catch(() => {});
		}, 140);
		return () => {
			clearTimeout(t);
			ctl.abort();
		};
	}, [q, enabled]);
	return list;
}

function score(text: string, q: string) {
	const i = text.toLowerCase().indexOf(q);
	return i < 0 ? -1 : i === 0 ? 3 : 1;
}

export type OmniboxHandle = { focus: () => void };

export const Omnibox = forwardRef<OmniboxHandle, { value: string; variant: "toolbar" | "hero"; onSubmitted?: () => void; autoFocus?: boolean }>(function Omnibox({ value, variant, onSubmitted, autoFocus }, fwd) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [focused, setFocused] = useState(false);
	const [text, setText] = useState("");
	const [sel, setSel] = useState(0);
	const [dirty, setDirty] = useState(false);
	const history = useStore((s) => s.history);
	const bookmarks = useStore((s) => s.bookmarks);
	const searches = useStore((s) => s.searchHistory);
	const engine = useStore((s) => s.settings.searchEngine);
	const suggestOn = useStore((s) => s.settings.searchSuggestions);
	useImperativeHandle(fwd, () => ({ focus: () => inputRef.current?.focus() }));

	useEffect(() => {
		if (!focused) setText(value);
	}, [value, focused]);

	const q = dirty ? text.trim() : "";
	const remote = useRemoteSuggestions(q, suggestOn && focused);

	const suggestions = useMemo<Suggestion[]>(() => {
		const lq = q.toLowerCase();
		if (!focused) return [];
		if (!lq) {
			return [
				...searches.slice(0, 3).map((s) => ({ kind: "recent-search" as const, label: s, value: s })),
				...history.slice(0, 4).map((h) => ({ kind: "history" as const, label: h.title, sub: displayUrl(h.url), value: h.url, favicon: h.favicon })),
			];
		}
		const out: (Suggestion & { s: number })[] = [];
		const seen = new Set<string>();
		const push = (x: Suggestion, s: number) => {
			if (s < 0 || seen.has(x.value)) return;
			seen.add(x.value);
			out.push({ ...x, s });
		};
		for (const site of SITES) push({ kind: "site", label: site.name, sub: displayUrl(site.url), value: site.url, icon: site.icon }, Math.max(score(site.name, lq), score(site.url, lq)) + 1);
		for (const b of bookmarks) push({ kind: "bookmark", label: b.title, sub: displayUrl(b.url), value: b.url }, Math.max(score(b.title, lq), score(b.url, lq)) + 0.5);
		for (const h of history.slice(0, 800)) push({ kind: "history", label: h.title, sub: displayUrl(h.url), value: h.url, favicon: h.favicon }, Math.max(score(h.title, lq), score(h.url, lq)) + Math.min(h.visits, 10) / 20);
		const local = out.sort((a, b) => b.s - a.s).slice(0, 5);
		const resolved = resolveInput(q, engine);
		const isUrl = /^https?:\/\//.test(resolved) && !resolved.startsWith(SEARCH_ENGINES[engine].url.split("%s")[0]);
		const head: Suggestion = isUrl ? { kind: "url", label: displayUrl(resolved), sub: "Go to site", value: resolved } : { kind: "search", label: q, sub: `Search ${SEARCH_ENGINES[engine].name}`, value: q };
		const rem = remote.filter((r) => r.toLowerCase() !== lq).slice(0, 4).map((r) => ({ kind: "search" as const, label: r, value: r }));
		const recent = searches.filter((s) => s.toLowerCase().startsWith(lq) && s.toLowerCase() !== lq).slice(0, 2).map((s) => ({ kind: "recent-search" as const, label: s, value: s }));
		return [head, ...local, ...recent, ...rem].slice(0, 9);
	}, [q, focused, history, bookmarks, searches, remote, engine]);

	useEffect(() => setSel(0), [q]);

	const submit = (v: string, opts: { newTab?: boolean } = {}) => {
		if (!v.trim()) return;
		openUrl(v, opts);
		setDirty(false);
		inputRef.current?.blur();
		onSubmitted?.();
	};

	const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setSel((s) => Math.min(suggestions.length - 1, s + 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setSel((s) => Math.max(0, s - 1));
		} else if (e.key === "Enter") {
			e.preventDefault();
			const pick = dirty && suggestions[sel] ? suggestions[sel].value : text;
			submit(pick, { newTab: e.altKey || e.metaKey });
		} else if (e.key === "Escape") {
			setText(value);
			setDirty(false);
			inputRef.current?.blur();
		}
	};

	const hero = variant === "hero";
	const open = focused && suggestions.length > 0 && (dirty || hero || !value);

	return (
		<div className={`relative ${hero ? "w-full" : "min-w-0 flex-1"}`}>
			<div
				className={`group relative flex items-center gap-2.5 transition-[background-color,box-shadow] duration-200 ${
					hero
						? "h-[52px] rounded-[var(--radius-lg)] bg-umbra/80 px-4 shadow-[inset_0_0_0_1px_var(--color-line),0_20px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-md focus-within:shadow-[inset_0_0_0_1px_var(--color-mute),0_20px_60px_-30px_rgba(0,0,0,0.9)]"
						: "h-8 rounded-[var(--radius-sm)] bg-umbra-2 px-2.5 hairline focus-within:bg-penumbra"
				}`}
			>
				<Search size={hero ? 17 : 14} strokeWidth={1.75} className="shrink-0 text-mute" />
				<input
					ref={inputRef}
					value={text}
					autoFocus={autoFocus}
					spellCheck={false}
					autoCapitalize="off"
					autoComplete="off"
					enterKeyHint="go"
					aria-label="Search or enter address"
					role="combobox"
					aria-expanded={open}
					aria-controls="omnibox-list"
					placeholder={hero ? "Search the web or type an address" : "Search or enter address"}
					onFocus={(e) => {
						setFocused(true);
						setText(value.startsWith("equinox://home") ? "" : value);
						requestAnimationFrame(() => e.target.select());
					}}
					onBlur={() => setTimeout(() => setFocused(false), 120)}
					onChange={(e) => {
						setText(e.target.value);
						setDirty(true);
					}}
					onKeyDown={onKey}
					className={`min-w-0 flex-1 bg-transparent text-corona outline-none focus-visible:outline-none placeholder:text-mute ${hero ? "text-[15.5px]" : "font-mono text-[12.5px]"} ${!focused && !hero ? "text-silver" : ""}`}
				/>
				{hero && (
					<span className="hidden items-center gap-1 text-[11px] text-mute sm:flex">
						{/Mac|iPhone|iPad/.test(navigator.platform) ? <><Command size={11} /> K</> : "Ctrl K"}
					</span>
				)}
			</div>
			<AnimatePresence>
				{open && (
					<motion.ul
						id="omnibox-list"
						role="listbox"
						initial={{ opacity: 0, y: -6, scale: 0.99 }}
						animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.18, ease: ease.out, staggerChildren: 0.018 } }}
						exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
						className={`absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-[var(--radius-md)] border border-line bg-umbra-2/98 p-1 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-md ${hero ? "text-[14px]" : "text-[13px]"}`}
					>
						{suggestions.map((s, i) => (
							<motion.li
								key={s.kind + s.value}
								role="option"
								aria-selected={i === sel}
								variants={{ hidden: { opacity: 0, x: -4 }, show: { opacity: 1, x: 0 } }}
								initial="hidden"
								animate="show"
								onPointerEnter={() => setSel(i)}
								onMouseDown={(e) => {
									e.preventDefault();
									submit(s.value, { newTab: e.button === 1 });
								}}
								className="relative flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] px-2.5 py-2"
							>
								{i === sel && <motion.span layoutId={`omni-sel-${variant}`} className="absolute inset-0 rounded-[var(--radius-sm)] bg-penumbra" transition={{ type: "spring", stiffness: 600, damping: 45 }} />}
								<span className="relative grid size-5 place-items-center text-mute">
									{s.kind === "site" ? (
										<SiteIcon icon={s.icon} size={15} />
									) : s.kind === "history" ? (
										s.favicon ? <SiteIcon favicon={s.favicon} size={15} /> : <Clock size={14} />
									) : s.kind === "bookmark" ? (
										<Star size={14} />
									) : s.kind === "url" ? (
										<Globe2 size={14} />
									) : s.kind === "recent-search" ? (
										<Clock size={14} />
									) : (
										<Search size={14} />
									)}
								</span>
								<span className="relative min-w-0 flex-1 truncate text-corona">{s.label}</span>
								{s.sub && <span className="relative hidden max-w-[45%] truncate font-mono text-[11.5px] text-mute sm:block">{s.sub}</span>}
								{i === sel && <ArrowUpRight size={13} className="relative text-mute" />}
							</motion.li>
						))}
					</motion.ul>
				)}
			</AnimatePresence>
		</div>
	);
});
