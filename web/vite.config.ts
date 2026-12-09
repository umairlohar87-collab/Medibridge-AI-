import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// The web client talks to the real FastAPI backend. In dev/preview, /api is proxied to it,
// so no CORS changes are needed. Override with MEDIBRIDGE_API (e.g. http://192.168.1.5:8000).
const API_TARGET = process.env.MEDIBRIDGE_API ?? "http://127.0.0.1:8000";
const proxy = {
  "/api": {
    target: API_TARGET,
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/api/, ""),
  },
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Keep React in its own vendor chunk so the heavy 3D chunk is only fetched when a scene renders.
        manualChunks(id) {
          const p = id.replace(/\\/g, "/");
          if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(p)) return "react";
          if (/\/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(p)) return "motion";
          if (/\/node_modules\/(three|@react-three|three-stdlib|camera-controls|maath|troika-|@monogrid|meshline|stats-gl|suspend-react|its-fine|zustand|react-reconciler|react-use-measure|use-sync-external-store)/.test(p)) return "three";
          return undefined;
        },
      },
    },
  },
  test: { environment: "jsdom", globals: true },
});
