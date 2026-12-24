import type { Transition } from "framer-motion";
import type { BatteryMode } from "./types";

export interface MotionProfile {
  transition: Transition;
  stagger: number;
  durationScale: number;
}

const slow: MotionProfile = {
  transition: { duration: 0.45, ease: [0.32, 0.72, 0, 1] },
  stagger: 0.09,
  durationScale: 1.35,
};

const balanced: MotionProfile = {
  transition: { type: "spring", stiffness: 320, damping: 28 },
  stagger: 0.06,
  durationScale: 1,
};

const snappy: MotionProfile = {
  transition: { type: "spring", stiffness: 500, damping: 35 },
  stagger: 0.035,
  durationScale: 0.7,
};

export function motionFor(mode: BatteryMode): MotionProfile {
  switch (mode) {
    case "low":
      return slow;
    case "deep":
      return snappy;
    default:
      return balanced;
  }
}

export const ambientGlow: Record<BatteryMode, string> = {
  low: "rgba(214, 148, 78, 0.16)",
  steady: "rgba(61, 107, 76, 0.16)",
  deep: "rgba(74, 106, 142, 0.17)",
};
