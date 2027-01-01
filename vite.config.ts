import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH ?? "./",
  publicDir: "public",
  build: {
    // The homepage enforces script-src 'self'. Vite's default module-preload
    // polyfill is emitted as an inline script and is blocked by that CSP, which
    // leaves the static startup shell visible instead of mounting React.
    // Supported browsers already implement native modulepreload.
    modulePreload: { polyfill: false },
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        app: `${rootDir}index.html`,
        legacy: `${rootDir}legacy.html`,
        prescriptionRuntime: `${rootDir}prescription-runtime.html`,
        equipment: `${rootDir}equipment.html`,
        attendance: `${rootDir}attendance.html`,
      },
    },
  },
});
