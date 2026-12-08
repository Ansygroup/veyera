/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/preview/veyera/",
  plugins: [react()],
  build: {
    // Keep the previous build's hashed bundles next to the new ones: the app
    // shell names its own bundle, and a shell still cached anywhere would
    // otherwise point at a file this deploy deleted.
    emptyOutDir: false,
  },
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
  test: { exclude: ["**/node_modules/**", "**/e2e/**", "**/dist/**"] },
});
