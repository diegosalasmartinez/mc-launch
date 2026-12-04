<div align="center">

<img src="build/icon.png" width="128" alt="" />

# MC Launch

A Minecraft launcher for people who just want to play. Pick a version, type a
name, press **Play**: it downloads the game and the right Java for you, and sets
up mods that actually work together.

[![Latest release](https://img.shields.io/github/v/release/diegosalasmartinez/mc-launch?color=5fa83c&label=release)](../../releases/latest)
[![CI](https://github.com/diegosalasmartinez/mc-launch/actions/workflows/ci.yml/badge.svg)](https://github.com/diegosalasmartinez/mc-launch/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-blue)
![Platforms](https://img.shields.io/badge/platforms-Windows%20·%20macOS%20·%20Linux-lightgrey)

<img src="docs/screenshots/play.png" width="760" alt="The Play screen: Mojang's patch notes for 1.21.1 and the play bar with version, name, mods switch and the Play button" />

</div>

## Download

1. Get the installer for your system from the [**latest release**](../../releases/latest):
   `MC-Launch-<version>.msi` (Windows), `.dmg` (macOS) or `.AppImage` (Linux).
2. Install it and open **MC Launch**.
3. Pick a version, type a name, press **Play**. The first launch downloads the
   game and Java; after that it starts in seconds.

The installers aren't code-signed yet. On Windows, SmartScreen may say
"unknown publisher": click **More info → Run anyway**. On macOS the app is
ad-hoc signed but not notarized: right-click it and choose **Open** the first time.

## What it does

- **Nothing to install first.** It reads which Java the chosen version needs and
  downloads that runtime from Mojang, so players never install Java themselves.
- **Every file checked.** Game files, libraries, assets and the Java runtime are
  verified against their SHA1 before they're used. Downloads run in parallel and
  retry on failure; re-running skips what's already valid.
- **Mods that work together.** Hand-picked Fabric mods, shaders and resource packs
  from [Modrinth](https://modrinth.com). Installing one resolves its dependencies
  to versions that fit the *whole* installed set (Iris gets the Sodium it
  supports, not the newest), refuses genuinely incompatible combinations, and
  finds updates by file hash.
- **Patch notes in the app.** The Play screen shows Mojang's notes for the
  selected version.
- **Plays nice with the official launcher.** Files go into the usual `.minecraft`
  folder; each version gets its own mods folder, so switching versions never
  mixes incompatible jars.

<p align="center">
  <img src="docs/screenshots/addons.png" width="49%" alt="Add-ons: installed mods with names, versions and available updates" />
  <img src="docs/screenshots/preparing.png" width="49%" alt="Preparing: a checklist of launch steps with a progress bar" />
</p>

It runs in **offline mode**: singleplayer and LAN work under any name. Online
servers and Realms need a Microsoft account, which isn't supported yet (the auth
layer has a seam for it).

## How it works

It's the pipeline every launcher runs, done carefully: fetch Mojang's version
manifest, read the version's metadata, download the client jar, libraries and
assets, extract natives, make sure the right Java runtime is present, add the
Fabric loader when mods are on, then build the `java …` command from the
version's argument rules and spawn it.

It's an Electron app split in two:

- The **main process** is the backend. It owns every download, file and process
  (`src/core`, `src/net`, `src/launch`).
- The **renderer** is a sandboxed React UI with no Node access and a strict
  CSP. It only calls the methods the preload exposes on `window.mcl`, typed by
  one IPC contract both sides import (`src/shared/ipc.ts`). Patch-notes HTML from
  Mojang is sanitized before it's shown.

The mod resolver reads each installed jar's `fabric.mod.json`, collects the
version ranges every mod puts on the others, and picks the newest Modrinth build
that satisfies all of them, so the result doesn't depend on install order.

## Built with

TypeScript (strict) · Electron 45 · React 18 · Vite 8 / electron-vite ·
electron-builder · Node's test runner · GitHub Actions (CI on every push and pull
request; installers for all three platforms on every tag).

The UI is hand-written CSS on design tokens, with no component library, and two
self-hosted fonts so it looks the same offline and on every OS:
[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) for display and
[Cascadia Mono](https://github.com/microsoft/cascadia-code) for text. The design
decisions (palette, type scale, contrast, why every digit is set in Cascadia) are
written down in [`.claude/ui-profile.md`](.claude/ui-profile.md). The logo is
16×16 pixel art in [`src/shared/brandMark.ts`](src/shared/brandMark.ts); the app
icon is generated from it.

## Build from source

Needs Node 22.12 or newer.

```
npm install
npm run dev          # run it with hot reload
npm test             # unit tests
npm run dist         # build an installer into release/
npm run icon         # regenerate build/icon.png from the logo's pixel map
```

`npm run dist` builds an `.msi` on Windows, a `.dmg` on macOS and an AppImage on
Linux; each has to be built on its own OS (the release workflow does all three).
In Windows PowerShell, if scripts are disabled, use `npm.cmd` instead of `npm`.

There's also a CLI if you'd rather skip the window:

```
npm run launch -- --version 1.21.1 --username Steve
npm run launch -- --version 1.21.1 --fabric --prepare-only   # download + verify, don't launch
```

## Where the code lives

```
src/
  core/      the launcher: manifest → downloads → Java runtime → Fabric → mods (Modrinth)
  net/       fetch with retries, SHA1-verified downloads, a small concurrency pool
  launch/    classpath, the Java argument builder, spawning the game
  auth/      offline auth (and the seam a Microsoft provider would plug into)
  config/    .minecraft paths, OS and CPU detection
  types/     the shapes of Mojang's and Modrinth's APIs
  main/      Electron main process: IPC handlers, settings
  preload/   the contextBridge that exposes window.mcl
  shared/    what both sides import: the IPC contract, the logo's pixel map
  renderer/  the React UI: screens/, components/, styles/ (tokens → base → components → app)
  cli/       terminal entry point (same core, no window)
scripts/     build-icon.ts (logo → build/icon.png)
```

## Status

Used day to day on Windows; macOS and Linux builds come from the same CI.

Not there yet: Microsoft login (online servers and Realms), other mod loaders
(Forge, NeoForge, Quilt), a memory setting, cancelling a download, and
code-signed installers.

## License

[MIT](LICENSE). MC Launch is not affiliated with Mojang or Microsoft. Minecraft
is a trademark of Mojang Studios. Game files and patch notes are downloaded from
Mojang's servers; mods come from Modrinth and keep their own licenses.
