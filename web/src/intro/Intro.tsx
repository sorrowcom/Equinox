// Startup sequence: darkness, a point of light, a ring, an eclipse, the wordmark, then the app.
// The app is already mounted and working underneath; this overlay never delays readiness.
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

export function Intro({ onDone }: { onDone: () => void }) {
	const root = useRef<HTMLDivElement>(null);
	const done = useRef(false);
	const finish = () => {
		if (done.current) return;
		done.current = true;
		onDone();
	};

	useLayoutEffect(() => {
		const el = root.current!;
		const q = gsap.utils.selector(el);
		const sparks = q("[data-spark]");
		const ctx = gsap.context(() => {
			const tl = gsap.timeline({ defaults: { ease: "expo.out" }, onComplete: finish });
			tl.set(q("[data-ring]"), { strokeDasharray: 440, strokeDashoffset: 440 })
				.fromTo(q("[data-point]"), { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "power2.out" })
				.to(q("[data-point]"), { scale: 0.4, duration: 0.25, ease: "power2.in" })
				.to(q("[data-ring]"), { strokeDashoffset: 0, duration: 0.9, ease: "expo.inOut" }, "<0.05")
				.to(q("[data-point]"), { opacity: 0, duration: 0.3 }, "<0.2")
				.fromTo(
					sparks,
					{ x: 0, y: 0, opacity: 0, scale: 1 },
					{
						x: () => gsap.utils.random(-140, 140),
						y: () => gsap.utils.random(-140, 140),
						opacity: () => gsap.utils.random(0.4, 1),
						scale: 0.2,
						duration: 1.2,
						stagger: 0.008,
						ease: "expo.out",
					},
					"<",
				)
				.to(sparks, { opacity: 0, duration: 0.6 }, "<0.6")
				.fromTo(q("[data-moon]"), { x: 60, y: -60, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.85, ease: "expo.inOut" }, "-=1.1")
				.fromTo(q("[data-glow]"), { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 1 }, "<0.35")
				.fromTo(q("[data-horizon]"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: "expo.inOut" }, "<0.1")
				.fromTo(q("[data-l]"), { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, stagger: { each: 0.045, from: "center" } }, "<0.15")
				.to(el, { opacity: 0, scale: 1.04, duration: 0.6, ease: "power2.inOut" }, "+=0.35");
		}, el);
		const skip = (e: Event) => {
			if (e instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
			gsap.to(el, { opacity: 0, duration: 0.25, onComplete: finish });
		};
		addEventListener("keydown", skip, { once: true });
		el.addEventListener("pointerdown", skip, { once: true });
		return () => {
			removeEventListener("keydown", skip);
			ctx.revert();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	return (
		<div ref={root} className="fixed inset-0 z-[200] grid cursor-pointer place-items-center bg-void" role="presentation">
			<div className="relative flex flex-col items-center">
				<svg width="168" height="168" viewBox="0 0 168 168" className="overflow-visible" aria-hidden="true">
					<defs>
						<linearGradient id="intro-ring" x1="14" y1="84" x2="154" y2="84" gradientUnits="userSpaceOnUse">
							<stop offset="0" stopColor="var(--accent-a)" />
							<stop offset="1" stopColor="var(--accent-b)" />
						</linearGradient>
						<filter id="intro-blur" x="-50%" y="-50%" width="200%" height="200%">
							<feGaussianBlur stdDeviation="7" />
						</filter>
						<radialGradient id="intro-point">
							<stop offset="0" stopColor="#fff" />
							<stop offset="0.35" stopColor="var(--accent-b)" stopOpacity="0.8" />
							<stop offset="1" stopColor="var(--accent-b)" stopOpacity="0" />
						</radialGradient>
					</defs>
					<g data-glow style={{ transformOrigin: "84px 84px" }}>
						<circle cx="84" cy="84" r="70" stroke="url(#intro-ring)" strokeWidth="9" fill="none" filter="url(#intro-blur)" opacity="0.55" />
					</g>
					<circle data-ring cx="84" cy="84" r="70" stroke="url(#intro-ring)" strokeWidth="2.5" fill="none" transform="rotate(-90 84 84)" />
					<g data-moon>
						<circle cx="96" cy="72" r="60" fill="var(--color-void)" />
					</g>
					<circle data-point cx="84" cy="84" r="22" fill="url(#intro-point)" style={{ transformOrigin: "84px 84px" }} />
					{Array.from({ length: 36 }, (_, i) => (
						<circle key={i} data-spark cx="84" cy="84" r={i % 3 ? 1.2 : 1.8} fill={i % 2 ? "var(--accent-a)" : "var(--accent-b)"} opacity="0" />
					))}
					<line data-horizon x1="10" y1="122" x2="158" y2="122" stroke="url(#intro-ring)" strokeWidth="1.5" strokeLinecap="round" style={{ transformOrigin: "84px 122px" }} />
				</svg>
				<div className="mt-8 flex overflow-hidden text-[clamp(1.6rem,4vw,2.4rem)] font-[200] tracking-[0.42em] text-corona" aria-label="Equinox">
					{"EQUINOX".split("").map((c, i) => (
						<span key={i} data-l className="inline-block" aria-hidden="true">
							{c}
						</span>
					))}
				</div>
			</div>
			<button onClick={finish} className="absolute bottom-6 right-6 text-[12px] text-mute hover:text-corona">
				Skip intro
			</button>
		</div>
	);
}
