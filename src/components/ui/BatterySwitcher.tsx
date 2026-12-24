import { motion } from "framer-motion";
import { BatteryCharging } from "lucide-react";
import type { BatteryMode } from "../../lib/types";
import { useTheme } from "../../theme";

export const batteryMeta: Record<BatteryMode, { label: string; sub: string }> = {
  low: { label: "Low Battery", sub: "Small, gentle wins" },
  steady: { label: "Steady Flow", sub: "A comfortable pace" },
  deep: { label: "Deep Focus", sub: "Room for meaningful work" },
};

export function BatterySwitcher({ compact = false }: { compact?: boolean }): JSX.Element {
  const { battery, setBattery } = useTheme();
  const modes: BatteryMode[] = ["low", "steady", "deep"];

  return (
    <div className={compact ? "space-y-1" : "space-y-3"}>
      {modes.map((mode) => {
        const active = battery === mode;
        return (
          <button
            key={mode}
            onClick={() => setBattery(mode)}
            className={`relative w-full text-left rounded-squircle px-4 py-3 transition-colors ${
              active ? "" : "hover:bg-[color:var(--ambient)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={compact ? "battery-pill-compact" : "battery-pill"}
                className="absolute inset-0 rounded-squircle bg-[color:var(--ambient)]"
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
              />
            )}
            <span className="relative flex items-center gap-3">
              <BatteryCharging
                size={16}
                className={active ? "text-[color:var(--sage)]" : "text-[color:var(--stone)]"}
              />
              <span>
                <span className="block text-sm font-medium">{batteryMeta[mode].label}</span>
                <span className="block text-xs text-[color:var(--stone)]">
                  {batteryMeta[mode].sub}
                </span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
