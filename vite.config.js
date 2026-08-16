import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// PWA build config: generates the service worker + injects the Web App Manifest.
// See public/manifest.json for install metadata (name, icons, theme colors).
export default defineConfig({
  server: {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      "Pragma": "no-cache",
      "Expires": "0"
    },
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        secure: false
      },
      "/ws": {
        target: "ws://127.0.0.1:8000",
        ws: true,
        changeOrigin: true,
        secure: false
      }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: false, // we ship a hand-written public/manifest.json instead
      workbox: {
        // Precache the app shell; runtime-cache map tiles & risk API responses.
        globPatterns: ["**/*.{js,css,html,ico,png,svg,json}"]
      }
    })
  ]
});
