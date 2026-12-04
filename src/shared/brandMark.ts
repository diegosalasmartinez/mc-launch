// The MC Launch mark as 16x16 pixel art: one character per pixel, colors in BRAND_PALETTE.
// Single source of truth for the top-bar logo (renderer BrandMark.tsx) and the app icon
// (`npm run icon` writes build/icon.png from it).
//
// Grass and dirt are seeded noise in 4-5 shades each: an original texture, not Mojang's.
// The play triangle spans rows 4-11, so it is centered vertically on the block, and it is centered
// optically horizontally: its centroid (x = 7.93) sits on the block's center (x = 8), not its box.
// The dark "s" pixels are its 1px down-right shadow, like Minecraft's UI text.

export const BRAND_PALETTE: Readonly<Record<string, string>> = {
  "#": "#000000", // outline
  G: "#8fd266", // grass, lightest (top edge)
  H: "#86cc5a",
  g: "#7ec850",
  h: "#6db544",
  j: "#5fa83c",
  J: "#4f8f2f", // grass, darkest
  d: "#7a5634", // dirt, lightest
  D: "#6b4a2b",
  e: "#5a3d22",
  E: "#4e3420", // dirt, darkest
  s: "#2e1d0e", // play shadow
  P: "#fff7e6", // play
};

export const BRAND_ROWS: readonly string[] = [
  "################",
  "#GgGHggHgGHgHgg#",
  "#JhhJjJghJgJjgJ#",
  "#gghJDeEDjhDgJg#",
  "#jgDeEPPDeEeEJg#",
  "#jdEdDPPPDDDDDJ#",
  "#EDEdDPPPPeEdDD#",
  "#DddeePPPPPEdEd#",
  "#eeDdePPPPPsDed#",
  "#DDEedPPPPssdde#",
  "#DddEDPPPssDdDD#",
  "#eDDDDPPssDDeDd#",
  "#EDEEDDssedEddd#",
  "#deddeDeDdDeDEe#",
  "#eeEDEeDEeeDEdD#",
  "################",
];

/** horizontal runs of one color, for drawing the mark with few rectangles */
export function brandRuns(): { x: number; y: number; width: number; color: string }[] {
  const runs: { x: number; y: number; width: number; color: string }[] = [];
  BRAND_ROWS.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row.charAt(x);
      let width = 1;
      while (row.charAt(x + width) === ch) width++;
      runs.push({ x, y, width, color: BRAND_PALETTE[ch] ?? "#000000" });
      x += width;
    }
  });
  return runs;
}
