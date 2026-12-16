// Optional cursor trail on a pointer-events:none canvas. Disabled on touch devices, with reduced
// motion, while the window is hidden, and while the pointer is over a proxied page.
import { useEffect, useRef } from "react";
import { useStore } from "../state/store";

type P = { x: number; y: number; vx: number; vy: number; life: number; size: number };

export function CursorTrail() {
	const trail = useStore((s) => s.settings.trail);
	const ref = useRef<HTMLCanvasElement>(null);
	const finePointer = typeof matchMedia !== "undefined" && matchMedia("(pointer: fine)").matches;
	const reduce = document.documentElement.dataset.reducedMotion === "true";
	const enabled = trail.mode !== "off" && finePointer && !reduce;

	useEffect(() => {
		if (!enabled) return;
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

		const target = { x: -100, y: -100 };
		const head = { x: -100, y: -100 };
		const pts: P[] = [];
		const line: { x: number; y: number }[] = [];
		const maxLine = Math.round(8 + trail.length * 40);
		const follow = 0.15 + trail.speed * 0.5;
		let raf = 0;
		let idle = 0;
		const move = (e: PointerEvent) => {
			if (e.pointerType !== "mouse") return;
			target.x = e.clientX;
			target.y = e.clientY;
			idle = 0;
			if (!raf) raf = requestAnimationFrame(tick);
		};
		const tick = () => {
			raf = 0;
			ctx.clearRect(0, 0, innerWidth, innerHeight);
			const px = head.x;
			const py = head.y;
			head.x += (target.x - head.x) * follow;
			head.y += (target.y - head.y) * follow;
			const speed = Math.hypot(head.x - px, head.y - py);
			ctx.globalCompositeOperation = "lighter";
			if (trail.mode === "particles") {
				const spawn = Math.min(4, speed * 0.12 * (0.3 + trail.density));
				for (let i = 0; i < spawn; i++) pts.push({ x: head.x, y: head.y, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6 + 0.15, life: 1, size: 0.6 + Math.random() * 1.6 });
				const decay = 0.035 - trail.length * 0.025;
				for (let i = pts.length - 1; i >= 0; i--) {
					const p = pts[i];
					p.x += p.vx;
					p.y += p.vy;
					p.life -= decay;
					if (p.life <= 0) {
						pts.splice(i, 1);
						continue;
					}
					ctx.globalAlpha = p.life * 0.9;
					ctx.fillStyle = trail.color;
					ctx.shadowColor = trail.color;
					ctx.shadowBlur = 10 * trail.glow;
					ctx.beginPath();
					ctx.arc(p.x, p.y, p.size * p.life + 0.2, 0, Math.PI * 2);
					ctx.fill();
				}
				if (pts.length > 400) pts.splice(0, pts.length - 400);
			} else {
				line.push({ x: head.x, y: head.y });
				if (line.length > maxLine) line.shift();
				if (speed < 0.1 && line.length) line.shift();
				ctx.lineCap = "round";
				ctx.lineJoin = "round";
				for (let i = 1; i < line.length; i++) {
					const t = i / line.length;
					ctx.globalAlpha = t * (trail.mode === "glow" ? 0.55 : 0.8);
					ctx.strokeStyle = trail.color;
					ctx.shadowColor = trail.color;
					ctx.shadowBlur = trail.mode === "glow" ? 18 * trail.glow : 4 * trail.glow;
					ctx.lineWidth = trail.mode === "glow" ? 2 + t * 8 : 0.5 + t * 1.5;
					ctx.beginPath();
					ctx.moveTo(line[i - 1].x, line[i - 1].y);
					ctx.lineTo(line[i].x, line[i].y);
					ctx.stroke();
				}
			}
			ctx.globalAlpha = 1;
			ctx.shadowBlur = 0;
			// Keep animating until everything has faded, then sleep until the next move.
			idle++;
			if ((pts.length || line.length || idle < 30) && !document.hidden) raf = requestAnimationFrame(tick);
		};
		addEventListener("pointermove", move, { passive: true });
		// Pointer over a proxied iframe stops reporting moves; fade out.
		const leave = () => {
			target.x = head.x;
			target.y = head.y;
		};
		document.addEventListener("pointerleave", leave);
		return () => {
			cancelAnimationFrame(raf);
			removeEventListener("pointermove", move);
			removeEventListener("resize", resize);
			document.removeEventListener("pointerleave", leave);
		};
	}, [enabled, trail.mode, trail.color, trail.density, trail.length, trail.speed, trail.glow]);

	if (!enabled) return null;
	return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[150] h-full w-full" aria-hidden="true" />;
}
