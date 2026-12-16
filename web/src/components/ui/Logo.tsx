// The Equinox mark: a polished ring (the eclipse) cut by a diagonal blade of light (the equinox
// line, where day and night are equal). Geometry is exported so the intro can draw the same paths.
import { useId } from "react";

export const MARK = {
	ring: { cx: 32, cy: 32, r: 21 },
	/** The blade: a long thin lens from lower left to upper right, crossing the ring. */
	blade: "M5.5 47.5 C 22 37.5, 38 27, 58.5 14.5 C 40 29.5, 24 40.5, 5.5 47.5 Z",
	/** The dark cut either side of the blade, which is what makes it read at small sizes. */
	cut: "M4 49.5 C 22 38, 39 26.5, 60 12.5",
};

export function Logo({ size = 24, className = "", glow = false }: { size?: number; className?: string; glow?: boolean }) {
	const id = useId().replace(/:/g, "");
	// Small sizes need a heavier ring and cut or the mark turns into a grey dot.
	const small = size < 22;
	const ringW = small ? 7.5 : 6;
	return (
		<svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
			<defs>
				<linearGradient id={`m${id}`} x1="12" y1="10" x2="52" y2="56" gradientUnits="userSpaceOnUse">
					<stop offset="0" stopColor="#ffffff" />
					<stop offset="0.38" stopColor="color-mix(in oklab, var(--color-corona) 80%, var(--accent-a))" />
					<stop offset="0.62" stopColor="color-mix(in oklab, var(--color-silver) 70%, var(--color-void))" />
					<stop offset="1" stopColor="color-mix(in oklab, var(--color-corona) 85%, var(--accent-b))" />
				</linearGradient>
				<linearGradient id={`b${id}`} x1="6" y1="48" x2="58" y2="14" gradientUnits="userSpaceOnUse">
					<stop offset="0" stopColor="var(--color-silver)" stopOpacity="0.4" />
					<stop offset="0.5" stopColor="#ffffff" />
					<stop offset="1" stopColor="var(--color-silver)" stopOpacity="0.5" />
				</linearGradient>
				{glow && (
					<filter id={`g${id}`} x="-50%" y="-50%" width="200%" height="200%">
						<feGaussianBlur stdDeviation="3" />
					</filter>
				)}
			</defs>
			{glow && <circle {...MARK.ring} stroke="var(--accent-b)" strokeOpacity="0.45" strokeWidth={ringW + 4} filter={`url(#g${id})`} />}
			<circle {...MARK.ring} stroke={`url(#m${id})`} strokeWidth={ringW} />
			{/* Inner bevel: a thin dark line on the ring's inside edge gives it depth. */}
			{!small && <circle cx={32} cy={32} r={MARK.ring.r - ringW / 2 + 0.4} stroke="var(--color-void)" strokeOpacity="0.55" strokeWidth="0.8" />}
			<path d={MARK.cut} stroke="var(--color-void)" strokeWidth={small ? 6 : 5} strokeLinecap="round" />
			<path d={MARK.blade} fill={`url(#b${id})`} />
		</svg>
	);
}
