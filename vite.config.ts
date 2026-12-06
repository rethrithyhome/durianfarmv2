import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "ប្រព័ន្ធគ្រប់គ្រងចំការទុរេន",
        short_name: "ចំការទុរេន",
        description: "ប្រព័ន្ធគ្រប់គ្រងចំការទុរេន ពីការដាំ រហូតដល់លក់ទិន្នផល",
        theme_color: "#1F3A2E",
        background_color: "#F7F3E7",
        id: "/",
        lang: "km",
        dir: "ltr",
        display: "standalone",
        display_override: ["standalone", "minimal-ui"],
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        categories: ["business", "productivity"],
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        // Long-press the app icon for these quick links (Android).
        shortcuts: [
          { name: "ចំណាយ", short_name: "ចំណាយ", url: "/expenses", icons: [{ src: "icon-192.png", sizes: "192x192" }] },
          { name: "ដើមទុរេន", short_name: "ដើមទុរេន", url: "/trees", icons: [{ src: "icon-192.png", sizes: "192x192" }] },
          { name: "ការលក់", short_name: "លក់", url: "/sales", icons: [{ src: "icon-192.png", sizes: "192x192" }] },
        ],
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico}"],
      },
    }),
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("node_modules")) {
            if (id.includes("react-router") || id.includes("/react/") || id.includes("/react-dom/")) return "vendor-react";
            if (id.includes("@tanstack")) return "vendor-query";
            if (id.includes("@supabase")) return "vendor-supabase";
            // recharts / leaflet are left to the bundler so they stay in
            // the lazily loaded chunks of the screens that use them.
            if (id.includes("lucide-react")) return "vendor-icons";
          }
        },
      },
    },
  },
});
