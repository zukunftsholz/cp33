import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import pkg from "./package.json" with { type: "json" };

const processEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const IS_TOY = processEnv?.BUILD_TARGET === "toy";
const APP_VERSION = pkg.version;
const BUILD_ID = `${APP_VERSION}-${processEnv?.GITHUB_SHA?.slice(0, 7) ?? Date.now().toString(36)}`;
const BUILT_AT = new Date().toISOString();

function injectToySdkPlugin(): Plugin {
  return {
    name: "cp33-inject-toy-sdk",
    transformIndexHtml() {
      return [
        {
          tag: "script",
          attrs: { src: "//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js" },
          injectTo: "head-prepend"
        }
      ];
    }
  };
}

function stubPwaRegisterPlugin(): Plugin {
  const virtualId = "virtual:pwa-register";
  const resolvedId = "\0" + virtualId;
  return {
    name: "cp33-stub-pwa-register",
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return undefined;
    },
    load(id) {
      if (id === resolvedId) return "export function registerSW() { return () => Promise.resolve(); }";
      return undefined;
    }
  };
}

function emitVersionManifestPlugin(): Plugin {
  const payload = JSON.stringify({ version: APP_VERSION, buildId: BUILD_ID, builtAt: BUILT_AT });
  return {
    name: "cp33-emit-version-manifest",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "data/version.json", source: payload });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqUrl = (req as { url?: string }).url;
        if (reqUrl && reqUrl.split("?")[0].endsWith("/data/version.json")) {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(payload);
          return;
        }
        next();
      });
    }
  };
}

export default defineConfig({
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    __IS_TOY__: JSON.stringify(IS_TOY)
  },
  plugins: [
    react(),
    tailwindcss(),
    emitVersionManifestPlugin(),
    ...(IS_TOY
      ? [injectToySdkPlugin(), stubPwaRegisterPlugin()]
      : [
          VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.svg", "icon-192.png", "icon-512.png", "icon-maskable.png", "apple-touch-icon.png"],
      manifest: {
        name: "循火 · CP33 参展路线规划",
        short_name: "循火 CP33",
        description: "COMICUP 33 展馆地图、路线优化与离线找摊。",
        lang: "zh-CN",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#F1F9FD",
        theme_color: "#0D74A8",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,jpeg,webp,json,ico,woff2,webmanifest}"],
        // Keep core app + data JSONs + icons precached for instant offline boot; cache large posters & CJK font slices on demand
        globIgnores: ["data/version.json", "reference/**/*.{jpg,webp}", "assets/noto-sans-sc-*.woff2"],
        runtimeCaching: [
          {
            urlPattern: /\/data\/version\.json$/,
            handler: "NetworkOnly"
          },
          {
            urlPattern: /\/reference\/.+\.(?:jpe?g|png|webp)$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "cp33-reference-maps",
              expiration: { maxEntries: 30, maxAgeSeconds: 30 * 24 * 60 * 60 }
            }
          },
          {
            urlPattern: /\/assets\/noto-sans-sc-.+\.woff2$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "cp33-cjk-fonts",
              expiration: { maxEntries: 140, maxAgeSeconds: 90 * 24 * 60 * 60 }
            }
          }
        ],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true
      }
    })
        ])
  ],
  build: {
    outDir: IS_TOY ? "dist-toy" : "dist",
    chunkSizeWarningLimit: 950,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("/node_modules/motion/") || id.includes("/node_modules/framer-motion/")) {
            return "vendor-motion";
          }
          if (id.includes("/node_modules/react/") || id.includes("/node_modules/react-dom/")) {
            return "vendor-react";
          }
          return undefined;
        }
      }
    }
  },
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 }
});
