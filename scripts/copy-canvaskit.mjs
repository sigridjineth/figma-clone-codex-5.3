import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const src = path.join(
  root,
  "node_modules",
  "canvaskit-wasm",
  "bin",
  "full",
  "canvaskit.wasm",
);

const outDir = path.join(root, "public", "canvaskit");
const dst = path.join(outDir, "canvaskit.wasm");

if (!fs.existsSync(src)) {
  console.error(`[copy-canvaskit] missing: ${src}`);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(src, dst);

console.log(`[copy-canvaskit] copied to ${path.relative(root, dst)}`);

