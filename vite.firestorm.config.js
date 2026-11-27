import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  esbuild: {
    jsx: "automatic",
  },
  build: {
    outDir: "public/assets",
    emptyOutDir: false,
    rollupOptions: {
      input: {
        "firestorm-motion": "src/firestorm/main.jsx",
        "stripe-wallet": "src/stripe-wallet-entry.jsx",
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "motion-[name]-[hash].js",
        assetFileNames: "motion-[name]-[hash][extname]",
      },
    },
  },
});
