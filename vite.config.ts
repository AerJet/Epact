import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/Epact/",
  plugins: [react()],
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  build: {
    target: "es2019",
    chunkSizeWarningLimit: 1600,
  },
});
