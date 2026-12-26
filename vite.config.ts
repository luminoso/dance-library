import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // Every setting comes from the server at run time, so one build fits every installation.
  envDir: false,
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: "./src/pages",
      generatedRouteTree: "./src/routeTree.gen.ts",
    }),
    react(),
    tailwindcss(),
  ],
  resolve: { alias: { "@shared": dir("./shared"), "@": dir("./src") } },
  // Inlined images and fonts would need data: in the content security policy.
  build: { assetsInlineLimit: 0 },
  server: {
    port: 3000,
    proxy: { "/api": `http://localhost:${process.env.PORT || 3001}` },
  },
});
