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
- Icon and illustration: the mark is 16x16 pixel art in
  `src/shared/brandMark.ts` (seeded grass/dirt texture, warm-white play with a
  1px down-right shadow). It feeds the top-bar logo and `npm run icon`
  (build/icon.png). Edit the pixel map, never the PNG.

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
| 2026-12-04 | Palette: option A "dirt and grass" (warm), not B "deepslate and torch" | Owner chose A after seeing both on the Play screen; it continues the icon and v1 | All colors |
| 2026-12-04 | Fonts: Pixelify Sans for display, headings, nav and buttons; Cascadia Mono for reading text. Both self-hosted. Pixelify with `font-variant-ligatures: none` | Owner: Figtree "doesn't fit the Minecraft aesthetic, my first version did that well" (v1 used system Cascadia Mono). Bundling it makes macOS/Linux match Windows. Pixelify's "fi" ligature reads as "A" ("hotAx") | All text |
| 2026-12-04 | Text color has a hierarchy: title > body > muted, never the same color for heading and body | Owner: "the body is the same color as the title, there should be a color hierarchy" | Headings, body, captions |
| 2026-12-04 | Title color is warm white `#FFF7E6` with a 2px black pixel shadow; body `#D2C9B4` (11.7:1), muted `#A69C86` (7.1:1) | Owner picked warm white over gold and green: "gold takes prominence away from the Play button, and that can't happen" | Headings everywhere |
| 2026-12-04 | Digits are always set in Cascadia Mono, also inside Pixelify headings, buttons and badges; muted text is `#AAA08A` (7.4 on surface, 7.2 on the bars) | Pixelify's 2 reads as 8 and its 5 as S: "1.21.1" looked like "1.81.1" and "62%" like "68%". Version numbers must be unambiguous in a launcher | Headings, Play label, progress, counters |
| 2026-12-04 | Nothing competes with Play: it is the only large filled green control. Secondary actions (Install, Update, Retry) are stone buttons with colored labels; accent colors stay on small text and badges | Derived from the owner's rule above, applied to every screen | Add-ons, dialogs, banners |
| 2026-12-04 | Pixelify Sans is used at weight 400 only (`--display-weight`) | From 600 up its C closes into an O at 1x: "MC Launch" read "MO Launch", "Changes" read "Ohanges" | Every Pixelify text |
| 2026-12-04 | Logo: textured 16x16 block with a warm-white play and a 1px shadow (variant A), replacing the flat-color draft and the old Mojang-like grass icon | Owner: the flat draft "doesn't follow the essence of Minecraft pixels", and the arrow wasn't centered (left side heavier, too low). Now centered vertically on the block and optically horizontally (centroid on the middle); picked A over a carved variant that lost contrast at 16-32px | Top bar, app icon |
| 2026-12-04 | Exception: inside a modal, its one primary action is the green filled button | Owner: "it's a modal, so I'd make the button green: there's nothing else to do there, Play can't be pressed" | Welcome dialog and any future modal |
| 2026-12-04 | Structure: top bar with brand and two sections (Play, Add-ons); persistent Play bar (version with installed first, name, "Mods On/Off · N installed", Play); Play screen shows patch notes, then visible steps while preparing, then a "running" panel with a collapsible log; Add-ons merges Mods/Shaders/Resource packs behind a segmented control, installed first; errors in a banner with "Try again"; "How it works" reopens the welcome; drop "coming soon" | Approved by owner after the audit: logs hid the notes, three near-identical tabs, Fabric jargon, invisible progress and errors | Whole app |
