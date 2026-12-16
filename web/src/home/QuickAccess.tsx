// Quick access shortcuts: drag to rearrange, folders, favorites, pin/unpin, custom names and icons.
import { AnimatePresence, motion } from "motion/react";
import { Plus, Pencil, Trash2, Star, StarOff, FolderInput, FolderOutput, ArrowLeft, ArrowRight, EyeOff, PinOff, Folder } from "lucide-react";
import { useState } from "react";
import { useStore, type Shortcut } from "../state/store";
import { SiteIcon } from "../components/ui/SiteIcon";
import { openMenu, type MenuItem } from "../components/ui/primitives";
import { spring } from "../lib/motion";
import { openUrl } from "../browser/actions";
import { compatOf, siteForUrl } from "../lib/sites";
import { ShortcutEditor } from "./ShortcutEditor";

function compatDot(url: string) {
	const s = siteForUrl(url);
	if (!s) return null;
	const c = compatOf(s.id).status;
	if (c === "untested" || c === "works") return null;
	return <span className={`absolute right-1.5 top-1.5 size-1.5 rounded-full ${c === "partial" ? "bg-warn" : "bg-danger"}`} title={c === "partial" ? "Partially works" : "Doesn't work through the proxy"} />;
}

function Tile({ s, style, onDragStart, onDragEnter, onDragEnd, dragging, menu }: { s: Shortcut; style: "tiles" | "minimal"; onDragStart: () => void; onDragEnter: () => void; onDragEnd: () => void; dragging: boolean; menu: MenuItem[] }) {
	return (
		<motion.li layout transition={spring.layout} className="list-none">
			<motion.a
				href={s.url}
				draggable
				onDragStart={(e) => {
					(e as unknown as DragEvent).dataTransfer?.setData("text/uri-list", s.url);
					onDragStart();
				}}
				onDragEnter={onDragEnter}
				onDragOver={(e) => e.preventDefault()}
				onDragEnd={onDragEnd}
				onClick={(e) => {
					e.preventDefault();
					openUrl(s.url, { newTab: e.ctrlKey || e.metaKey });
				}}
				onAuxClick={(e) => e.button === 1 && (e.preventDefault(), openUrl(s.url, { newTab: true }))}
				onContextMenu={(e) => openMenu(e, menu)}
				whileHover={{ y: -2 }}
				whileTap={{ scale: 0.95 }}
				transition={spring.snappy}
				className={`group relative flex flex-col items-center gap-2 rounded-[var(--radius-md)] outline-none ${style === "tiles" ? "w-[76px] py-2.5" : "w-[64px] py-1.5"} ${dragging ? "opacity-40" : ""}`}
				aria-label={s.title}
			>
				<span
					className={`relative grid place-items-center transition-[background-color,box-shadow] duration-200 ${
						style === "tiles" ? "size-[46px] rounded-[12px] bg-umbra/85 shadow-[inset_0_0_0_1px_var(--color-line)] backdrop-blur-sm group-hover:bg-penumbra group-hover:shadow-[inset_0_0_0_1px_var(--color-mute)]" : "size-9"
					}`}
				>
					<SiteIcon icon={s.icon} size={style === "tiles" ? 21 : 22} />
					{s.favorite && <Star size={9} className="absolute -right-0.5 -top-0.5 fill-dawn text-dawn" />}
					{compatDot(s.url)}
				</span>
				<span className="max-w-full truncate px-0.5 text-[11.5px] text-silver group-hover:text-corona">{s.title}</span>
			</motion.a>
		</motion.li>
	);
}

function FolderTile({ name, items, style }: { name: string; items: Shortcut[]; style: "tiles" | "minimal" }) {
	const updateShortcut = useStore((s) => s.updateShortcut);
	return (
		<motion.li layout transition={spring.layout} className="list-none">
			<motion.button
				whileHover={{ y: -2 }}
				whileTap={{ scale: 0.95 }}
				onClick={(e) =>
					openMenu(e, [
						{ heading: name },
						...items.map((s) => ({ label: s.title, onSelect: () => openUrl(s.url) })),
						{ divider: true },
						{ label: "Ungroup folder", icon: FolderOutput, onSelect: () => items.forEach((s) => updateShortcut(s.id, { folder: undefined })) },
					])
				}
				className={`group flex flex-col items-center gap-2 ${style === "tiles" ? "w-[76px] py-2.5" : "w-[64px] py-1.5"}`}
				aria-label={`${name} folder, ${items.length} shortcuts`}
			>
				<span className="grid size-[46px] grid-cols-2 place-items-center gap-0.5 rounded-[12px] bg-umbra/85 p-1.5 shadow-[inset_0_0_0_1px_var(--color-line)] group-hover:bg-penumbra">
					{items.slice(0, 4).map((s) => (
						<SiteIcon key={s.id} icon={s.icon} size={13} />
					))}
				</span>
				<span className="flex max-w-full items-center gap-1 truncate text-[11.5px] text-silver group-hover:text-corona">
					<Folder size={10} /> {name}
				</span>
			</motion.button>
		</motion.li>
	);
}

export function QuickAccess() {
	const shortcuts = useStore((s) => s.shortcuts);
	const setShortcuts = useStore((s) => s.setShortcuts);
	const update = useStore((s) => s.updateShortcut);
	const remove = useStore((s) => s.removeShortcut);
	const style = useStore((s) => s.settings.shortcutStyle);
	const [drag, setDrag] = useState<string | null>(null);
	const [editing, setEditing] = useState<Shortcut | "new" | null>(null);

	const pinned = shortcuts.filter((s) => s.pinned);
	const loose = [...pinned.filter((s) => !s.folder && s.favorite), ...pinned.filter((s) => !s.folder && !s.favorite)];
	const folders = [...new Set(pinned.filter((s) => s.folder).map((s) => s.folder!))];

	const move = (id: string, dir: -1 | 1) => {
		const i = shortcuts.findIndex((s) => s.id === id);
		const j = i + dir;
		if (j < 0 || j >= shortcuts.length) return;
		const next = [...shortcuts];
		[next[i], next[j]] = [next[j], next[i]];
		setShortcuts(next);
	};

	const menuFor = (s: Shortcut): MenuItem[] => [
		{ label: "Open in new tab", icon: Plus, onSelect: () => openUrl(s.url, { newTab: true }) },
		{ label: "Open in private tab", icon: EyeOff, onSelect: () => openUrl(s.url, { private: true }) },
		{ divider: true },
		{ label: "Edit", icon: Pencil, onSelect: () => setEditing(s) },
		{ label: s.favorite ? "Remove from favorites" : "Add to favorites", icon: s.favorite ? StarOff : Star, onSelect: () => update(s.id, { favorite: !s.favorite }) },
		{
			label: "Move to folder…",
			icon: FolderInput,
			onSelect: () => {
				const name = prompt("Folder name", folders[0] || "Folder");
				if (name) update(s.id, { folder: name.slice(0, 24) });
			},
		},
		{ label: "Move left", icon: ArrowLeft, onSelect: () => move(s.id, -1) },
		{ label: "Move right", icon: ArrowRight, onSelect: () => move(s.id, 1) },
		{ label: "Unpin from home", icon: PinOff, onSelect: () => update(s.id, { pinned: false }) },
		{ divider: true },
		{ label: "Remove", icon: Trash2, danger: true, onSelect: () => remove(s.id) },
	];

	const onEnter = (overId: string) => {
		if (!drag || drag === overId) return;
		const next = [...shortcuts];
		const a = next.findIndex((s) => s.id === drag);
		const b = next.findIndex((s) => s.id === overId);
		const [it] = next.splice(a, 1);
		next.splice(b, 0, it);
		setShortcuts(next);
	};

	return (
		<>
			<ul className="flex max-w-[720px] flex-wrap justify-center gap-x-1 gap-y-1" aria-label="Quick access">
				<AnimatePresence initial={false}>
					{loose.map((s) => (
						<Tile key={s.id} s={s} style={style} dragging={drag === s.id} onDragStart={() => setDrag(s.id)} onDragEnter={() => onEnter(s.id)} onDragEnd={() => setDrag(null)} menu={menuFor(s)} />
					))}
					{folders.map((f) => (
						<FolderTile key={`f-${f}`} name={f} items={pinned.filter((s) => s.folder === f)} style={style} />
					))}
				</AnimatePresence>
				<motion.li layout className="list-none">
					<motion.button
						whileHover={{ y: -2 }}
						whileTap={{ scale: 0.95 }}
						onClick={() => setEditing("new")}
						className={`group flex flex-col items-center gap-2 ${style === "tiles" ? "w-[76px] py-2.5" : "w-[64px] py-1.5"}`}
						aria-label="Add shortcut"
					>
						<span className="grid size-[46px] place-items-center rounded-[12px] border border-dashed border-line text-mute group-hover:border-mute group-hover:text-corona">
							<Plus size={18} strokeWidth={1.5} />
						</span>
						<span className="text-[11.5px] text-mute group-hover:text-silver">Add</span>
					</motion.button>
				</motion.li>
			</ul>
			<ShortcutEditor value={editing} onClose={() => setEditing(null)} />
		</>
	);
}
