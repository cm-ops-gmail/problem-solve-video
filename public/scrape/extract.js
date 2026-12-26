/* Reel Studio's reading layer over the MCQ scraper: every problem of a .docx or of pasted text, as
 *   { kind: "mcq" | "cq" | "math", chapter, board, title, image, options, optionImages, answer, solution, parts } */
(function (root) {
  "use strict";
  root.MCQ_WRAP_MATH = true;
  const LETTERS = ["ক", "খ", "গ", "ঘ"];
  const BN = "০১২৩৪৫৬৭৮৯";
  const ASKS = /[?？]|কাকে বলে|(^|\s)(কী|কি|কেন|কত|কোন|কোথায়|কখন|কীভাবে|কয়টি|কে)(\s|$|[?।,-])|কর[োো]?\s*[।:]?\s*$|কর[োো]?\s*[।,]|লেখো|লিখ|ব্যাখ্যা|বিশ্লেষণ|বর্ণনা|নির্ণয়|প্রমাণ|দেখাও|যাচাই|মূল্যায়ন|আলোচনা|সমাধান কর|মান বের|তুলনা|পার্থক্য|আঁক|অঙ্কন|বের কর|\b(find|show|prove|solve|evaluate|calculate|determine|what|why|how|which|simplify|express|write|draw|if)\b/i;
  const NUM = "([০-৯0-9]{1,3})";
  const NUMBERED = new RegExp(`^\\s*${NUM}\\s*[।.):ঃ]\\s*(?=\\S)`);
  const NAMED = new RegExp(`^\\s*(?:প্রশ্ন|সমস্যা|উদাহরণ|গাণিতিক\\s*সমস্যা|problem|question|example|q)\\s*(?:নং)?\\s*[-–.:#]?\\s*(?:${NUM}\\s*(?:নং)?\\s*[।.):ঃ–-]+|[:ঃ])\\s*`, "i");
  const SOLUTION = /^\s*(সমাধান|সমধান|উত্তর|solution|answer|ans|proof|প্রমাণ)\s*(?:[:：ঃ।.\-–]+\s*|$)/i;
  const SOLUTION_OF = new RegExp(`^\\s*${NUM}\\s*নং\\s*(?:সৃজনশীল\\s*)?প্রশ্নের\\s*(?:উত্তর|সমাধান)\\s*[:ঃ]?\\s*$`);
  const EXPLAIN = /^\s*(ব্যাখ্যা|explanation)\s*[:：ঃ-]/i;
  const PART = /^\s*\(?\s*([কখগঘঙচছজঝ])\s*\)\s*/;
  const LABELS = [..."কখগঘঙচছজঝ"];
  const BANNER = /প্রশ্নোত্তর|বহুনির্বাচনি|বহুনির্বাচনী|সৃজনশীল\s*প্রশ্ন|সংক্ষিপ্ত(-উত্তর)?\s*প্রশ্ন|সমাধান তোমরা|স্ক্যান কর|^\s*(mcq|cq|class work|home work)\b/i;
  const TOPIC = /^\s*(টাইপ|পাঠ|অনুশীলনী|অধ্যায়|পরিচ্ছেদ|নোট|টপিক|ধাপ|বিষয়বস্তু)\s*[-–:]?\s*[০-৯0-9]/;
  const SHARED = /(নিচের|প্রদত্ত|উপরের).{0,60}প্রশ্নের\s*উত্তর\s*দাও/;
  const toInt = (s) => parseInt([...String(s || "")].map((c) => (BN.includes(c) ? BN.indexOf(c) : c)).join(""), 10) || 0;
  const key = (t) => (t || "").normalize("NFC").replace(/[\s$।.,:;?!()\[\]{}\\–-]/g, "");
  const asks = (t) => ASKS.test((t || "").normalize("NFC").trim());
  const sameParts = (parts, subs) => { const both = parts.filter((p) => subs[p.letter]); return both.length >= 2 && both.filter((p) => key(p.text).slice(0, 30) === key(subs[p.letter]).slice(0, 30)).length >= both.length - 1; };
  const isCQ = (q) => {
    const o = LETTERS.map((l) => q.options[l]).filter(Boolean);
    return !q.answer && o.length >= 3 && o.filter(asks).length >= Math.ceil(o.length * 0.6);
  };
  // long-division and factor-tree drawings arrive as loose numbers, one per line: they say nothing without the drawing
  const LOOSE = /^[\d০-৯\s.,/\\|_\u200b-]*$/;
  const tidy = (given) => { const lines = given.flatMap((l) => l.split("\v")), kept = lines.map((l) => l.replace(/\\s\b/g, "").replace(/[\u200b\u00a0]/g, " ").trim()).filter((l) => l && !LOOSE.test(l) && !(l.length < 26 && /^[\d০-৯]+(?:[.,][\d০-৯]+)?(?:\s+[\d০-৯.,]+)+$/.test(l))); const all = lines.map((l) => l.trim()).filter(Boolean); return kept.length || all.length > 2 ? kept : all; }; // an answer may be nothing but a number

  const glued = (t) => {
    const m = /^(.+?)\(?\s*ক\s*\)\s*(.+?)\s*\(?\s*খ\s*\)\s*(.+?)\s*\(?\s*গ\s*\)\s*(.+?)\s*\(?\s*ঘ\s*\)\s*(.+)$/s.exec(t); if (!m) return null;
    const o = m.slice(2, 6).map((x) => x.replace(/\s+/g, " ").trim()); if (o.some((x) => x.length > 90) || o.filter(asks).length > 1) return null;
    return { title: m[1].trim(), options: Object.fromEntries(LETTERS.map((l, i) => [l, o[i]])) };
  };

  const above = (n, name) => { for (let x = n && n.parentNode; x; x = x.parentNode) if (x.localName === name) return x; return null; };
  // Everything that is written as "number, question, (parts), solution": worked examples, exercises, short questions, creative questions.
  // In a book the next topic often follows an answer with nothing but its own heading between them: that is not part of the answer
  function ownAnswer(sol) {
    const flat = (l) => l.replace(/\u0003\d+/g, ""), i = sol.findIndex((l, k) => k > 2 && flat(l).length > 8 && flat(l).length <= 70 && !/[।=$|:ঃ,?•\v]|[.;]$/.test(l) && !/^\s*[(\d০-৯]/.test(l) && (sol[k + 1] || "").length > 90 && sol.slice(k + 1).join("").length > 700);
    return i < 0 ? sol : sol.slice(0, i);
  }
  function structured(pars, splitBoard, picRe) {
    const textOf = new Map(pars.map((x) => [x.el, x.raw])), usedRow = new Set();
    const L = pars.map((par) => ({ par, tr: above(par.el, "tr"), pics: [...par.raw.matchAll(picRe)].map((m) => parseInt(m[1], 10)), t: par.raw.replace(picRe, "").normalize("NFC").trim() }));
    const out = [], byNum = (n) => [...out].reverse().find((q) => q.num === n && q.parts.length >= 2 && !q.parts.some((p) => p.sol.length));
    let cur = null, part = null, mode = "stem"; // stem | part | sol
    const put = (...x) => (part ? part.sol : cur.sol).push(...x), figs = (pics) => pics.map((n) => "\u0003" + n);
    // a row of a table inside a solution stays a row: "| জারণ | বিজারণ |"
    const rowOf = (tr) => {
      const cells = [...tr.children].filter((c) => c.localName === "tc").map((c) => [...c.getElementsByTagName("*")].filter((x) => x.localName === "p" && textOf.has(x)).map((x) => textOf.get(x).replace(/\v/g, " ").trim()).filter(Boolean).join(" "));
      if (cells.length < 2 || cells.length > 5 || cells.filter(Boolean).length < 2 || cells.join("").length > 420) return "";
      if (cells.some((c) => { picRe.lastIndex = 0; const pic = picRe.test(c); picRe.lastIndex = 0; return pic || SOLUTION.test(c) || /^\(?\s*[কখগঘ]\s*\)/.test(c) || (NUMBERED.test(c) && asks(c)) || /\|/.test(c.replace(/\$[^$]*\$/g, "")); })) return "";
      return `| ${cells.map((c) => c || " ").join(" | ")} |`;
    };
    // a number inside a solution is a new problem only when a question or a solution of its own follows
    const opens = (i, rest, n) => {
      if (!cur || mode !== "sol") return true;
      if (asks(rest) && rest.length > 8) return true;
      if (n !== cur.num + 1) return false;
      for (let j = i + 1, seen = 0; j < L.length && seen < 8; j++) { const u = L[j].t; if (!u) continue; seen++; if (NUMBERED.test(u)) return false; if (SOLUTION.test(u) || /\(\s*ক\s*\)/.test(u)) return true; }
      return false;
    };
    const start = (par, num, rest, pics) => { const [t, b] = splitBoard(par, rest); cur = { num, chapter: par.chapter || "", board: b || "", stem: t.trim() ? [t.trim()] : [], parts: [], sol: [], pics, solPics: [], mcq: false, tail: 0, tbl: above(par.el, "tbl") }; part = null; mode = "stem"; out.push(cur); };
    L.forEach(({ par, pics, t, tr }, i) => {
      if (tr && usedRow.has(tr)) return;
      if (tr && cur && mode === "sol" && above(tr, "tbl") !== cur.tbl) { const row = rowOf(tr); if (row) { usedRow.add(tr); put(row); return; } }
      if (/^(heading|title)/i.test(par.style)) { cur = null; return; }
      if (!t) { if (cur && mode === "sol") put(...figs(pics)); else if (cur) cur.pics.push(...pics); return; }
      if (TOPIC.test(t) && t.length < 90 || (t.length <= 70 && BANNER.test(t) && !NUMBERED.test(t) && !NAMED.test(t))) { cur = null; return; }
      if (SHARED.test(t)) { cur = null; return; }
      const of = SOLUTION_OF.exec(t);
      if (of) { cur = byNum(toInt(of[1])) || null; part = null; mode = "sol"; return; }
      const named = NAMED.exec(t);
      if (named) { const rest = t.slice(named[0].length); if (!rest) { cur = null; return; } if (named[1] || asks(rest)) { start(par, toInt(named[1]), rest, pics); return; } }
      const sol = SOLUTION.exec(t);
      if (sol && cur) {
        const rest = t.slice(sol[0].length).trim();
        if (/^\(?\s*[কখগঘ]\s*\)?\s*$/.test(rest)) { cur.mcq = true; mode = "sol"; return; }
        mode = "sol";
        // after all the parts, one "সমাধান:" covers them all; right after a part it is that part's own
        const last = cur.parts[cur.parts.length - 1], next = L.slice(i + 1, i + 3).map((x) => PART.exec(x.t)).find(Boolean);
        cur.group = cur.parts.length > 1 && !cur.parts.some((p) => p.sol.length) && ((PART.exec(rest) || next || [])[1] === "ক");
        part = cur.group ? null : last || null;
        const m = cur.group && PART.exec(rest); if (m) { part = cur.parts.find((p) => p.letter === m[1]) || null; if (part) part.sol.push(rest.slice(m[0].length), ...figs(pics)); return; }
        if (rest) put(rest); put(...figs(pics)); return;
      }
      const n = !sol && NUMBERED.exec(t);
      if (n && opens(i, t.slice(n[0].length), toInt(n[1]))) {
        start(par, toInt(n[1]), t.slice(n[0].length), pics);
        const m = PART.exec(cur.stem[0] || ""); if (m) { part = { letter: m[1], text: cur.stem[0].slice(m[0].length), sol: [] }; cur.stem = []; cur.parts.push(part); mode = "part"; }
        return;
      }
      if (!cur) return;
      if (mode !== "sol") cur.pics.push(...pics);
      if (EXPLAIN.test(t) && cur.mcq) { mode = "sol"; return; }
      const p = PART.exec(t);
      if (p) {
        const rest = t.slice(p[0].length).trim();
        if (/\(\s*[খগঘঙ]\s*\)/.test(rest)) { if (mode !== "sol") cur.mcq = true; if (mode !== "sol") return; }
        if (mode === "sol" && cur.parts.length && cur.group) { const q = cur.parts.find((x) => x.letter === p[1]); if (q) { part = q; if (rest) part.sol.push(rest); part.sol.push(...figs(pics)); return; } }
        const want = LABELS[cur.parts.length];
        if (p[1] === want && !cur.group && (mode !== "sol" || cur.parts.length)) { part = { letter: p[1], text: rest, sol: [] }; cur.parts.push(part); mode = "part"; return; }
      }
      if (mode === "sol") { put((par.list && !/^[•\d০-৯(]/.test(t) ? "• " : "") + t, ...figs(pics)); return; }
      if (mode === "part") { if (part.text && asks(part.text)) { cur.tail++; if (cur.tail > 2) cur = null; return; } part.text = (part.text + " " + t).trim(); return; }
      const [line, b] = splitBoard(par, t); cur.board = cur.board || b; if (line.trim()) cur.stem.push(line.trim());
    });
    return out;
  }

  // the question ends where it asks; what a book prints after that (the next topic, notes) is not part of it unless a solution proves it is
  function askedPart(lines, solved) {
    const i = lines.findIndex((l) => asks(l)); if (i < 0 || solved) return lines.slice(0, solved ? 12 : 6);
    return lines.slice(0, i + 1);
  }

  async function collect({ typed, body, rels, styleNames, chapterOf, zip, encode, progress }) {
    const list = [];
    const draw = async (registry, idxs) => {
      if (!encode || !idxs || !idxs.length) return "";
      try {
        return await encode(idxs.map((i) => (registry[i].group
          ? { group: registry[i].group, rels: registry[i].rels, getBytes: async (t) => zip.file(t).async("uint8array") }
          : registry[i].table ? { table: registry[i].table }
          : { crop: registry[i].crop, getBytes: async () => zip.file(registry[i].target).async("uint8array") })));
      } catch (e) { console.warn("picture skipped", e); return ""; }
    };

    progress("MCQ খুঁজছি…");
    const P = root.MCQParser.internals, seen = new Set(), sig = (t) => key(t).slice(0, 60);
    const m = root.MCQParser.parse(body, rels, styleNames, chapterOf), mcqs = [], cqs = [];
    for (const q of m.mcqs) {
      for (const l of Object.keys(q.options)) q.options[l] = (q.options[l] || "").replace(/\s*(উত্তর|সঠিক উত্তর)\s*[:：ঃ].*$/s, "").trim();
      const th = /^(.*?)\s*\(\s*থ\s*\)\s*(.+)$/s.exec(q.options["ক"] || ""); if (th && !q.options["খ"]) { q.options["ক"] = th[1].trim(); q.options["খ"] = th[2].trim(); } // "(থ)" typed for "(খ)"
      const texts = Object.values(q.options).filter(Boolean);
      if (isCQ(q)) { cqs.push({ loose: true, q }); continue; }
      if (texts.some((t) => /সমাধান\s*[:ঃ]|সমধান\s*[:ঃ]/.test(t)) || (!q.answer && texts.length && texts.reduce((n, t) => n + t.length, 0) > 700)) continue; // a worked exercise, read below
      mcqs.push(q); seen.add(sig(q.title));
    }

    progress("CQ খুঁজছি…");
    const reg = [], s = root.SQParser.parse(body, rels, styleNames, chapterOf, reg), found = [];
    for (const c of s.cqs || []) {
      const parts = LETTERS.filter((l) => c.subs[l]).map((l) => ({ letter: l, text: c.subs[l], answer: tidy((c.answers[l] || "").split("\n")).join("\n") }));
      if (parts.length < 2 || parts.filter((p) => asks(p.text)).length < Math.ceil(parts.length / 2)) continue; // two MCQs run together are no CQ
      found.push({ kind: "cq", num: c.num, chapter: c.chapter, board: c.board, title: c.stem, pics: c.images, reg, parts });
    }
    for (const { q } of cqs) {
      const parts = LETTERS.filter((l) => q.options[l]).map((l) => ({ letter: l, text: q.options[l], answer: "" }));
      if (!found.some((c) => sameParts(parts, Object.fromEntries(c.parts.map((p) => [p.letter, p.text]))))) found.push({ kind: "cq", num: q.num, chapter: q.chapter, board: q.board, title: q.title, pics: q.questionImages, reg: m.registry, parts, weak: true });
    }

    progress("অন্য সমস্যা খুঁজছি…");
    const preg = [], pars = [], secs = [], heads = []; let sec = 0;
    const walk = (it) => { if (it.table) it.paras.forEach(walk); else if (it.p) { const i = P.paragraphInfo(it.p, rels, preg, styleNames); i.sec = sec; i.el = it.p; i.list = !!P.kid(P.kid(it.p, "pPr", P.W), "numPr", P.W); pars.push(i); const sp = P.kid(P.kid(it.p, "pPr", P.W), "sectPr", P.W); if (sp) secs[sec++] = sp; } };
    for (const it of P.iterBlocks(body)) walk(it);
    secs[sec] = P.kid(body, "sectPr", P.W); for (let i = 0, last = ""; i <= sec; i++) heads[i] = last = (chapterOf && secs[i] ? chapterOf(secs[i]) : "") || last;
    for (const p of pars) p.chapter = heads[p.sec] || "";
    const maths = [];
    for (const q of structured(pars, P.splitBoard, P.IMG_RE_G)) {
      if (!typed) { q.sol = ownAnswer(q.sol); for (const p of q.parts) p.sol = ownAnswer(p.sol); }
      if (q.mcq) continue;
      const stem = q.stem.join("\n"), own = q.parts.filter((p) => p.sol.length), solved = q.sol.length > 0 || own.length > 0;
      const base = { num: q.num, chapter: q.chapter, board: q.board, reg: preg, pics: q.pics };
      if (q.parts.length >= 2 && (q.group || !own.length) && q.parts.filter((p) => asks(p.text)).length >= Math.ceil(q.parts.length / 2) && stem) { // a creative question
        const parts = q.parts.map((p) => ({ letter: p.letter, text: p.text, answer: tidy(p.sol).join("\n") })), subs = Object.fromEntries(parts.map((p) => [p.letter, p.text]));
        const twin = found.findIndex((c) => sameParts(c.parts, subs) || (key(c.title).slice(0, 40) === key(stem).slice(0, 40) && key(stem).length > 12)), good = parts.filter((p) => p.answer).length;
        if (twin < 0) { if (parts.length >= 3) found.push({ ...base, kind: "cq", title: stem, parts }); }
        else if (found[twin].weak || good > found[twin].parts.filter((p) => p.answer).length || (good === found[twin].parts.filter((p) => p.answer).length && parts.some((p) => /\u0003|^\|/m.test(p.answer)))) found[twin] = { ...base, chapter: q.chapter || found[twin].chapter, kind: "cq", title: stem, parts };
        continue;
      }
      if (own.length && !q.group) { // an exercise with a solution under every part: each part is a problem of its own
        for (const p of q.parts) maths.push({ ...base, title: [stem, `(${p.letter}) ${p.text}`].filter(Boolean).join("\n"), solution: tidy(p.sol).join("\n"), pics: [], asked: true });
        continue;
      }
      const lines = askedPart(q.stem, solved), all = q.parts.length ? [...lines, ...q.parts.map((p) => `(${p.letter}) ${p.text}`)] : lines, title = all.join("\n");
      maths.push({ ...base, title, solution: tidy([...q.sol, ...q.parts.flatMap((p) => (p.sol.length ? [`(${p.letter})`, ...p.sol] : []))]).join("\n"), pics: solved || lines.length === q.stem.length ? q.pics : q.pics.slice(0, 1), asked: asks(title) });
    }

    const figures = async (q, reg) => { // "\u000312" -> "[ছবি ১]"
      const out = [], swap = async (t) => { let s = t || ""; for (const m of [...s.matchAll(/\u0003(\d+)/g)]) { const u = await draw(reg, [+m[1]]); if (u) out.push(u); s = s.replace(m[0], u ? `[ছবি ${[...String(out.length)].map((d) => BN[d]).join("")}]` : ""); } return s.replace(/\n{2,}/g, "\n").trim(); };
      if (q.solution) q.solution = await swap(q.solution); for (const p of q.parts || []) p.answer = await swap(p.answer); if (out.length) q.figures = out; return q;
    };
    // put together: MCQs, creative questions, then the rest without repeats and without the notes between questions
    for (const q of mcqs) {
      const optionImages = {};
      for (const [l, idxs] of Object.entries(q.optionImages)) optionImages[l] = await draw(m.registry, idxs);
      list.push({ kind: "mcq", num: q.num, chapter: q.chapter, board: q.board, title: q.title, image: await draw(m.registry, q.questionImages), options: Object.assign({}, q.options), optionImages, answer: q.answer || "", solution: tidy((q.explanation || "").split("\n")).join("\n") });
    }
    for (const c of found) { list.push(await figures({ kind: "cq", num: c.num, chapter: c.chapter, board: c.board, title: c.title, image: await draw(c.reg, c.pics), parts: c.parts, solution: "" }, c.reg)); seen.add(sig(c.title)); for (const p of c.parts) seen.add(sig(p.text)); }
    for (const q of maths) {
      const run = glued(q.title); // four options typed in one line, often with nothing between them
      if (run) {
        if (seen.has(sig(run.title))) continue;
        seen.add(sig(run.title)); list.push({ kind: "mcq", num: q.num, chapter: q.chapter, board: q.board, title: run.title, image: await draw(q.reg, q.pics), options: run.options, optionImages: {}, answer: "", solution: q.solution.replace(/\u0003\d+/g, "") }); continue;
      }
      if (/^আমি\s.*(পারি|পারব|জানি)/s.test(q.title)) continue; // a self-check list
      const k = sig(q.title), words = q.title.replace(/[_.…\s]/g, ""), body2 = key(q.title);
      if (seen.has(k) || words.length < 5) continue;
      if (!q.solution && !q.asked) continue;                       // a heading or a note, not a question
      if (/_{4,}|\.{6,}|…{3,}/.test(q.title) && !q.solution) continue; // a blank to fill in
      if (q.solution && !q.asked && !/[=<>≤≥]/.test(q.title) && body2.length > 160) continue;
      seen.add(k); list.push(await figures({ kind: "math", num: q.num, chapter: q.chapter, board: q.board, title: q.title, image: await draw(q.reg, q.pics), solution: q.solution }, q.reg));
    }
    // Word's formula converter leaves a stray backslash before the closing $, which breaks the formula
    const fix = (t) => (typeof t === "string" ? t.replace(/[ \t]*\v[ \t]*/g, "\n").replace(/(?<=[\s\d০-৯)$])´(?=[\s\d০-৯($])/g, "×").replace(/(?<!\\)(?:\\\s*)+\$/g, "$").replace(/\$([^$]*)\$/g, (m, x) => (x.trim() ? m : "")) : t);
    for (const q of list) { q.title = fix(q.title); q.solution = fix(q.solution); for (const l in q.options || {}) q.options[l] = fix(q.options[l]).replace(/\n/g, " "); for (const p of q.parts || []) { p.text = fix(p.text); p.answer = fix(p.answer); } }
    return { problems: list.filter((q) => q.title || q.image) };
  }

  // pasted text is laid out as Word paragraphs, so it goes through exactly the same parser
  async function fromText(text) {
    const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const xml = `<w:document xmlns:w="${W}"><w:body>${text.replace(/\r/g, "").replace(/\\\(|\\\)|\$\$/g, "$").split("\n")
      .map((l) => `<w:p><w:r><w:t xml:space="preserve">${esc(l)}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`;
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    return collect({ typed: true, body: doc.getElementsByTagNameNS(W, "body")[0], rels: {}, styleNames: {}, chapterOf: null, zip: null, encode: null, progress() {} });
  }
  const fromDocx = (data, onProgress) => root.MCQCore.extract(data, { kind: "all", encode: root.MCQImages.encode, onProgress });
  root.ReelExtract = { collect, fromText, fromDocx };
})(window);
