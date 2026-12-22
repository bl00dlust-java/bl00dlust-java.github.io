import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  root: "kg",
  base: "/beta/",
  plugins: [react()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          pdf: ["pdf-lib"],
          framework: ["react", "react-dom", "zod"],
        },
      },
    },
  },
});
