import { test } from "node:test";
import assert from "node:assert/strict";
import { fileLabel, formatCount, formatDate, isValidUsername, plural, stripEmoji } from "./format.js";

test("formatDate turns Mojang's ISO stamps into a date people read", () => {
  assert.equal(formatDate("2024-08-08T12:24:45.000Z"), "August 8, 2024");
  assert.equal(formatDate("not a date"), null);
});

test("formatCount groups thousands", () => {
  assert.equal(formatCount(3913), "3,913");
  assert.equal(formatCount(12), "12");
});

test("stripEmoji keeps third-party names plain", () => {
  assert.equal(stripEmoji("Jade 🔍"), "Jade");
  assert.equal(stripEmoji("✨ Shiny ✨ Mod"), "Shiny Mod");
  assert.equal(stripEmoji("[ETF] Entity Texture Features"), "[ETF] Entity Texture Features");
});

test("fileLabel drops the archive extension only", () => {
  assert.equal(fileLabel("sodium-fabric-0.6.13+mc1.21.1.jar"), "sodium-fabric-0.6.13+mc1.21.1");
  assert.equal(fileLabel("FreshAnimations_v1.10.5.zip"), "FreshAnimations_v1.10.5");
  assert.equal(fileLabel("notes.txt"), "notes.txt");
});

test("isValidUsername follows Minecraft's 3 to 16 letters, digits and _", () => {
  assert.equal(isValidUsername("Steve"), true);
  assert.equal(isValidUsername("diego_centrico9"), true);
  assert.equal(isValidUsername("Al"), false);
  assert.equal(isValidUsername("Diego Salas"), false);
  assert.equal(isValidUsername("a_name_that_is_too_long"), false);
  assert.equal(isValidUsername("ñandú"), false);
});

test("plural picks the right word", () => {
  assert.equal(plural(1, "mod", "mods"), "mod");
  assert.equal(plural(6, "mod", "mods"), "mods");
});
