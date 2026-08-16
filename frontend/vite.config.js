import { defineConfig } from "vite";

// SheildHer frontend serves the original web/ app directly.
// No React build — the web/ folder contains the complete HTML+JS+CSS PWA
// with all original functions: 112 call, audio recording, OTP, fusion engine, etc.
export default defineConfig({
  root: "../web",
  publicDir: ".",
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: "../frontend/dist",
    emptyOutDir: true,
  },
});
