import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function excludeLegacyModelsPlugin(): Plugin {
  return {
    name: "exclude-legacy-models",
    apply: "build",
    closeBundle() {
      const legacyMonolith = path.resolve(__dirname, "dist", "models", "human-anatomy-phase2.glb");
      if (fs.existsSync(legacyMonolith)) {
        fs.unlinkSync(legacyMonolith);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), excludeLegacyModelsPlugin()],
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three", "@react-three/fiber", "@react-three/drei"],
          router: ["react-router-dom", "@tanstack/react-query"],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
  },
});
