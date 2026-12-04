# MC Launch

Electron + React + TypeScript Minecraft launcher. See README.md for the
architecture ("Where the code lives").

- `npm run dev` runs the app with hot reload; `npm run typecheck`, `npm test`
  and `npm run build:app` must pass before a change is done.
- The renderer has no Node access: everything goes through `window.mcl`
  (contract in `src/shared/ipc.ts`, implemented in `src/main`).
- UI: follow `.claude/ui-profile.md` and the ui-kit skills; record design
  decisions in its log.
