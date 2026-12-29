import type { PropsWithChildren } from "react";
import { MotionConfig } from "motion/react";
import { motionTransition } from "./tokens";

/** Central React motion policy; user reduced-motion preferences are respected. */
export function MotionProvider({ children }: PropsWithChildren) {
  return (
    <MotionConfig reducedMotion="user" transition={motionTransition.standard}>
      {children}
    </MotionConfig>
  );
}
