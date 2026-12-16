// The Equinox mark: a dark disc eclipsing a ring of light. The ring is split into a cool (night)
// half and a warm (day) half — the equinox, when both are equal.
import { useId } from "react";

export function Logo({ size = 24, className = "", glow = false }: { size?: number; className?: string; glow?: boolean }) {
	const id = useId().replace(/:/g, "");
	// At icon sizes a hairline ring reads as a spinner; thicken it into a crescent.
	const ring = size < 22 ? 5 : 2.25;
	return (
		<svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
			<defs>
				<linearGradient id={`r${id}`} x1="4" y1="32" x2="60" y2="32" gradientUnits="userSpaceOnUse">
					<stop offset="0" stopColor="var(--accent-a)" />
					<stop offset="1" stopColor="var(--accent-b)" />
				</linearGradient>
				{glow && (
					<filter id={`g${id}`} x="-40%" y="-40%" width="180%" height="180%">
						<feGaussianBlur stdDeviation="2.4" />
					</filter>
				)}
			</defs>
			{glow && <circle cx="32" cy="32" r="22" stroke={`url(#r${id})`} strokeWidth="4" filter={`url(#g${id})`} opacity="0.7" />}
			<circle cx="32" cy="32" r="22" stroke={`url(#r${id})`} strokeWidth={ring} />
			{/* The occluding body, offset toward the upper right: the moment of eclipse. */}
			<circle cx="36.5" cy="28" r="19" fill="var(--color-void)" />
			<circle cx="36.5" cy="28" r="19" stroke="var(--color-line)" strokeWidth="0.75" />
			{/* The equinox line: the horizon where day equals night. */}
			<path d="M6 44.5h52" stroke={`url(#r${id})`} strokeWidth="1.25" strokeLinecap="round" opacity="0.9" />
		</svg>
	);
}
