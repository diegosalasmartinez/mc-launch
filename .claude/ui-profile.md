# UI profile: MC Launch

The design decisions for this project. Every UI change follows it, and every
design correction from the owner is added to the decision log with its
reason. It overrides the generic ui-kit rules where they differ.

## Product and audience
- What it is: a desktop Minecraft launcher (Electron, Windows/macOS/Linux)
  that downloads the game and the right Java for you, plus curated Fabric
  mods, shaders and resource packs from Modrinth.
- Who uses it, where, on what device: non-technical players (friends,
  family, kids) on a home computer with a mouse. They have never installed
  Java and do not know what Fabric is. The window opens at 920x640 and is
  resizable.
- The one primary action (every screen is judged by it): **Play**. Pick a
  version and a name, press Play, end up in the game.
- What it is *best at* (copy leads with this): nothing to install first and
  nothing to understand. It fetches the game and Java, picks compatible mod
  versions for you (Iris with the Sodium it needs), and shows Mojang's own
  patch notes.

## Brand
Direction (decided 2026-12-03): **block world, refined**. Keep the world of
the product (grass, dirt, stone, square corners, bevelled "block" buttons)
but with a real type system and readable text. Original, never Mojang's
assets, logo, font or trade dress.

Current palette (to be confirmed in the options phase):

| Token | Value | Use | Contrast |
|---|---|---|---|
| grass | `#5FA83C` | Play and primary fills | white on it 2.94 (fails); ink `#143800` 4.5, black 7.15 |
| grass-light | `#7EC850` | links, positive text on dark | 9.26 on `#14100B` |
| dirt | `#2C2016` / `#1F1710` | app background, bars | |
| panel | `#14100B` / `#0F0D0A` | content panels, cards, inputs | |
| stone | `#6B6B6B` | neutral buttons | white on it 5.33 |
| gold | `#FFAA00` | updates, info | 9.92 on `#14100B`; fails on stone (2.79) |
| danger | `#E0533D` | errors, remove | 4.94 on `#14100B` |
| text | `#E9E4D6` | main text | 14.91 on `#14100B` |
| muted | `#A59C86` | secondary text | 6.94 on `#14100B` (use `#A69D87`+ for long reading on dark) |

- Font: open. Today it is the system monospace (Cascadia Mono on Windows,
  something else on macOS/Linux). Target: one self-hosted pixel family for
  display, headings and buttons, one self-hosted sans for reading text.
  Bundled with the app (offline, CSP `font-src 'self'`).
- Type scale: 8 roles (display, h1, h2, h3, lead, body, small, caption) as
  CSS custom properties. Desktop app: sizes are fixed px, no fluid clamp
  needed beyond the window range. Nothing under 12 px.
- Radii: none. Square corners are part of the identity.
- Theme: dark only. A game launcher sits next to a game; dark is the
  convention and the brand (dirt/stone), not a default.
- Motion: progress only (download bar, step changes). No endless animation.
  Reduced motion respected.
- Icon and illustration: the current app icon is a grass block close to
  Mojang's texture. Prefer an original mark.

## Voice
- Language: English (global audience, matches README and portfolio).
- Words people use: "Play", "version", "mods", "shaders", "resource packs",
  "name". Avoid jargon in the main flow: "Fabric", "loader", "JVM", "assets",
  "natives", "runtime". Technical words may appear in logs and details.
- Never say: anything that implies being official or affiliated with Mojang
  or Microsoft; promises of features that do not exist yet ("coming soon").

## Absolute rules
- Never ask for a Microsoft password or account in a way that is not the
  official Microsoft sign-in flow.
- Never use Mojang/Minecraft logos, fonts or textures as our own branding.
- No em dashes in UI copy; no emojis as decoration.

## Owner defaults carried from other projects
Diego's preferences unless this project decides otherwise (see ui-principles):
text at full container width; adjacent sections never share a background;
nothing monochrome, nothing loud; even two-column grids; mascots never touch
an edge; brand identity kept through seasons; no prices or counts in titles;
preview before shipping.

Desktop-app adaptations: the 390 px phone checks become the window sizes
(920x640 default, 1280x800 large); 44 px touch targets become a 32 px minimum
for mouse targets (never under 24 px, WCAG 2.2); `touch-action` does not apply.

## Decision log
| Date | Decision | Why | Applied to |
|---|---|---|---|
| 2026-12-03 | Audience is non-technical players; primary action is Play | Interview: the launcher's promise is "nothing to install, nothing to understand" | Whole app |
| 2026-12-03 | Identity: block world, refined (not a neutral "modern launcher") | Interview: distinctive and on-theme, without copying Mojang assets | Palette, type, shapes |
| 2026-12-03 | UI language stays English | Interview: global audience, matches README and portfolio | All copy |
