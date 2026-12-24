import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/index.html not found — run vite build first");
  process.exit(1);
}
copyFileSync(join(dist, "index.html"), join(dist, "404.html"));
mkdirSync(join(dist, ".github"), { recursive: true });
console.log("Copied dist/index.html -> dist/404.html");
