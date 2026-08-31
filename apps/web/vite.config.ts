import path from "node:path";
import * as dotenv from "dotenv";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

dotenv.config({ path: path.resolve(__dirname, ".env") });

// Expose only vars starting with VITE_
const viteEnv = Object.keys(process.env)
  .filter((k) => k.startsWith("VITE_"))
  .reduce<Record<string, string>>((a, k) => {
    a[k] = process.env[k] ?? "";
    return a;
  }, {});

export default defineConfig(() => ({
  define: {
    "process.env": JSON.stringify(viteEnv),
  },
  build: {
    assetsInlineLimit: 0,
  },
  plugins: [reactRouter(), tsconfigPaths({ projects: [path.resolve(__dirname, "tsconfig.json")] })],
  resolve: {
    alias: {
      // Next.js compatibility shims used within web
      "next/link": path.resolve(__dirname, "app/compat/next/link.tsx"),
      "next/navigation": path.resolve(__dirname, "app/compat/next/navigation.ts"),
      "next/script": path.resolve(__dirname, "app/compat/next/script.tsx"),
      // Browser polyfills for Node built-ins that get pulled into the client
      // bundle transitively (sanitize-html -> postcss -> fs/path/url, plus
      // source-map-js). These stop Vite from externalizing Node internals,
      // which previously threw "Module ... has been externalized for browser
      // compatibility" and broke client hydration.
      path: "path-browserify",
      // `url` is aliased to a minimal browser stub (app/compat/node-stub/url.ts)
      // instead of the npm `url` package: sanitize-html only destructures
      // fileURLToPath/pathToFileURL from it (both guarded), and the real npm
      // `url` package would pull in Node builtins (punycode/qs) that Vite
      // re-externalizes. The stub provides exactly those two functions.
      url: path.resolve(__dirname, "app/compat/node-stub/url.ts"),
      fs: path.resolve(__dirname, "app/compat/node-stub/fs.ts"),
      "source-map-js": path.resolve(
        __dirname,
        "../../node_modules/.pnpm/source-map-js@1.2.1/node_modules/source-map-js"
      ),
    },
    dedupe: ["react", "react-dom", "@headlessui/react"],
  },
  server: {
    host: "127.0.0.1",
  },
  ssr: {
    // Keep the server build using the REAL Node built-ins / native modules so
    // SSR is unaffected by the browser aliases above (it must not use the
    // browser polyfills / stubs).
    external: ["path", "fs", "url", "source-map-js", "sanitize-html", "postcss"],
  },
}));
