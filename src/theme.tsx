import { createContext, useContext, useEffect, useState } from "react";
import type { BatteryMode } from "./lib/types";

type ThemeName = "alabaster" | "obsidian";

interface ThemeContextValue {
  theme: ThemeName;
  toggleTheme: () => void;
  battery: BatteryMode;
  setBattery: (b: BatteryMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "alabaster",
  toggleTheme: () => undefined,
  battery: "steady",
  setBattery: () => undefined,
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: React.ReactNode }): JSX.Element {
  const [theme, setTheme] = useState<ThemeName>(() => {
    const saved = localStorage.getItem("epact-theme");
    if (saved === "alabaster" || saved === "obsidian") return saved;
    return "alabaster";
  });
  const [battery, setBatteryState] = useState<BatteryMode>(() => {
    const saved = localStorage.getItem("epact-battery");
    if (saved === "low" || saved === "steady" || saved === "deep") return saved;
    return "steady";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "obsidian");
    localStorage.setItem("epact-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "obsidian" ? "#121210" : "#FAF8F3");
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("epact-battery", battery);
  }, [battery]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme: () => setTheme((t) => (t === "alabaster" ? "obsidian" : "alabaster")),
        battery,
        setBattery: setBatteryState,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
