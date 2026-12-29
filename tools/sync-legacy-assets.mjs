import { cpSync, copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const publicDir = resolve(root, "public");
mkdirSync(publicDir, { recursive: true });

for (const directory of ["css", "js"]) {
  cpSync(resolve(root, directory), resolve(publicDir, directory), { recursive: true });
}
for (const file of ["config.js", "sw.js", "icons.svg", "tooth.svg", "icon.svg", "manifest.webmanifest", "icon-192.png", "icon-512.png"]) {
  copyFileSync(resolve(root, file), resolve(publicDir, file));
}

console.log("Synchronized legacy runtime assets into public/ for Vite.");
