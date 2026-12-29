import type { Variants } from "motion/react";
import { motionDuration, motionEase } from "./tokens";

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: motionDuration.standard, ease: motionEase.standard } },
};

export const revealUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: motionDuration.section, ease: motionEase.enter } },
};

export const staggerChildren: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.04 } },
};

/** Use only for non-essential editorial content, never clinical data or actions. */
export const editorialReveal: Variants = {
  hidden: { opacity: 0, y: 24, clipPath: "inset(0 0 12% 0)" },
  visible: { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)", transition: { duration: motionDuration.editorial, ease: motionEase.enter } },
};
