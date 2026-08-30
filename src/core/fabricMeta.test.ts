import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseVersion, extractSemver, satisfies } from "./fabricMeta.js";

test("extractSemver strips the embedded game version", () => {
  assert.equal(extractSemver("mc1.21.1-0.6.13-fabric", "1.21.1"), "0.6.13");
  assert.equal(extractSemver("mc1.21.1-0.8.13-fabric", "1.21.1"), "0.8.13");
  assert.equal(extractSemver("1.8.8+mc1.21.1", "1.21.1"), "1.8.8");
  assert.equal(extractSemver("0.16.9", "1.21.1"), "0.16.9");
  assert.equal(extractSemver("no-version-here", "1.21.1"), null);
});

test("satisfies handles wildcards, ranges, arrays and AND", () => {
  assert.equal(satisfies("0.6.13", ["0.6.x"]), true);
  assert.equal(satisfies("0.8.13", ["0.6.x"]), false);
  assert.equal(satisfies("0.6.0", "0.6"), true);
  assert.equal(satisfies("0.6.5", ">=0.6.0 <0.7.0"), true); // AND
  assert.equal(satisfies("0.8.0", ">=0.6.0 <0.7.0"), false);
  assert.equal(satisfies("0.6.13", ">=0.6.3"), true);
  assert.equal(satisfies("0.6.1", ">=0.6.3"), false);
  assert.equal(satisfies("0.5.0", ["0.6.x", "0.5.x"]), true); // OR (array)
  assert.equal(satisfies("1.2.3", "*"), true);
  assert.equal(satisfies("1.2.3", undefined), true);
  assert.equal(satisfies("0.6.4", "~0.6.3"), true);
  assert.equal(satisfies("0.7.0", "~0.6.3"), false);
});

const sodium = [
  { version_number: "mc1.21.1-0.8.13-fabric", version_type: "release" },
  { version_number: "mc1.21.1-0.8.13-beta.1-fabric", version_type: "beta" },
  { version_number: "mc1.21.1-0.6.13-fabric", version_type: "release" },
  { version_number: "mc1.21.1-0.6.9-fabric", version_type: "release" },
  { version_number: "mc1.21.1-0.6.0-fabric", version_type: "release" },
];

test("chooseVersion respects one constraint (Iris needs sodium 0.6.x)", () => {
  const chosen = chooseVersion(sodium, "1.21.1", [["0.6.x"]]);
  assert.equal(chosen?.version_number, "mc1.21.1-0.6.13-fabric");
});

test("chooseVersion with no constraint picks the newest release", () => {
  const chosen = chooseVersion(sodium, "1.21.1", []);
  assert.equal(chosen?.version_number, "mc1.21.1-0.8.13-fabric");
});

test("chooseVersion intersects multiple constraints (order-independent)", () => {
  // e.g. Iris asks 0.6.x while some other mod asks >=0.6.5 — must satisfy both.
  const chosen = chooseVersion(sodium, "1.21.1", [["0.6.x"], [">=0.6.5"]]);
  assert.equal(chosen?.version_number, "mc1.21.1-0.6.13-fabric");
});

test("chooseVersion returns null when constraints can't all be met", () => {
  const chosen = chooseVersion(sodium, "1.21.1", [["0.6.x"], [">=0.8.0"]]);
  assert.equal(chosen, null);
});

test("chooseVersion prefers releases over betas", () => {
  const chosen = chooseVersion(sodium, "1.21.1", [["0.8.x"]]);
  assert.equal(chosen?.version_number, "mc1.21.1-0.8.13-fabric");
});
