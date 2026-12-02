"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { lint, toMarkdown, aiPrompt, splitSentences, countSyllables } = require("../docs/linter.js");

const ex = (n) => fs.readFileSync(path.join(__dirname, "..", "examples", n), "utf8");
const rules = (r) => r.findings.map((f) => f.rule);

test("empty input is handled", () => {
  const r = lint("   ");
  assert.strictEqual(r.empty, true);
  assert.strictEqual(r.findings.length, 0);
});

test("sentence splitter keeps decimals together", () => {
  const s = splitSentences("The number is 1420.4056 MHz. It is fixed! Right?");
  assert.deepStrictEqual(s.map((x) => x.text), ["The number is 1420.4056 MHz.", "It is fixed!", "Right?"]);
});

test("sentence offsets point at the original text", () => {
  const text = "  First one.  Second one here.";
  for (const s of splitSentences(text)) assert.strictEqual(text.slice(s.start, s.end), s.text);
});

test("syllable counter is sane", () => {
  assert.strictEqual(countSyllables("cat"), 1);
  assert.strictEqual(countSyllables("telescope"), 3);
  assert.strictEqual(countSyllables("universe"), 3);
});

test("strong script scores high with no errors", () => {
  const r = lint(ex("wow-signal.txt"));
  assert.ok(r.score >= 90, "score was " + r.score);
  assert.strictEqual(r.findings.filter((f) => f.sev === "error").length, 0);
});

test("weak script scores low and flags the right things", () => {
  const r = lint(ex("weak-draft.txt"));
  assert.ok(r.score < 60, "score was " + r.score);
  for (const rule of ["hook-filler", "hedge", "authority", "absolute", "hype", "hard-number", "no-cta"]) {
    assert.ok(rules(r).includes(rule), "missing " + rule);
  }
});

test("hook filler highlights only the throat-clearing phrase", () => {
  const text = "Hey guys, the ocean has a secret. Nobody has seen it.";
  const f = lint(text).findings.find((x) => x.rule === "hook-filler");
  assert.strictEqual(text.slice(f.start, f.end), "Hey guys");
});

test("long scripts are flagged by duration", () => {
  const long = Array(30).fill("The tide pulls water across the sea floor every single day.").join(" ");
  const r = lint(long);
  assert.ok(r.stats.seconds > 58);
  assert.ok(rules(r).includes("length"));
});

test("very short scripts are flagged", () => {
  assert.ok(rules(lint("Octopuses have three hearts. Follow for more.")).includes("length"));
});

test("early follow ask is flagged, closing ask is not", () => {
  const early = lint("Follow for more facts. The sun is 93 million miles away. That light left eight minutes ago. Nobody feels it.");
  assert.ok(rules(early).includes("early-cta"));
  const late = lint("The sun is 93 million miles away. That light left eight minutes ago. Nobody feels it. Follow for more.");
  assert.ok(!rules(late).includes("early-cta"));
  assert.ok(!rules(late).includes("no-cta"));
});

test("repeated words are caught once", () => {
  const r = lint("Planets orbit stars. Planets are round. Planets differ. Planets are huge. Follow us.");
  assert.strictEqual(rules(r).filter((x) => x === "repeat").length, 1);
});

test("finding ranges stay inside the text", () => {
  const text = ex("weak-draft.txt");
  for (const f of lint(text).findings) {
    assert.ok(f.start >= 0 && f.end <= text.length && f.start < f.end, f.rule);
  }
});

test("beats cover every sentence and time moves forward", () => {
  const r = lint(ex("wow-signal.txt"));
  assert.strictEqual(r.beats.length, r.stats.sentences);
  for (let i = 1; i < r.beats.length; i++) assert.ok(r.beats[i].t0 >= r.beats[i - 1].t1 - 0.11);
  assert.strictEqual(r.beats[0].kind, "hook");
  assert.strictEqual(r.beats[r.beats.length - 1].kind, "close");
});

test("report and AI prompt include the findings", () => {
  const text = ex("weak-draft.txt");
  const r = lint(text);
  assert.match(toMarkdown(r), /Score \d+\/100/);
  const p = aiPrompt(text, r);
  assert.match(p, /Hook starts with throat clearing/);
  assert.match(p, /Script:/);
});

test("lint is deterministic", () => {
  const t = ex("weak-draft.txt");
  assert.deepStrictEqual(lint(t), lint(t));
});
