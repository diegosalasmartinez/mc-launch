import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND_PALETTE, BRAND_ROWS, brandRuns } from "./brandMark.js";

test("the mark is 16x16 and every pixel has a color", () => {
  assert.equal(BRAND_ROWS.length, 16);
  for (const row of BRAND_ROWS) {
    assert.equal(row.length, 16);
    for (const ch of row) assert.ok(BRAND_PALETTE[ch], `no color for "${ch}"`);
  }
});

test("the play triangle stays centered on the block", () => {
  const play: [number, number][] = [];
  BRAND_ROWS.forEach((row, y) => [...row].forEach((ch, x) => ch === "P" && play.push([x + 0.5, y + 0.5])));
  const cx = play.reduce((s, [x]) => s + x, 0) / play.length;
  const top = Math.min(...play.map(([, y]) => y)) - 0.5;
  const bottom = Math.max(...play.map(([, y]) => y)) + 0.5;
  // optical horizontal centering: the centroid, not the bounding box, sits on the middle
  assert.ok(Math.abs(cx - 8) < 0.25, `centroid x ${cx}`);
  assert.equal((top + bottom) / 2, 8);
});

test("runs cover each row exactly once", () => {
  const widths = new Map<number, number>();
  for (const r of brandRuns()) widths.set(r.y, (widths.get(r.y) ?? 0) + r.width);
  assert.equal(widths.size, 16);
  for (const w of widths.values()) assert.equal(w, 16);
});
