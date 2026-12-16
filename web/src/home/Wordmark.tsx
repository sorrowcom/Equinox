// EQUINOX wordmark: each letter rises out of a mask in a staggered GSAP timeline, then a slow
// light sweep (CSS) passes across it.
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

export function Wordmark({ play = true, className = "" }: { play?: boolean; className?: string }) {
	const ref = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		const letters = el.querySelectorAll<HTMLSpanElement>("[data-l]");
		const reduce = document.documentElement.dataset.reducedMotion === "true";
		if (!play || reduce) {
			gsap.set(letters, { yPercent: 0, opacity: 1, filter: "blur(0px)" });
			return;
		}
		const ctx = gsap.context(() => {
			gsap.fromTo(
				letters,
				{ yPercent: 110, opacity: 0, filter: "blur(6px)" },
				{ yPercent: 0, opacity: 1, filter: "blur(0px)", duration: 1.1, ease: "expo.out", stagger: { each: 0.06, from: "center" }, delay: 0.05 },
			);
			gsap.fromTo(el.querySelector("[data-rule]"), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: "expo.inOut", delay: 0.25 });
		}, el);
		return () => ctx.revert();
	}, [play]);
	return (
		<h1 ref={ref} className={`relative select-none text-center ${className}`} aria-label="Equinox">
			<span className="flex justify-center overflow-hidden pb-[0.06em]" aria-hidden="true">
				{"EQUINOX".split("").map((c, i) => (
					<span key={i} data-l className="wordmark-shimmer inline-block font-[200] leading-[0.95]" style={{ letterSpacing: "0.16em", marginRight: i === 6 ? "-0.16em" : 0 }}>
						{c}
					</span>
				))}
			</span>
			<span data-rule className="equinox-line mx-auto mt-[0.18em] block h-px w-[62%] origin-center opacity-70" aria-hidden="true" />
		</h1>
	);
}
