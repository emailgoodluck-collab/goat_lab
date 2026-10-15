import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    outDir: "public/assets",
    emptyOutDir: true,
    rollupOptions: {
      input: "src/firestorm/main.jsx",
      output: {
        entryFileNames: "firestorm-motion.js",
        chunkFileNames: "motion-[name]-[hash].js",
        assetFileNames: "motion-[name]-[hash][extname]",
      },
    },
  },
});
