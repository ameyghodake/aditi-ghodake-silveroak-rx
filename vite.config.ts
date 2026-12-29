import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves this repository beneath /<repository-name>/.
  base: process.env.VITE_BASE_PATH ?? "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        app: resolve(__dirname, "index.html"),
        legacy: resolve(__dirname, "legacy.html"),
      },
    },
  },
});