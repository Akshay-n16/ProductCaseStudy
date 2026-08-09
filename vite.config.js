import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5174 },
  build: {
    target: "es2022",
    cssCodeSplit: true,
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        // Keep the vendor runtime in its own long-cache chunk, and split the
        // story corpus away from the app shell so the homepage never pays for
        // 50 brands worth of prose.
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("framer-motion") || id.includes("motion-dom") || id.includes("motion-utils")) {
              return "motion";
            }
            if (id.includes("react-router")) return "router";
            return "vendor";
          }
          if (id.includes("/src/data/stories/")) return "stories";
          if (id.includes("/src/data/brands/")) return "catalog";
          return undefined;
        }
      }
    }
  }
});
