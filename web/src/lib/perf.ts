// Device capability detection, used to recommend a graphics preset.
import type { GraphicsPreset } from "../state/store";

let gl: boolean | null = null;
export function webglSupported() {
	if (gl !== null) return gl;
	try {
		const c = document.createElement("canvas");
		gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
	} catch {
		gl = false;
	}
	return gl;
}

export function deviceProfile() {
	const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
	const cores = nav.hardwareConcurrency || 4;
	const memory = nav.deviceMemory || 4;
	const touch = matchMedia("(pointer: coarse)").matches;
	const saveData = !!nav.connection?.saveData;
	const small = Math.min(screen.width, screen.height) < 700;
	let recommended: Exclude<GraphicsPreset, "custom"> = "balanced";
	if (!webglSupported() || saveData || cores <= 2 || memory <= 2) recommended = "performance";
	else if (touch || small || cores <= 4 || memory <= 4) recommended = "balanced";
	else if (cores >= 8 && memory >= 8) recommended = "quality";
	return { cores, memory, touch, saveData, webgl: webglSupported(), recommended };
}

export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
