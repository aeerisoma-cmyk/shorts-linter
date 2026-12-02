#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const { lint, toMarkdown, aiPrompt } = require("../docs/linter.js");

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const files = args.filter((a) => !a.startsWith("--"));

if (flags.has("--help") || (!files.length && process.stdin.isTTY)) {
  console.log(`shorts-linter: score a YouTube Short script before you record it

Usage:
  shorts-linter script.txt            colored report
  shorts-linter script.txt --json     machine-readable result
  shorts-linter script.txt --md       markdown report
  shorts-linter script.txt --prompt   AI rewrite prompt (paste into any chat model)
  cat script.txt | shorts-linter -    read from stdin
  --min=75                            exit code 1 if the score is below 75 (for CI or git hooks)`);
  process.exit(flags.has("--help") ? 0 : 2);
}

const text = files[0] && files[0] !== "-" ? fs.readFileSync(files[0], "utf8") : fs.readFileSync(0, "utf8");
const result = lint(text);
const minArg = args.find((a) => a.startsWith("--min="));
const min = minArg ? Number(minArg.split("=")[1]) : 0;

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);

if (flags.has("--json")) console.log(JSON.stringify(result, null, 2));
else if (flags.has("--md")) console.log(toMarkdown(result, files[0] ? path.basename(files[0]) : ""));
else if (flags.has("--prompt")) console.log(aiPrompt(text, result));
else {
  const col = result.score >= 80 ? 32 : result.score >= 55 ? 33 : 31;
  console.log(c(1, `Score ${result.score}/100 (${result.grade})`) + c(col, "  " + "#".repeat(Math.round(result.score / 5)).padEnd(20, ".")));
  console.log(`${result.stats.words} words, about ${result.stats.seconds} s, grade level ${result.stats.gradeLevel}\n`);
  for (const [k, v] of Object.entries(result.categories)) console.log(`  ${k.padEnd(10)} ${String(v).padStart(3)}`);
  console.log("");
  const sev = { error: 31, warn: 33, info: 34 };
  for (const f of result.findings) {
    const quote = f.end - f.start < text.length * 0.8 ? ` "${text.slice(f.start, f.end).replace(/\s+/g, " ").slice(0, 50)}"` : "";
    console.log(`${c(sev[f.sev], f.sev.toUpperCase().padEnd(5))} ${f.title}${quote}\n      ${f.msg}`);
  }
  if (!result.findings.length) console.log(c(32, "Nothing to flag."));
}
process.exit(result.score < min ? 1 : 0);
