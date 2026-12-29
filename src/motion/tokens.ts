import type { Transition } from "motion/react";

export const motionDuration = { fast: 0.16, standard: 0.24, section: 0.56, editorial: 0.76 } as const;
type CubicBezier = [number, number, number, number];
export const motionEase: Record<"standard" | "enter" | "linear", CubicBezier> = {
  standard: [0.22, 1, 0.36, 1],
  enter: [0.16, 1, 0.3, 1],
  linear: [0, 0, 1, 1],
};

export const motionTransition = {
  fast: { duration: motionDuration.fast, ease: motionEase.standard },
  standard: { duration: motionDuration.standard, ease: motionEase.standard },
  section: { duration: motionDuration.section, ease: motionEase.enter },
  editorial: { duration: motionDuration.editorial, ease: motionEase.enter },
} satisfies Record<"fast" | "standard" | "section" | "editorial", Transition>;
