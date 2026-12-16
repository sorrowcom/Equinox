// Registry of live proxied frames, so toolbar actions can reach the frame for a tab.
import type { ScramFrame } from "../proxy/engine";

type Entry = { frame: ScramFrame; el: HTMLIFrameElement };
const frames = new Map<string, Entry>();

export const registerFrame = (id: string, e: Entry) => frames.set(id, e);
export const unregisterFrame = (id: string) => frames.delete(id);
export const getFrame = (id: string) => frames.get(id);

export function frameWindow(id: string): Window | null {
	try {
		return frames.get(id)?.el.contentWindow || null;
	} catch {
		return null;
	}
}

export function stopLoading(id: string) {
	try {
		frameWindow(id)?.stop();
	} catch {}
}

/** Mutes or unmutes every media element in the tab, including ones added later. */
const muteObservers = new Map<string, MutationObserver>();
export function setMuted(id: string, muted: boolean) {
	const doc = frames.get(id)?.el.contentDocument;
	if (!doc) return;
	const apply = () => doc.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => (m.muted = muted));
	apply();
	muteObservers.get(id)?.disconnect();
	if (muted) {
		const mo = new MutationObserver(apply);
		mo.observe(doc.documentElement, { childList: true, subtree: true });
		muteObservers.set(id, mo);
	} else muteObservers.delete(id);
}

export function hasAudio(id: string) {
	const doc = frames.get(id)?.el.contentDocument;
	if (!doc) return false;
	return [...doc.querySelectorAll<HTMLMediaElement>("video, audio")].some((m) => !m.paused && !m.muted && m.volume > 0);
}

/** Find in page, via the non-standard window.find (Chromium and Firefox). */
export function findInFrame(id: string, text: string, backwards = false): boolean | null {
	const w = frameWindow(id) as (Window & { find?: (...a: unknown[]) => boolean }) | null;
	if (!w || typeof w.find !== "function") return null;
	try {
		return w.find(text, false, backwards, true, false, false, false);
	} catch {
		return null;
	}
}
