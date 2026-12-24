/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Instrument Serif"', "Newsreader", "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        paper: "#FAF8F3",
        linen: "#FFFFFF",
        ink: "#1C1B18",
        stone: "#6E6A61",
        sage: {
          DEFAULT: "#3D6B4C",
          glow: "#6BA37C",
          mist: "#E7EFE7",
        },
        velvet: "#121210",
        slate: "#1A1917",
        ivory: "#F3EFE6",
      },
      borderRadius: {
        squircle: "1.25rem",
        xl2: "1.5rem",
      },
      backdropBlur: {
        xl: "24px",
      },
      boxShadow: {
        hairline: "0 0 0 1px rgba(28,27,24,0.07)",
        "hairline-dark": "0 0 0 1px rgba(243,239,230,0.08)",
        lift: "0 18px 50px -18px rgba(28,27,24,0.22)",
        "lift-dark": "0 18px 50px -18px rgba(0,0,0,0.65)",
        dock: "0 24px 60px -20px rgba(28,27,24,0.35)",
        "dock-dark": "0 24px 60px -20px rgba(0,0,0,0.7)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(24px)", filter: "blur(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)", filter: "blur(0)" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.55" },
          "50%": { opacity: "0.9" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.7s cubic-bezier(0.22,1,0.36,1) both",
        "glow-pulse": "glow-pulse 7s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
