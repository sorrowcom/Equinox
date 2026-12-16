// What's new: the release notes for this version, revealed one group at a time.
import { motion } from "motion/react";
import { Sparkles, Orbit, Rows3, Palette, Shield, Gauge, Server, Wifi } from "lucide-react";
import { Sheet } from "../components/ui/primitives";
import { ease } from "../lib/motion";

const NOTES: { icon: typeof Sparkles; title: string; items: string[] }[] = [
	{ icon: Wifi, title: "Fewer failed page loads", items: ["When a page can't load, Equinox now says whether the server, the relay connection or the site is the problem, and retries once by itself.", "The server prefers IPv4, which fixes connection errors on networks with broken IPv6."] },
	{ icon: Orbit, title: "A new home", items: ["Seven animated scenes: Horizon, Eclipse, Orbit, Celestial, Singularity, Minimal and Custom.", "A new mark and wordmark that respond to your cursor.", "A redesigned search bar with an engine picker, and suggestions grouped by tabs, shortcuts, bookmarks and history.", "Shortcut collections: your shortcuts, popular sites, recent and most visited."] },
	{ icon: Sparkles, title: "Motion", items: ["A cinematic opening with a short version for later launches. Click or press a key to skip.", "Eight cursor effects with length, density, size, speed, glow, opacity and fade controls.", "Magnetic buttons, cursor lighting and tilting tiles, all adjustable or off."] },
	{ icon: Rows3, title: "Browsing", items: ["Workspaces, each with its own tabs and optionally separate cookies.", "Resizable split view, reading mode, picture-in-picture and per-site page zoom.", "Tab hover cards, three tab styles, compact layout and a glass toolbar.", "Session snapshots, a startup page and daily settings backups."] },
	{ icon: Palette, title: "Theme Studio", items: ["Nine built-in themes. Edit any colour live, then save, duplicate, import or export. Theme files are checked and can't run code."] },
	{ icon: Gauge, title: "Performance", items: ["Five graphics presets, from Ultra performance (no WebGL) to Ultra quality.", "Scenes lower their resolution, then their preset, when frames slow down, and pause while you browse."] },
	{ icon: Shield, title: "Privacy and security", items: ["A Privacy and Security Center that explains who can see what, with the controls in one place."] },
	{ icon: Server, title: "Server", items: ["A dashboard with live graphs for the server's connections, requests, CPU and memory, behind the admin token."] },
];

export default function WhatsNew({ open, onClose }: { open: boolean; onClose: () => void }) {
	return (
		<Sheet open={open} onClose={onClose} title={`What's new in Equinox ${__APP_VERSION__}`} icon={Sparkles} width={640}>
			<div className="relative p-6">
				{/* The timeline draws down as the groups arrive. */}
				<motion.span aria-hidden="true" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 1.4, ease: ease.out, delay: 0.1 }} className="absolute bottom-8 left-[39px] top-8 w-px origin-top bg-gradient-to-b from-silver/50 via-line to-transparent" />
				<ol className="relative flex flex-col gap-6">
					{NOTES.map((n, i) => (
						<motion.li key={n.title} initial={{ opacity: 0, x: -10, filter: "blur(4px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} transition={{ duration: 0.55, ease: ease.out, delay: 0.15 + i * 0.08 }} className="flex gap-4">
							<span className="relative z-[1] grid size-8 shrink-0 place-items-center rounded-full bg-umbra-2 text-silver shadow-[0_0_0_4px_var(--color-umbra),inset_0_0_0_1px_var(--color-line)]">
								<n.icon size={14} strokeWidth={1.75} />
							</span>
							<div className="pt-1">
								<h3 className="text-[14px] font-medium text-corona">{n.title}</h3>
								<ul className="mt-1.5 flex flex-col gap-1 text-[12.5px] leading-relaxed text-silver">
									{n.items.map((it) => (
										<li key={it}>{it}</li>
									))}
								</ul>
							</div>
						</motion.li>
					))}
				</ol>
			</div>
		</Sheet>
	);
}
