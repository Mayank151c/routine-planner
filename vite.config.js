import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const buildId = `${Date.now()}`;

export default defineConfig({
  plugins: [
    react(),
    {
      name: "rhythm-pwa-version",
      writeBundle(options) {
        const outputDir = options.dir || "dist";
        const serviceWorkerPath = path.join(outputDir, "sw.js");
        const source = fs.readFileSync(serviceWorkerPath, "utf8");
        fs.writeFileSync(serviceWorkerPath, source.replaceAll("__BUILD_ID__", buildId));
      }
    }
  ]
});
