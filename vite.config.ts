import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH ?? "./",
  publicDir: "public",
  build: {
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
