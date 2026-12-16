// Cursor effects on one pointer-events:none canvas. Off on touch screens, with reduced motion,
// while the window is hidden, and while the pointer is over a proxied page (it stops reporting).
// Glow comes from a pre-rendered sprite (drawImage), never per-particle shadowBlur, so even dense
// modes cost well under a millisecond a frame. The loop sleeps once everything has faded.
import { useEffect, useRef } from "react";
import { useStore, type Settings } from "../state/store";

type Trail = Settings["trail"];
type P = { x: number; y: number; vx: number; vy: number; life: number; size: number; tw: number };

function sprite(color: string, px: number) {
	const c = document.createElement("canvas");
	c.width = c.height = px;
	const g = c.getContext("2d")!;
	const grad = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
	grad.addColorStop(0, "#ffffff");
	grad.addColorStop(0.18, color);
	grad.addColorStop(0.45, color + "55");
	grad.addColorStop(1, color + "00");
	g.fillStyle = grad;
	g.fillRect(0, 0, px, px);
	return c;
}

export function CursorTrail() {
	const trail = useStore((s) => s.settings.trail);
	const ref = useRef<HTMLCanvasElement>(null);
	const finePointer = typeof matchMedia !== "undefined" && matchMedia("(pointer: fine)").matches;
	const reduce = document.documentElement.dataset.reducedMotion === "true";
	const enabled = trail.mode !== "off" && finePointer && !reduce;

	useEffect(() => {
		if (!enabled) return;
		const t: Trail = trail;
		const c = ref.current!;
		const ctx = c.getContext("2d")!;
		const dpr = Math.min(devicePixelRatio || 1, 2);
		const resize = () => {
			c.width = innerWidth * dpr;
			c.height = innerHeight * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};
		resize();
		addEventListener("resize", resize);
		const hex = /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : "#ffffff";
		const spr = sprite(hex, 64);

		const scale = 0.5 + t.size * 1.2; // size 0..1 → 0.5x..1.7x
		const alpha = t.opacity;
		const follow = 0.12 + t.speed * 0.55;
		const decay = 0.012 + t.fade * 0.05;
		const maxHist = Math.round(6 + t.length * 44);
		const target = { x: -200, y: -200 };
		const head = { x: -200, y: -200 };
		const hist: { x: number; y: number }[] = [];
		const pts: P[] = [];
		let hover = 0; // eases toward 1 over links and buttons (minimal mode)
		let overInteractive = false;
		let raf = 0;
		let still = 0;
		let time = 0;

		const glowAt = (x: number, y: number, r: number, a: number) => {
			ctx.globalAlpha = Math.min(1, a);
			ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
		};
		const spawn = (n: number, spread: number, drift: number) => {
			for (let i = 0; i < n; i++)
				pts.push({ x: head.x + (Math.random() - 0.5) * spread, y: head.y + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * drift, vy: (Math.random() - 0.5) * drift, life: 1, size: 0.5 + Math.random(), tw: Math.random() * 6.28 });
			if (pts.length > 500) pts.splice(0, pts.length - 500);
		};

		const tick = () => {
			raf = 0;
			time += 1 / 60;
			ctx.clearRect(0, 0, innerWidth, innerHeight);
			const px = head.x;
			const py = head.y;
			head.x += (target.x - head.x) * follow;
			head.y += (target.y - head.y) * follow;
			const v = Math.hypot(head.x - px, head.y - py);
			still = v < 0.15 ? still + 1 : 0;
			hist.push({ x: head.x, y: head.y });
			if (hist.length > maxHist || (still > 2 && hist.length)) hist.splice(0, Math.max(1, hist.length - maxHist));
			ctx.globalCompositeOperation = "lighter";

			switch (t.mode) {
				case "particles": {
					spawn(Math.min(5, v * 0.15 * (0.25 + t.density * 1.5)), 2, 0.7);
					for (const p of pts) {
						p.x += p.vx;
						p.y += p.vy += 0.012;
						p.life -= decay;
						glowAt(p.x, p.y, (3 + p.size * 4) * scale * p.life, p.life * alpha * (0.5 + t.glow * 0.6));
					}
					break;
				}
				case "stardust": {
					// Sparkles that hang where the cursor passed and twinkle out.
					if (Math.random() < Math.min(1, v * 0.08 * (0.2 + t.density * 1.6))) spawn(1 + (Math.random() < 0.3 ? 1 : 0), 16, 0.12);
					for (const p of pts) {
						p.x += p.vx;
						p.y += p.vy;
						p.life -= decay * 0.6;
						const tw = 0.55 + 0.45 * Math.sin(time * 9 + p.tw);
						const r = (2 + p.size * 3) * scale;
						glowAt(p.x, p.y, r * 2.2, p.life * tw * alpha * t.glow * 0.6);
						ctx.globalAlpha = p.life * tw * alpha;
						ctx.fillStyle = "#ffffff";
						if (p.size > 1.1) {
							// A four-point star for the brighter ones.
							ctx.fillRect(p.x - r, p.y - 0.4, r * 2, 0.8);
							ctx.fillRect(p.x - 0.4, p.y - r, 0.8, r * 2);
						} else ctx.fillRect(p.x - 0.7, p.y - 0.7, 1.4, 1.4);
					}
					break;
				}
				case "comet": {
					for (let i = 1; i < hist.length; i++) {
						const k = i / hist.length;
						ctx.globalAlpha = k * k * alpha;
						ctx.strokeStyle = hex;
						ctx.lineWidth = k * 5 * scale;
						ctx.lineCap = "round";
						ctx.beginPath();
						ctx.moveTo(hist[i - 1].x, hist[i - 1].y);
						ctx.lineTo(hist[i].x, hist[i].y);
						ctx.stroke();
					}
					if (hist.length > 1) glowAt(head.x, head.y, (10 + t.glow * 18) * scale, alpha);
					if (v > 2) spawn(Math.random() < t.density ? 1 : 0, 3, 0.5);
					for (const p of pts) {
						p.x += p.vx;
						p.y += p.vy;
						p.life -= decay * 1.4;
						glowAt(p.x, p.y, 4 * scale * p.life, p.life * alpha * 0.6);
					}
					break;
				}
				case "ribbon": {
					// A strip along the path whose width breathes, filled between offset edges.
					if (hist.length > 3) {
						const L: [number, number][] = [];
						const R: [number, number][] = [];
						for (let i = 1; i < hist.length; i++) {
							const a = hist[i - 1];
							const b = hist[i];
							const dx = b.x - a.x;
							const dy = b.y - a.y;
							const len = Math.hypot(dx, dy) || 1;
							const k = i / hist.length;
							const w = (1 + Math.sin(i * 0.45 - time * 6) * 0.5) * k * 7 * scale;
							L.push([b.x - (dy / len) * w, b.y + (dx / len) * w]);
							R.push([b.x + (dy / len) * w, b.y - (dx / len) * w]);
						}
						const grad = ctx.createLinearGradient(hist[0].x, hist[0].y, head.x, head.y);
						grad.addColorStop(0, hex + "00");
						grad.addColorStop(1, hex);
						ctx.globalAlpha = alpha * 0.75;
						ctx.fillStyle = grad;
						ctx.beginPath();
						ctx.moveTo(L[0][0], L[0][1]);
						for (const p of L) ctx.lineTo(p[0], p[1]);
						for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
						ctx.closePath();
						ctx.fill();
						glowAt(head.x, head.y, 8 * scale * (0.5 + t.glow), alpha * 0.6);
					}
					break;
				}
				case "glow": {
					glowAt(head.x, head.y, (40 + t.length * 60) * scale, alpha * (0.15 + t.glow * 0.35));
					glowAt(head.x, head.y, 9 * scale, alpha * 0.5);
					break;
				}
				case "orbit": {
					const n = 2 + Math.round(t.density * 3);
					const r = (12 + Math.min(18, v * 1.5)) * scale;
					for (let i = 0; i < n; i++) {
						const a = time * (1.6 + t.speed * 2) + (i / n) * Math.PI * 2;
						const ox = head.x + Math.cos(a) * r;
						const oy = head.y + Math.sin(a) * r * 0.45;
						glowAt(ox, oy, 5 * scale * (0.6 + t.glow), alpha * (0.5 + 0.5 * Math.sin(a)));
					}
					break;
				}
				case "minimal": {
					hover += ((overInteractive ? 1 : 0) - hover) * 0.2;
					ctx.globalCompositeOperation = "source-over";
					ctx.globalAlpha = alpha * (0.55 + hover * 0.25);
					ctx.strokeStyle = hex;
					ctx.lineWidth = 1;
					ctx.beginPath();
					ctx.arc(head.x, head.y, (9 + hover * 9) * scale, 0, Math.PI * 2);
					ctx.stroke();
					break;
				}
			}
			for (let i = pts.length - 1; i >= 0; i--) if (pts[i].life <= 0) pts.splice(i, 1);
			ctx.globalAlpha = 1;
			// Continuous modes run while the pointer is near; the rest sleep once faded.
			const live = t.mode === "orbit" || t.mode === "glow" || t.mode === "minimal" ? still < 180 : pts.length > 0 || hist.length > 1 || still < 20;
			if (live && !document.hidden) raf = requestAnimationFrame(tick);
			else ctx.clearRect(0, 0, innerWidth, innerHeight);
		};
		const wake = () => {
			still = 0;
			if (!raf) raf = requestAnimationFrame(tick);
		};
		const move = (e: PointerEvent) => {
			if (e.pointerType !== "mouse") return;
			if (head.x < -100) {
				head.x = e.clientX;
				head.y = e.clientY;
			}
			target.x = e.clientX;
			target.y = e.clientY;
			overInteractive = !!(e.target as Element | null)?.closest?.("a, button, [role=tab], input, [role=button]");
			wake();
		};
		addEventListener("pointermove", move, { passive: true });
		const leave = () => {
			target.x = head.x;
			target.y = head.y;
			hist.length = 0;
			if (t.mode === "orbit" || t.mode === "glow" || t.mode === "minimal") {
				// Hide the follower when the pointer goes into a page or off the window.
				head.x = target.x = -200;
				head.y = target.y = -200;
			}
		};
		document.addEventListener("pointerleave", leave);
		return () => {
			cancelAnimationFrame(raf);
			removeEventListener("pointermove", move);
			removeEventListener("resize", resize);
			document.removeEventListener("pointerleave", leave);
		};
	}, [enabled, trail]);

	if (!enabled) return null;
	return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[150] h-full w-full" aria-hidden="true" />;
}
