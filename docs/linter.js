/*
 * shorts-linter engine. Zero dependencies. Runs in the browser and in Node.
 * lint(text, options) -> { score, grade, stats, categories, findings, beats }
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ShortsLinter = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WORDS_PER_SECOND = 2.6; // measured on a real narrated Short (about 115 words in 43 s with pauses)

  var HEDGES = ["maybe", "perhaps", "probably", "possibly", "kind of", "sort of", "i think", "i guess",
    "some people say", "some say", "many believe", "it is said", "it's said", "apparently", "allegedly",
    "supposedly", "might be", "could be", "i believe", "they say"];
  var AUTHORITY = ["scientists say", "studies show", "experts say", "researchers found", "research shows",
    "doctors say", "science says", "study found", "studies say", "experts agree"];
  var ABSOLUTES = ["100%", "guaranteed", "everyone knows", "nobody can", "always works", "never fails",
    "best ever", "greatest of all time", "worst ever", "proven", "the only way", "everybody"];
  var HYPE = ["shocking", "mind-blowing", "mind blowing", "insane", "unbelievable", "you won't believe",
    "you wont believe", "game changer", "game-changer", "life-changing", "life changing", "jaw-dropping"];
  var FILLER = ["basically", "actually", "literally", "really", "very", "just", "honestly", "totally",
    "you know", "obviously", "simply"];
  var HOOK_OPENERS_BAD = ["hey guys", "hey everyone", "hi guys", "hello everyone", "welcome back", "welcome to",
    "today we", "today i", "in this video", "in this short", "so,", "so ", "um", "uh", "okay so", "ok so",
    "what's up", "whats up", "before we start", "before we begin", "let me tell you"];
  var HOOK_SIGNALS = ["never", "nobody", "no one", "secret", "why", "how", "what if", "hidden", "banned",
    "lost", "mystery", "only", "first", "last", "impossible", "wrong", "stop", "truth", "myth", "you"];
  var CTA_WORDS = ["follow", "subscribe", "comment", "share", "like", "save this", "tell me", "let me know", "turn on"];
  var CTA_CLICHE = ["like and subscribe", "smash that", "hit the bell", "don't forget to", "dont forget to"];
  var STOP = ("a an the and or but if then so of to in on at by for with from as is are was were be been being it its " +
    "this that these those i you he she we they them his her our your their my me us do does did not no yes have has had " +
    "will would can could should may might must than there here what which who whom whose when where why how about into " +
    "over under again very just also more most some any each other such only own same too").split(" ");

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function phraseRegex(list) {
    var parts = list.map(esc).sort(function (a, b) { return b.length - a.length; });
    return new RegExp("(^|[^a-z0-9'])(" + parts.join("|") + ")(?=$|[^a-z0-9'])", "gi");
  }
  var RX = {
    hedge: phraseRegex(HEDGES), authority: phraseRegex(AUTHORITY), absolute: phraseRegex(ABSOLUTES),
    hype: phraseRegex(HYPE), filler: phraseRegex(FILLER), cliche: phraseRegex(CTA_CLICHE)
  };

  function matchAll(rx, text) {
    var out = [], m; rx.lastIndex = 0;
    while ((m = rx.exec(text))) {
      var start = m.index + m[1].length;
      out.push({ start: start, end: start + m[2].length, text: m[2] });
      if (m.index === rx.lastIndex) rx.lastIndex++;
    }
    return out;
  }

  function countSyllables(word) {
    word = word.toLowerCase().replace(/[^a-z]/g, "");
    if (!word) return 0;
    if (word.length <= 3) return 1;
    word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
    var m = word.match(/[aeiouy]{1,2}/g);
    return m ? m.length : 1;
  }

  function splitSentences(text) {
    var out = [], re = /[.!?]+["')\]]*(?=\s|$)|\n/g, m, from = 0;
    function push(to) {
      var raw = text.slice(from, to), t = raw.trim();
      if (t) { var lead = raw.length - raw.replace(/^\s+/, "").length; out.push({ text: t, start: from + lead, end: from + lead + t.length }); }
      from = to;
    }
    while ((m = re.exec(text))) push(m.index + m[0].length);
    push(text.length);
    return out;
  }

  function wordsOf(text) {
    var out = [], re = /[A-Za-z0-9](?:[A-Za-z0-9'’\-.,%]*[A-Za-z0-9%])?/g, m;
    while ((m = re.exec(text))) out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
    return out;
  }

  function lint(text, options) {
    options = options || {};
    var targetMax = options.maxSeconds || 45;
    text = String(text || "");
    var findings = [];
    function add(f) { findings.push(f); }

    var sentences = splitSentences(text);
    var words = wordsOf(text);
    var wc = words.length;
    var seconds = wc / WORDS_PER_SECOND + Math.max(0, sentences.length - 1) * 0.25;
    var syll = 0;
    words.forEach(function (w) { syll += countSyllables(w.text); });
    var avgLen = sentences.length ? wc / sentences.length : 0;
    var fk = sentences.length && wc ? 0.39 * (wc / sentences.length) + 11.8 * (syll / wc) - 15.59 : 0;

    var stats = {
      words: wc, sentences: sentences.length, seconds: Math.round(seconds * 10) / 10,
      avgSentenceWords: Math.round(avgLen * 10) / 10, gradeLevel: Math.max(0, Math.round(fk * 10) / 10),
      wordsPerSecond: WORDS_PER_SECOND
    };

    if (!wc) return { score: 0, grade: "-", stats: stats, categories: {}, findings: [], beats: [], empty: true };

    // ---- Pacing ----
    if (seconds > 58) add({ rule: "length", cat: "pacing", sev: "error", penalty: 14, start: 0, end: text.length,
      title: "Too long for a Short", msg: "About " + stats.seconds + " s spoken. Over 58 s risks the cutoff and kills retention. Cut about " + Math.ceil((seconds - targetMax) * WORDS_PER_SECOND) + " words." });
    else if (seconds > targetMax) add({ rule: "length", cat: "pacing", sev: "warn", penalty: 7, start: 0, end: text.length,
      title: "Longer than the sweet spot", msg: "About " + stats.seconds + " s. Fact Shorts hold best at " + targetMax + " s or less. Trim about " + Math.ceil((seconds - targetMax) * WORDS_PER_SECOND) + " words." });
    else if (seconds < 12) add({ rule: "length", cat: "pacing", sev: "warn", penalty: 8, start: 0, end: text.length,
      title: "Very short", msg: "About " + stats.seconds + " s. Under 12 s leaves little to hold the viewer or earn a replay." });

    // ---- Hook ----
    var first = sentences[0];
    var firstWords = wordsOf(first.text);
    var low = first.text.toLowerCase();
    var badOpen = HOOK_OPENERS_BAD.filter(function (p) { return low.indexOf(p) === 0; })[0];
    if (badOpen) add({ rule: "hook-filler", cat: "hook", sev: "error", penalty: 18, start: first.start, end: first.start + badOpen.trim().length,
      title: "Hook starts with throat clearing", msg: "\"" + badOpen.trim() + "\" burns the first second. Start with the strange fact itself." });
    if (firstWords.length > 16) add({ rule: "hook-long", cat: "hook", sev: "warn", penalty: 10, start: first.start, end: first.end,
      title: "Hook is long", msg: firstWords.length + " words. A hook should land in 3 s, about 8 to 12 words." });
    var hookZone = text.slice(first.start, first.end);
    var hasNumber = /\b\d[\d,.]*\b/.test(hookZone);
    var hasSignal = HOOK_SIGNALS.some(function (s) { return new RegExp("(^|[^a-z])" + esc(s) + "([^a-z]|$)", "i").test(hookZone); });
    var hasQuestion = /\?/.test(hookZone);
    var hasName = /[A-Z][a-z]{2,}/.test(hookZone.slice(1).replace(/^[a-z]+\s/, ""));
    if (!(hasNumber || hasSignal || hasQuestion || hasName)) add({ rule: "hook-weak", cat: "hook", sev: "warn", penalty: 12, start: first.start, end: first.end,
      title: "Hook has no pull", msg: "No number, question, name or tension word. Add one concrete surprise, a year, a \"never\", or a question." });
    if (sentences.length > 1) {
      var firstTwo = text.slice(0, sentences[1].end);
      if (!/\d/.test(firstTwo)) add({ rule: "no-specific", cat: "hook", sev: "info", penalty: 3, start: first.start, end: first.end,
        title: "No concrete number up front", msg: "Specifics (years, counts, sizes) make a claim feel real. Try one in the first two lines." });
    }

    // ---- Claims / trust ----
    matchAll(RX.hedge, text).forEach(function (m) { add({ rule: "hedge", cat: "trust", sev: "warn", penalty: 4, start: m.start, end: m.end,
      title: "Hedge word", msg: "\"" + m.text + "\" makes you sound unsure. State the verified fact, or say plainly that nobody knows." }); });
    matchAll(RX.authority, text).forEach(function (m) { add({ rule: "authority", cat: "trust", sev: "warn", penalty: 6, start: m.start, end: m.end,
      title: "Unnamed authority", msg: "\"" + m.text + "\" with no name. Say who: the institute, the year, the journal." }); });
    matchAll(RX.absolute, text).forEach(function (m) { add({ rule: "absolute", cat: "trust", sev: "warn", penalty: 6, start: m.start, end: m.end,
      title: "Absolute claim", msg: "\"" + m.text + "\" is easy to disprove in the comments. Use the exact number or scope instead." }); });
    matchAll(RX.hype, text).forEach(function (m) { add({ rule: "hype", cat: "trust", sev: "info", penalty: 3, start: m.start, end: m.end,
      title: "Empty hype", msg: "\"" + m.text + "\" tells instead of shows. Let the fact do the work." }); });

    // ---- Clarity ----
    sentences.forEach(function (s) {
      var n = wordsOf(s.text).length;
      if (n > 22) add({ rule: "long-sentence", cat: "clarity", sev: "warn", penalty: 5, start: s.start, end: s.end,
        title: "Too long for one breath", msg: n + " words. Split it. Spoken sentences work best at 8 to 16 words." });
    });
    matchAll(RX.filler, text).slice(0, 12).forEach(function (m) { add({ rule: "filler", cat: "clarity", sev: "info", penalty: 1.5, start: m.start, end: m.end,
      title: "Filler word", msg: "\"" + m.text + "\" can usually be cut with no loss." }); });
    var bigNum = /\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\b\d{5,}(?:\.\d+)?\b|\b\d+\.\d{3,}\b/g, bm;
    while ((bm = bigNum.exec(text))) add({ rule: "hard-number", cat: "clarity", sev: "info", penalty: 2, start: bm.index, end: bm.index + bm[0].length,
      title: "Hard number to hear", msg: "\"" + bm[0] + "\" is long to say and hard to follow. Round it, like \"about 1.4 billion\"." });
    var sym = /https?:\/\/\S+|#\w+|[<>{}\[\]@*_=]|\([^)]*\)/g, sm;
    while ((sm = sym.exec(text))) add({ rule: "not-spoken", cat: "clarity", sev: "info", penalty: 1.5, start: sm.index, end: sm.index + sm[0].length,
      title: "Won't survive voiceover", msg: "Links, hashtags, brackets and symbols read badly aloud. Move them to the description." });
    if (stats.gradeLevel > 9.5) add({ rule: "grade", cat: "clarity", sev: "warn", penalty: 6, start: 0, end: text.length,
      title: "Reading level is high", msg: "Grade " + stats.gradeLevel + ". Shorts do best at grade 6 to 8. Use shorter words and sentences." });

    // ---- Retention ----
    var counts = {};
    words.forEach(function (w) { var k = w.text.toLowerCase().replace(/[^a-z']/g, ""); if (k.length > 3 && STOP.indexOf(k) < 0) counts[k] = (counts[k] || 0) + 1; });
    Object.keys(counts).forEach(function (k) {
      if (counts[k] >= 4) {
        var re = new RegExp("\\b" + esc(k) + "\\b", "gi"), mm, hit = null;
        while ((mm = re.exec(text))) hit = mm;
        if (hit) add({ rule: "repeat", cat: "retention", sev: "info", penalty: 3, start: hit.index, end: hit.index + hit[0].length,
          title: "Word repeated " + counts[k] + " times", msg: "\"" + k + "\" keeps coming back. Vary it or cut a few." });
      }
    });
    var lastIdx = sentences.length - 1, last = sentences[lastIdx];
    var lastLow = last.text.toLowerCase();
    var hasCTA = CTA_WORDS.some(function (w) { return lastLow.indexOf(w) >= 0; });
    var earlyCTA = lastIdx > 0 && sentences.slice(0, Math.min(2, lastIdx)).some(function (s) { return /\b(follow|subscribe)\b/i.test(s.text); });
    if (earlyCTA) add({ rule: "early-cta", cat: "retention", sev: "warn", penalty: 8, start: sentences[0].start, end: sentences[Math.min(1, lastIdx)].end,
      title: "Ask comes too early", msg: "Asking for a follow before delivering value reads as a scroll cue. Put it at the end." });
    matchAll(RX.cliche, text).forEach(function (m) { add({ rule: "cta-cliche", cat: "retention", sev: "info", penalty: 2, start: m.start, end: m.end,
      title: "Cliche call to action", msg: "\"" + m.text + "\" is what every channel says. Give a reason to follow instead." }); });
    if (!hasCTA) add({ rule: "no-cta", cat: "retention", sev: "info", penalty: 4, start: last.start, end: last.end,
      title: "No closing ask", msg: "Nothing tells the viewer what to do next. A one-line reason to follow lifts subscribers per view." });
    if (sentences.length >= 3 && !/\?/.test(text) && !/nobody|never|still|unknown|unexplained|mystery|secret/i.test(text))
      add({ rule: "no-loop", cat: "retention", sev: "info", penalty: 3, start: 0, end: sentences[0].end,
        title: "No open loop", msg: "Nothing makes people wait for the answer. Pose a question early and pay it off late." });

    // ---- Score ----
    var cats = { hook: 100, pacing: 100, clarity: 100, trust: 100, retention: 100 };
    findings.forEach(function (f) { cats[f.cat] = Math.max(0, cats[f.cat] - f.penalty * (f.cat === "hook" ? 2.2 : 3)); });
    var weights = { hook: 0.3, pacing: 0.2, clarity: 0.2, trust: 0.15, retention: 0.15 };
    var score = 0;
    Object.keys(cats).forEach(function (c) { cats[c] = Math.round(cats[c]); score += cats[c] * weights[c]; });
    score = Math.max(0, Math.min(100, Math.round(score)));
    var grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "F";

    // ---- Beats timeline ----
    var t = 0, beats = sentences.map(function (s, i) {
      var n = wordsOf(s.text).length, dur = n / WORDS_PER_SECOND + 0.25;
      var b = { index: i, text: s.text, start: s.start, end: s.end, t0: Math.round(t * 10) / 10, t1: Math.round((t + dur) * 10) / 10, words: n, kind: i === 0 ? "hook" : i === lastIdx ? "close" : "body" };
      t += dur; return b;
    });

    findings.sort(function (a, b) { return a.start - b.start || a.end - b.end; });
    findings.forEach(function (f, i) { f.id = i; });
    return { score: score, grade: grade, stats: stats, categories: cats, findings: findings, beats: beats, empty: false };
  }

  function toMarkdown(result, title) {
    var L = ["# Script report" + (title ? ": " + title : ""), "",
      "**Score " + result.score + "/100 (" + result.grade + ")**, about " + result.stats.seconds + " s, " + result.stats.words + " words, grade " + result.stats.gradeLevel, ""];
    Object.keys(result.categories).forEach(function (c) { L.push("- " + c + ": " + result.categories[c]); });
    L.push("");
    result.findings.forEach(function (f) { L.push("- [" + f.sev + "] " + f.title + ": " + f.msg); });
    return L.join("\n");
  }

  function aiPrompt(text, result) {
    var lines = ["Rewrite this YouTube Short script. Keep every verified fact. Keep it under " + Math.round(WORDS_PER_SECOND * 40) + " words, in a spoken style.",
      "Start with a hook of 12 words or fewer. End with a one-line reason to follow.", "", "Script:", text.trim(), "",
      "Problems found by shorts-linter (score " + result.score + "/100):"];
    result.findings.filter(function (f) { return f.sev !== "info"; }).forEach(function (f) {
      lines.push("- " + f.title + ": " + f.msg + " [\"" + text.slice(f.start, Math.min(f.end, f.start + 60)).replace(/\s+/g, " ") + "\"]");
    });
    lines.push("", "Return the new script only, then a short list of what you changed.");
    return lines.join("\n");
  }

  return { lint: lint, toMarkdown: toMarkdown, aiPrompt: aiPrompt, WORDS_PER_SECOND: WORDS_PER_SECOND, splitSentences: splitSentences, countSyllables: countSyllables };
});
