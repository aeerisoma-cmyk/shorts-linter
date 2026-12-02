"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("child_process");
const path = require("path");
const bin = path.join(__dirname, "..", "bin", "shorts-linter.js");
const ex = (n) => path.join(__dirname, "..", "examples", n);

test("--json prints a parseable result", () => {
  const r = spawnSync("node", [bin, ex("wow-signal.txt"), "--json"], { encoding: "utf8" });
  assert.strictEqual(r.status, 0);
  assert.ok(JSON.parse(r.stdout).score >= 90);
});

test("--min fails the run for a weak script", () => {
  const r = spawnSync("node", [bin, ex("weak-draft.txt"), "--min=75"], { encoding: "utf8" });
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /Hook starts with throat clearing/);
});

test("reads from stdin", () => {
  const r = spawnSync("node", [bin, "-", "--md"], { input: "The Moon drifts away from Earth by 3.8 centimeters each year. Nobody feels it. Follow for more.", encoding: "utf8" });
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /# Script report/);
});
