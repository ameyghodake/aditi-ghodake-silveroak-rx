import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

function preserveServiceWorker(): Plugin {
  return {
    name: "preserve-clinic-service-worker",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: readFileSync(new URL("./sw.js", import.meta.url)),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), preserveServiceWorker()],
  base: process.env.VITE_BASE_PATH ?? "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        app: `${rootDir}index.html`,
        legacy: `${rootDir}legacy.html`,
      },
    },
  },
});
