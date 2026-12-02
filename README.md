# shorts-linter

Score a YouTube Short script **before** you record it. Paste the script, get a 0 to 100 score, a second-by-second pacing map, and every weak claim underlined.

**Live demo: https://aeerisoma-cmyk.github.io/shorts-linter/** (runs fully in your browser, nothing is uploaded)

![Weak draft scored 53 out of 100, with hook, hedge and claim problems underlined](assets/weak-draft.png)

## Why

Most of a Short's fate is decided by the script: the first three seconds, how long it runs, and whether the claims hold up. Fixing a script costs seconds. Fixing a finished video costs an evening. This tool checks the script the way an editor would, instantly and the same way every time.

It came out of running a real fact-Shorts channel: the first drafts kept failing on the same things (a slow opener, hedged facts, an ask for a follow before any value).

## What it checks

| Area | Rules |
| --- | --- |
| **Hook** (30% of score) | throat-clearing openers ("hey guys", "today we"), hook longer than about 3 s, no number, question, name or tension word, no concrete number in the first two lines |
| **Pacing** | estimated spoken length (2.6 words per second, measured on a real narrated Short), too long (over 45 s soft, 58 s hard), too short (under 12 s) |
| **Clarity** | sentences too long for one breath, filler words, numbers that are hard to hear ("1420405751.768"), links and symbols that will not survive a voiceover, reading grade level |
| **Trust** | hedges ("maybe", "some say"), unnamed authorities ("scientists say"), absolute claims ("100%", "everyone knows"), empty hype ("shocking") |
| **Retention** | follow ask too early, cliche asks, no closing ask, no open loop, a word repeated 4 or more times |

Each finding is anchored to the exact characters in your script, so the web app underlines them in place and the CLI quotes them.

## Web app

Open `docs/index.html` in any browser (no build step, no server), or use the hosted demo above.

- Live score ring and five category bars
- Script underlined by severity, click a finding to jump to it
- Pacing map: every sentence placed on a 0 to 45 s timeline, with the first 3 s hook zone shaded
- **Copy AI rewrite prompt**: builds a ready prompt with your script and the problems found, to paste into any chat model. The tool itself makes no API calls and needs no key.
- Drafts are saved in your browser only (localStorage)

![A clean script scoring 100](assets/strong-draft.png)

## Command line

```bash
node bin/shorts-linter.js examples/weak-draft.txt          # colored report
node bin/shorts-linter.js script.txt --json                # machine-readable
node bin/shorts-linter.js script.txt --md                  # markdown report
node bin/shorts-linter.js script.txt --prompt              # AI rewrite prompt
cat script.txt | node bin/shorts-linter.js - --min=75      # exit code 1 if score < 75
```

`--min` makes it usable as a git pre-commit hook or CI step for a repo of scripts.

## Use it as a library

```js
const { lint } = require("./docs/linter.js");
const result = lint("In 1977, a radio telescope in Ohio heard a signal from deep space. ...");
console.log(result.score, result.categories, result.findings[0]);
```

`lint()` returns `{ score, grade, stats, categories, findings, beats }`. The same file runs in the browser and in Node, with zero dependencies.

## Tests

```bash
npm test      # Node 18+, uses the built-in test runner
```

18 tests cover the sentence splitter (decimals, offsets), each rule family, scoring bounds, timeline order and the CLI (stdin, `--json`, `--min`).

## Mobile

![Mobile layout](assets/mobile.png)

## Limits, honestly

- The checks are rules of thumb from short-form video, not a retention model. A 100 means "no known problems", not "will go viral".
- Spoken length is an estimate (2.6 words per second). Slow narrators and long pauses will run longer.
- English only. Syllable counting for the grade level is a heuristic.

## License

MIT
