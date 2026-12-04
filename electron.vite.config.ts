import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";

/**
 * The package is ESM ("type": "module") so the CLI + core run under Node ESM.
 * Electron's main/preload are simplest as CommonJS (native `__dirname`, no
 * ESM-loader caveats, and a sandboxed preload must be CJS anyway), so we force
 * `.cjs` output for those two while the renderer stays a normal ESM browser
 * bundle. electron-vite externalizes runtime deps (e.g. yauzl) from main and
 * preload by default (`build.externalizeDeps`), so they aren't bundled in.
 */
const cjsOutput = {
  output: { format: "cjs" as const, entryFileNames: "[name].cjs" },
};

export default defineConfig({
  main: {
    build: { rolldownOptions: cjsOutput },
  },
  preload: {
    build: { rolldownOptions: cjsOutput },
  },
  renderer: {
    plugins: [react()],
  },
});
