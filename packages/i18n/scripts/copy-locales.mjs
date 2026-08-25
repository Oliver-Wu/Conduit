/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 *
 * Copies i18n locale JSON files from `src/locales` into the runtime-accessible
 * locations that `dist/index.js` dynamically imports from:
 *
 *   import(`../locales/${language}/${namespace}.json`)
 *
 * tsdown only bundles `src/index.ts` (see tsdown.config.ts) and does NOT copy
 * the locale JSON, so without this step the runtime cannot resolve any
 * translation namespace and `t(key)` falls back to the raw key. This script is
 * wired into the `build` script so a fresh build is reproducible.
 *
 * Usage: node scripts/copy-locales.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(__dirname, "..");
const sourceDir = path.join(packageRoot, "src", "locales");

// Resolved via dist/index.js -> '../locales'. The dist/locales entry is a
// secondary safety net so the files exist next to the bundle as well.
const destinationDirs = [
  path.join(packageRoot, "locales"),
  path.join(packageRoot, "dist", "locales"),
];

if (!fs.existsSync(sourceDir)) {
  console.error(`[copy-locales] Source directory not found: ${sourceDir}`);
  process.exit(1);
}

for (const destDir of destinationDirs) {
  // Guard: a stray `locales` FILE (instead of a directory) would break the
  // dynamic import. Remove it so we can create the directory in its place.
  if (fs.existsSync(destDir) && !fs.statSync(destDir).isDirectory()) {
    try {
      fs.rmSync(destDir, { force: true });
    } catch (error) {
      console.warn(`[copy-locales] Could not remove stray file at ${destDir}: ${error?.message ?? error}`);
    }
  }

  fs.mkdirSync(destDir, { recursive: true });
  fs.cpSync(sourceDir, destDir, { recursive: true });

  const langCount = fs.readdirSync(destDir).length;
  console.log(`[copy-locales] Copied locales -> ${destDir} (${langCount} language directories)`);
}

console.log("[copy-locales] Done.");
