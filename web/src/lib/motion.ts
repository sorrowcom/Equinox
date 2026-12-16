// Shared motion vocabulary. Every animation in Equinox picks from these, so timing stays consistent.
import type { Transition, Variants } from "motion/react";

export const ease = {
	out: [0.16, 1, 0.3, 1] as const, // expo out: entrances, things the user asked for
	inOut: [0.76, 0, 0.24, 1] as const, // quart: page transitions
	in: [0.7, 0, 0.84, 0] as const, // exits
};

export const spring = {
	snappy: { type: "spring", stiffness: 520, damping: 38, mass: 0.7 } as Transition,
	soft: { type: "spring", stiffness: 260, damping: 30 } as Transition,
	layout: { type: "spring", stiffness: 420, damping: 40, mass: 0.8 } as Transition,
	press: { type: "spring", stiffness: 700, damping: 30 } as Transition,
};

export const dur = { fast: 0.14, base: 0.22, slow: 0.42 };

export const fadeScale: Variants = {
	hidden: { opacity: 0, scale: 0.97, y: 4 },
	show: { opacity: 1, scale: 1, y: 0, transition: { duration: dur.base, ease: ease.out } },
	exit: { opacity: 0, scale: 0.98, y: 2, transition: { duration: dur.fast, ease: ease.in } },
};

export const menuVariants: Variants = {
	hidden: { opacity: 0, scale: 0.96, y: -4 },
	show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.16, ease: ease.out, staggerChildren: 0.012 } },
	exit: { opacity: 0, scale: 0.97, transition: { duration: 0.1, ease: ease.in } },
};

export const stagger = (step = 0.03, delay = 0): Variants => ({
	hidden: {},
	show: { transition: { staggerChildren: step, delayChildren: delay } },
});

export const rise: Variants = {
	hidden: { opacity: 0, y: 10 },
	show: { opacity: 1, y: 0, transition: { duration: dur.slow, ease: ease.out } },
};

export const pressable = { whileTap: { scale: 0.94 }, transition: spring.press };
