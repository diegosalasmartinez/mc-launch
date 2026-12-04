import { test } from "node:test";
import assert from "node:assert/strict";
import { displayVersion } from "./mods.js";

test("displayVersion shows the mod's own version, without the game version", () => {
  assert.equal(displayVersion("mc1.21.1-0.6.13-fabric", "1.21.1"), "0.6.13");
  assert.equal(displayVersion("0.116.15+1.21.1", "1.21.1"), "0.116.15");
  assert.equal(displayVersion("1.8.8+mc1.21.1", "1.21.1"), "1.8.8");
});

test("displayVersion falls back to the raw string when there's no x.y version in it", () => {
  assert.equal(displayVersion("3", "1.21.1"), "3");
  assert.equal(displayVersion("beta", "1.21.1"), "beta");
});
