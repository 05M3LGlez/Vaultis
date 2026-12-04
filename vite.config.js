import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: { output: { manualChunks: { argon: ["hash-wasm"] } } }
  },
  server: { host: "127.0.0.1", strictPort: true }
});