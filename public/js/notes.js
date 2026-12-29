/* Theory answers (science, history, business, language …) as a lesson: plain rules, no internet.
 * Every word that was pasted stays on the page; this only splits it into steps and adds notes.
 *   Notes.prose(text)          is this an answer in words rather than a calculation?
 *   Notes.tell(src, q, opts)   -> { beats, answer }
 *   Notes.tag(sentence, seen)  the sticky note a sentence earns, or "" */
(function (root) {
  "use strict";
  const len = (t) => root.Reel.plainLen(t), bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  // full names, only of things with one settled meaning in a school book
  const FULL = { WHO: "World Health Organization", UNICEF: "United Nations Children's Fund", UNESCO: "UN Educational, Scientific and Cultural Organization", UNDP: "UN Development Programme", FAO: "Food and Agriculture Organization", UNFPA: "UN Population Fund", UNHCR: "UN High Commissioner for Refugees", ILO: "International Labour Organization", IMF: "International Monetary Fund", WTO: "World Trade Organization", SAARC: "South Asian Association for Regional Cooperation", OIC: "Organisation of Islamic Cooperation", ASEAN: "Association of Southeast Asian Nations", GDP: "Gross Domestic Product", GNP: "Gross National Product", GNI: "Gross National Income", NGO: "Non-Governmental Organization", DNA: "Deoxyribonucleic Acid", RNA: "Ribonucleic Acid", ATP: "Adenosine Triphosphate", LED: "Light Emitting Diode", CPU: "Central Processing Unit", RAM: "Random Access Memory", ROM: "Read Only Memory", LAN: "Local Area Network", WAN: "Wide Area Network", HTML: "HyperText Markup Language", ICT: "Information and Communication Technology", CNG: "Compressed Natural Gas", LPG: "Liquefied Petroleum Gas", CFC: "Chlorofluorocarbon", AIDS: "Acquired Immune Deficiency Syndrome", HIV: "Human Immunodeficiency Virus", ইউনেসকো: "UNESCO", ইউনিসেফ: "UNICEF", ইউএনডিপি: "UNDP" };
  const CHEM = { H2O: "পানি", CO2: "কার্বন ডাইঅক্সাইড", CO: "কার্বন মনোক্সাইড", SO2: "সালফার ডাইঅক্সাইড", SO3: "সালফার ট্রাইঅক্সাইড", NO2: "নাইট্রোজেন ডাইঅক্সাইড", NH3: "অ্যামোনিয়া", NaCl: "সোডিয়াম ক্লোরাইড", HCl: "হাইড্রোক্লোরিক এসিড", H2SO4: "সালফিউরিক এসিড", HNO3: "নাইট্রিক এসিড", NaOH: "সোডিয়াম হাইড্রোক্সাইড", CaCO3: "ক্যালসিয়াম কার্বনেট", CaO: "ক্যালসিয়াম অক্সাইড", MgO: "ম্যাগনেসিয়াম অক্সাইড", CaCl2: "ক্যালসিয়াম ক্লোরাইড", MgCl2: "ম্যাগনেসিয়াম ক্লোরাইড", CH4: "মিথেন", C6H12O6: "গ্লুকোজ", CuSO4: "কপার সালফেট", NaHCO3: "সোডিয়াম বাইকার্বনেট", KCl: "পটাশিয়াম ক্লোরাইড", KF: "পটাশিয়াম ফ্লোরাইড", CaS: "ক্যালসিয়াম সালফাইড", AlCl3: "অ্যালুমিনিয়াম ক্লোরাইড", PCl5: "ফসফরাস পেন্টাক্লোরাইড", PCl3: "ফসফরাস ট্রাইক্লোরাইড", H2S: "হাইড্রোজেন সালফাইড", O3: "ওজোন", CCl4: "কার্বন টেট্রাক্লোরাইড", H2O2: "হাইড্রোজেন পারঅক্সাইড" };
  const plain = (t) => t.replace(/[₀-₉]/g, (c) => "₀₁₂₃₄₅₆₇₈₉".indexOf(c)).replace(/\\(?:mathrm|text)\{([^{}]*)\}/g, "$1").replace(/_\{?(\d+)\}?/g, "$1").replace(/[$*{}\\]/g, "");
  const END = /^(?:তাই|সুতরাং|অতএব|এভাবে|পরিশেষে|সবশেষে|মোটকথা|অর্থাৎ|কাজেই|এজন্যই?|therefore|thus|hence|in conclusion|so,)(?=[\s,])/i, STEM = /উদ্দীপক|চিত্রে|চিত্রের|দৃশ্যকল্প|the (?:stem|passage|figure)/i, CAUSE = /(?:^|\s)(?:কারণ|কেননা|যেহেতু|because|since)(?=[\s,:])|কারণেই?(?=[\s,।])/i, EFFECT = /^(?:ফলে|এর ফলে|এতে|as a result)(?=[\s,])/i, EXAMPLE = /যেমন|উদাহরণ|for example|such as|e\.g\./i, TURN = /^(?:অন্যদিকে|অপরদিকে|কিন্তু|তবে|পক্ষান্তরে|however|but|on the other hand)(?=[\s,])/i, DEF = /(?:কে|তাকে|একে|এদেরকে|যাকে)\s+[^।]{2,60}?\s*বলে(?:\s*।|$|\s*\()|বলা হয়\s*।|(?:is called|is known as|is defined as)/i, YEAR = /(?:[১২][০-৯]{3}|\b[12]\d{3}\b)(?:\s*(?:সাল|খ্রি|সন)\S*)?/, PLACE = /সদর\s*দপ্তর|রাজধানী|অবস্থিত/, REACT = /→|⟶|\\(?:x|long)?rightarrow|\\to(?![a-z])/, CONF = /1\s*\$?s\^?\{?[²2]/, NAME = /পূর্ণরূপ|পুরো নাম|stands for/i;

  function tag(s, seen = new Set()) {
    const p = plain(s), once = (k, t) => (seen.has(k) ? "" : (seen.add(k), t)); let m;
    if (!NAME.test(s) && !/United|Organi[sz]ation/.test(s)) for (const w of p.match(/[A-Z]{3,}|ইউনেসকো|ইউনিসেফ|ইউএনডিপি/g) || []) if (FULL[w] && FULL[w].length < 48) { const t = once(FULL[w] in FULL ? FULL[w] : w, `${w} = ${FULL[w]}`); if (t) return t; }
    if (CONF.test(p) || /ইলেকট্রন বিন্যাস/.test(s) && REACT.test(s)) return "ইলেকট্রন বিন্যাস"; if (REACT.test(s) && /[A-Z]/.test(p) && /\+/.test(p)) return "বিক্রিয়া";
    for (const w of p.match(/(?:[A-Z][a-z]?\d*){1,6}/g) || []) if (CHEM[w] && !s.includes(CHEM[w])) { const t = once(w, `$\\mathrm{${w.replace(/(\d+)/g, "_{$1}")}}$ = ${CHEM[w]}`); if (t) return t; }
    if (DEF.test(s)) return "সংজ্ঞা"; if (NAME.test(s)) return "পূর্ণরূপ";
    if ((m = YEAR.exec(s)) && /সাল|খ্রি|সন|দিবস|শতক|প্রতিষ্ঠ|গঠিত|জন্ম|\b(?:in|since)\b/i.test(s)) { const y = m[0].replace(/[^০-৯\d]/g, ""), t = once(y, `সাল মনে রাখো: ${y}`); if (t) return t; }
    if (EXAMPLE.test(s)) return "উদাহরণ"; if (END.test(s)) return "মূল কথা"; if (EFFECT.test(s)) return "ফলাফল"; if (CAUSE.test(s)) return "কারণ"; if (TURN.test(s)) return "পার্থক্যটা দেখো"; if (STEM.test(s)) return "উদ্দীপকের সাথে মিল"; if (PLACE.test(s)) return "কোথায়?";
    return "";
  }
  const TONE = { সংজ্ঞা: "purple", কারণ: "orange", ফলাফল: "orange", উদাহরণ: "blue", "উদ্দীপকের সাথে মিল": "blue", "পার্থক্যটা দেখো": "red", "মূল কথা": "green", পূর্ণরূপ: "purple", "ইলেকট্রন বিন্যাস": "purple", বিক্রিয়া: "purple" };

  // the words worth remembering get the highlighter
  const COMMON = /^(?:নিচের|উপরের|কোনটি|কীভাবে|কেন|ব্যাখ্যা|বিশ্লেষণ|বর্ণনা|মূল্যায়ন|আলোচনা|করো|লেখো|নির্ণয়|উদ্দীপকে?র?|মধ্যে|সম্পর্কে|ভূমিকা|পরিপ্রেক্ষিতে|প্রদত্ত|মতামত|যুক্তিসহ|বাংলাদেশে?র?|হিসেবে|প্রতিষ্ঠিত|অবস্থিত)$/;
  function light(s, terms, seen, o1) {
    const hits = [], add = (at, t) => { t = t.trim(); if (t.length < 2 || hits.length > 2 || hits.some((h) => at < h.at + h.t.length && h.at < at + t.length) || seen.has(t)) return; seen.add(t); hits.push({ at, t }); };
    const off = []; for (const m of s.matchAll(/\$[^$]*\$/g)) off.push([m.index, m.index + m[0].length]); const free = (a, b) => !off.some(([x, y]) => a < y && x < b), each = (re, g = 0) => { for (const m of s.matchAll(re)) { const t = m[g]; if (!t) continue; const at = m.index + m[0].indexOf(t); if (free(at, at + t.length)) add(at, t); } };
    each(/(?:কে|তাকে|একে|যাকে)\s+([^।,—()$]{2,34}?)\s+বলে/g, 1); each(/[‘“']([^’”'।]{2,40})[’”']/g, 1); each(/(?:[১২][০-৯]{3}|\b[12]\d{3}\b)\s*(?:সাল|খ্রি)[^\s,।]*(?:\s+[০-৯]{1,2}(?:শে|ই|লা|রা|ঠা)?\s+(?:জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর))?/g);
    each(/\b[A-Z]{3,}\b/g); each(/(?:[০-৯]+|\d+)(?:টি|টা|জন|%|\s*শতাংশ|\s*কোটি|\s*লাখ)(?:\s+[ঀ-৿]+)?/g); if (o1) for (const t of terms) { if (hits.length > 1) break; const at = s.indexOf(t); if (at >= 0 && free(at, at + t.length)) add(at, (/^[ঀ-৿]*/.exec(s.slice(at)) || [t])[0] || t); }
    let o = s; for (const h of hits.sort((a, b) => b.at - a.at)) o = o.slice(0, h.at) + `**${h.t}**` + o.slice(h.at + h.t.length); return o;
  }

  const TABLE = /^\s*\|.*\|\s*$/, FIG = /^\s*\[ছবি\s*([০-৯\d]+)\]\s*$/, BULLET = /^\s*(?:[•●▪➢*✓◦]|[-–](?=\s))\s*/, NUMB = /^\s*(?:\(?(?:[০-৯\d]{1,2}|[ivx]{1,4}|[a-h])[).।]|ধাপ\s*[-–]?\s*[০-৯\d]+\s*[:.)–-])\s+(?=\S)/i;
  const LABEL = /^(?:[^।=$|]{2,60})[:ঃ]\s*$/;
  const sentences = (l) => l.split(/(?<=[।?!])\s+(?=\S)|(?<=[a-z)]{2}[.?!])\s+(?=[A-Z])|(?<=[$।])\s+(?=(?:সুতরাং|আবার|অতএব|তাই|এজন্য|অন্যদিকে)[,\s])/).map((x) => x.trim()).filter(Boolean);
  // long sentences turn the page at a comma or a joining word, never in the middle of a thought
  function pieces(s, max) {
    if (len(s) <= max * 1.2) return [s]; const T = s.match(/\$[^$]+\$[^\s$]*|[^\s$]+/g) || [s], o = []; let c = [];
    T.forEach((w, i) => { c.push(w); const n = len(c.join(" ")), rest = len(T.slice(i + 1).join(" ")), next = T[i + 1] || ""; if (rest < max * 0.3) return; const soft = /[,;—]$/.test(w) || /^(?:এবং|কিন্তু|তবে|যার|যা|যাতে|যেখানে|কারণ|কেননা|অথবা|তাহলে|and|but|which|because|so)$/.test(next); if ((soft && n > max * 0.5) || n > max * 1.15) { o.push(c.join(" ")); c = []; } });
    if (c.length) o.push(c.join(" ")); return o;
  }
  // "৬টি ঘাতক রোগ— হাম, ডিপথেরিয়া, … ও হুপিং কাশি …" -> the opening and its items
  function listed(s) {
    const m = /^(.{6,}?(?:—|–|:|যেমন,?|হলো[,:—]?))\s*(.+)$/s.exec(s); if (!m || /\$|→/.test(s)) return null; const p = m[2].split(/,\s+/); if (p.length < 2) return null;
    const last = /^(.{2,34}?)\s+(ও|এবং|and)\s+(.+)$/.exec(p[p.length - 1]); const it = [...p.slice(0, -1), ...(last ? [last[1], `${last[2]} ${last[3]}`] : [p[p.length - 1]])]; if (it.length < 3 || it.length > 8 || it.slice(0, -1).some((x) => x.length > 36 || /[।]/.test(x))) return null; return { lead: m[1], items: it };
  }

  const prose = (t) => { const L = String(t || "").split("\n").filter((x) => x.trim() && !FIG.test(x)), eq = L.filter((l) => TABLE.test(l) ? 0 : /(?:^|[^=<>!])=[^=]|\\frac|√|\\sqrt/.test(l) && !/[ঀ-৿]{3,}\s+[ঀ-৿]{2,}\s+[ঀ-৿]{2,}\s+[ঀ-৿]{2,}/.test(l.replace(/\$[^$]*\$/g, ""))).length, words = L.join(" ").replace(/\$[^$]*\$/g, "").match(/[ঀ-৿]{2,}|[A-Za-z]{3,}/g) || []; return L.length > 0 && words.length > 2 && eq <= L.length * 0.25; };

  function tell(src, q, o) {
    const say = root.Auto.spoken, max = o.max * (o.story ? 2.3 : 2.7), beats = [], add = (b) => (beats.push(b), b), seen = new Set(), lit = new Set(), full = o.len !== "short", inline = root.Maths.inline;
    const terms = [...new Set((q.part || q.title || "").replace(/\$[^$]*\$/g, " ").match(/[ঀ-৿]{5,}/g) || [])].map((w) => w.replace(/(?:দের|গুলোর|গুলো|টির|ের|তে|র|কে)$/, "")).filter((w) => w.length > 4 && !COMMON.test(w)).slice(0, 5);
    const rowsIn = String(src).split("\n").map((x) => x.trim()).filter(Boolean), units = []; // a short line with no full stop above a paragraph is a sub-heading
    const heading = (l, i) => rowsIn.length > 2 && i < rowsIn.length - 1 && len(l) <= 64 && !/[।=$|,?→]|[.;]$/.test(l) && !BULLET.test(l) && !FIG.test(l) && (l.match(/\S+/g) || []).length < 11 && (len(rowsIn[i + 1]) > 60 || FIG.test(rowsIn[i + 1])) && !FIG.test(l);
    for (const [i, l] of rowsIn.entries()) { let m; if ((m = FIG.exec(l))) units.push({ k: "fig", n: root.Maths.latin(m[1]) }); else if (TABLE.test(l)) units.push({ k: "row", s: inline(l) }); else if (LABEL.test(l) || heading(l, i)) units.push({ k: "head", s: l.replace(/[:ঃ]\s*$/, "") }); else if (BULLET.test(l)) units.push({ k: "item", s: inline(l.replace(BULLET, "")) }); else if (NUMB.test(l)) { const [a, ...b] = sentences(inline(l)), c = /^\S{1,5}$/.test(a) && b.length ? `${a} ${b.shift()}` : a; units.push({ k: "item", s: c, n: 1 }, ...b.map((s) => ({ k: "s", s }))); } else units.push(...sentences(inline(l)).map((s) => ({ k: "s", s }))); }
    const S = units.filter((u) => u.k === "s"), last = units[units.length - 1], one = S.length === 1 && units.length === 1; let part = "", rows = 0, run = 0;
    let more = 0; const head = (k, t, s) => { if (part === k || !full || units.length < 4 || (part === "own" && k !== "end") || (/^more/.test(k) && more++)) return; part = k; run = 0; const p = beats[beats.length - 1]; if (p && p.kind === "title") beats.pop(); if (beats.length || !o.titled) add({ kind: "title", text: t, say: s, pose: "explain", tone: "purple" }); };
    if (one && o.last && !(q.kind === "cq")) { if (full) { add({ kind: "title", text: "একটু ভাবো…", say: "উত্তরটা কী হবে, নিজে একবার ভেবে নাও।", pose: "think" }); add({ kind: "write", text: "৩ … ২ … ১ …", say: "তিন, দুই, এক!", tone: "red", hold: 3, pose: "think" }); } return { beats, answer: light(S[0].s, terms, lit, 1), tag: tag(S[0].s, seen) }; }
    let answer = "";
    units.forEach((u, i) => {
      if (u.k === "head") { part = "own"; run = 0; return add({ kind: "title", text: inline(u.s), say: `${say(inline(u.s))}।`, pose: "point", tone: "purple" }); }
      if (u.k === "fig") { const img = (q.figures || [])[u.n - 1]; if (img) add({ kind: "write", text: "", img, say: "এই ছবিটা ভালো করে দেখো।", pose: "point", hold: 3.5 }); return; }
      if (u.k === "row") { const c = u.s.replace(/^\s*\||\|\s*$/g, "").split("|").map((x) => say(x)).filter(Boolean), top = units[i - 1] && units[i - 1].k === "row"; add({ kind: "write", text: u.s, say: c.join(", ") + "।", tone: top ? "ink" : "purple", pose: "point", ...(top || units[i + 1]?.k !== "row" ? {} : {}) }); return; }
      if (u.k === "item") { pieces(u.s, max).forEach((t, j) => add({ kind: "write", text: (j || u.n ? "" : "• ") + light(t, terms, lit), say: say(t), tone: rows++ % 2 ? "ink" : "blue", ...(j ? {} : note(u.s)) })); return; }
      const s = u.s, end = END.test(s), stem = STEM.test(s), first = u === S[0], final = u === last;
      const eq = root.Auto.chain(s); if (first) head("main", "মূল উত্তর", "আগে মূল উত্তরটা জেনে নিই।"); else if (final && (end || S.length > 5)) head("end", "শেষ কথা", "সব মিলিয়ে কী দাঁড়াল, দেখো।"); else if (stem && !/^চিত্র/.test(s)) head("stem", "উদ্দীপকের সাথে মিলাই", "এবার উদ্দীপকের সাথে মিলিয়ে দেখি।"); else if (part === "main" || part === "" || (part === "stem" && run > 1)) head(part === "stem" ? "more" : "why", part === "stem" ? "আরও দেখো" : "বুঝে নিই", part === "stem" ? "আরও কয়েকটা কথা আছে।" : "এবার একটু ভেঙে বুঝে নিই।"); else if (run > 4 && S.length - S.indexOf(u) > 2) head("more" + i, "আরও জানো", "চলো, আরও একটু জানি।");
      run++;
      if (final && o.last && end) { answer = light(s, terms, lit); return; }
      const L = full && listed(s), n = note(s, eq), t0 = first ? { tone: "blue", ...(units.length > 1 && len(s) < 130 ? { box: true } : {}) } : end ? { tone: "green", ...(final ? { box: true } : {}) } : {};
      if (L) { add({ kind: "write", text: light(L.lead, terms, lit), say: say(L.lead), ...t0, ...n, box: false, ...(n.tag ? {} : { tag: `${bn(L.items.length)}টি মনে রাখো` }) }); L.items.forEach((x, j) => add({ kind: "write", text: "• " + light(x.replace(/^(?:ও|এবং|and)\s+/, ""), terms, lit), say: say(x), tone: ["blue", "orange", "purple", "green"][j % 4] })); return; }
      const P = pieces(s, max); P.forEach((t, j) => { const { box, ...rest } = t0; add({ kind: "write", text: light(t, terms, lit, first), say: say(t), ...n, ...rest, ...(box && P.length === 1 ? { box } : {}), tag: j === P.length - 1 ? n.tag : undefined }); });
    });
    var eqWas; function note(s, eq) { let t = tag(s, seen); if (eq && eq.left && eq.steps.length === 1) { const w = eqWas && root.Maths.move(eqWas[0], eqWas[1], eq.left, eq.steps[0]); if (!t && w && w.tag) t = w.tag; eqWas = [eq.left, eq.steps[0]]; } return t ? { tag: t, ...(TONE[t] ? { tone: TONE[t] } : {}) } : {}; }
    beats.forEach((b) => { if (!b.tag) delete b.tag; if (!b.box) delete b.box; });
    if (o.last && !answer && S.length) { const m = S[0].s; answer = len(m) <= 120 && !/=/.test(m) && S.length > 1 ? `মূল কথা: ${m}` : ""; if (!answer) { const l = [...beats].reverse().find((b) => b.kind === "write" && !b.img); if (l) { beats.splice(beats.indexOf(l), 1); answer = l.text; } } }
    return { beats, answer };
  }
  root.Notes = { prose, tell, tag, light, TONE, FIG, TABLE };
})(typeof window === "undefined" ? globalThis : window);
