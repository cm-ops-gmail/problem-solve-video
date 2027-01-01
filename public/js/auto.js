/* The free storyboard maker: no AI, no internet. It turns a problem and its written solution into a full storyboard.
 *   Auto.ready(problem)            does the problem carry enough to make a video from?
 *   Auto.build(problem, settings)  -> { title, head1, head2, question, answer, note, beats } */
(function (root) {
  "use strict";
  const rid = () => "b" + Math.random().toString(36).slice(2, 10), bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 1000003; return h; };

  // ---------- reading aloud ----------
  const SAY = [[/\\sqrt\s*\[\s*[3৩]\s*\]\s*\{([^{}]*)\}/g, " ঘনমূল $1 "], [/\\(?:left|right|quad|qquad)(?![a-z])|\\operatorname/g, " "], [/\)\s*\^\s*(?:\{\s*[2২]\s*\}|[2২](?!\d))/g, ") হোল স্কয়ার "], [/\)\s*\^\s*(?:\{\s*[3৩]\s*\}|[3৩](?!\d))/g, ") হোল কিউব "], [/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, " $1 বাই $2 "], [/\\sqrt\s*\{([^{}]*)\}/g, " রুট $1 "], [/\\(?:text|mathrm|mathbf|mathit)\s*\{([^{}]*)\}/g, " $1 "], [/\^\s*\{?\s*\\circ\s*\}?|°/g, " ডিগ্রি "], [/\^\s*(?:\{\s*(?:\\text\{)?[2২]\s*\}?\s*\}|[2২](?!\d))|²/g, " স্কয়ার "], [/\^\s*(?:\{\s*(?:\\text\{)?[3৩]\s*\}?\s*\}|[3৩](?!\d))|³/g, " কিউব "], [/\^\s*\{\s*[-−]\s*([^{}]*)\}/g, " টু দি পাওয়ার মাইনাস $1 "], [/\^\s*(?:\{([^{}]*)\}|(\w))/g, " টু দি পাওয়ার $1$2 "],
    [/\\times|\\cdot|×/g, " গুণ "], [/\\div|÷/g, " ভাগ "], [/\\pm|±/g, " প্লাস মাইনাস "], [/\\geq?|≥/g, " বড় বা সমান "], [/\\leq?|≤/g, " ছোট বা সমান "], [/\\neq?|≠/g, " সমান নয় "], [/\\approx|≈/g, " প্রায় "], [/\\(?:x?rightarrow|longrightarrow|to)(?![a-z])|→|⟶/g, " থেকে পাই "], [/\\(?:Rightarrow|implies)|⇒/g, " সুতরাং "], [/\\therefore|∴/g, " অতএব "], [/\\because|∵/g, " যেহেতু "], [/\\infty|∞/g, " অসীম "], [/\\angle|∠/g, " কোণ "], [/\\(?:triangle|Delta)|Δ/g, " ডেল্টা "],
    [/\\theta|θ/g, " থিটা "], [/\\alpha|α/g, " আলফা "], [/\\beta|β/g, " বিটা "], [/\\gamma|γ/g, " গামা "], [/\\lambda|λ/g, " ল্যামডা "], [/\\mu|μ/g, " মিউ "], [/\\nu|ν/g, " নিউ "], [/\\rho|ρ/g, " রো "], [/\\omega|ω/g, " ওমেগা "], [/\\phi|φ/g, " ফাই "], [/\\pi|π/g, " পাই "], [/\\sin|\bsin\b/g, " সাইন "], [/\\cos(?!ec)|\bcos\b/g, " কস "], [/\\tan|\btan\b/g, " ট্যান "], [/\\sec|\bsec\b/g, " সেক "], [/\\cot|\bcot\b/g, " কট "], [/\\csc|\\cosec|\bcosec\b/g, " কোসেক "], [/\\log|\blog\b/g, " লগ "], [/√/g, " রুট "],
    [/=/g, " সমান "], [/\+/g, " যোগ "], [/>/g, " বড় "], [/</g, " ছোট "], [/%/g, " শতাংশ "], [/(?<=[\s\w)}০-৯])[-−–](?=\s*[\w({\\০-৯])/g, " বিয়োগ "], [/[−]/g, " মাইনাস "], [/\//g, " বাই "]];
  // electron shells and ions are not powers: 1s² 2p⁶ -> "1s 2, 2p 6", Fe²⁺ -> "Fe 2 প্লাস"
  const SHELL = /(\d\s*[spdf])\s*\^\s*\{?\s*(\d+)\s*\}?/g, ION = /([A-Z][a-z]?\}?|[)\]]|_\{?\d+\}{0,2})\s*\^\s*\{\s*(\d*)\s*([+−-])\s*\}/g;
  const read = (m) => { let x = m.replace(ION, (_, e, n, s) => `${e} ${n} ${s === "+" ? "প্লাস" : "মাইনাস"} `); if ((x.match(SHELL) || []).length > 1) x = x.replace(SHELL, " $1 $2, "); for (let i = 0; i < 3; i++) for (const [a, b] of SAY) x = x.replace(a, b); return x.replace(/\\[a-z]+|[{}_\\]/gi, " "); };
  function spoken(t) { return root.Maths.sayUnits(t || "").replace(/\$([^$]+)\$/g, (_, m) => " " + read(m) + " ").split(/(\s+)/).map((w) => (/[=+×÷√²³≤≥≠±∴°θπ%→⟶]|\d[-−/]\d/.test(w) ? read(w) : w)).join("").replace(/([\d০-৯)}]|(?:^|\s)[^\s।,?!])\s+[-−–]\s+(?=[(\d০-৯]|[^\s।,?!](?:\s|[।,?!]|$))/g, "$1 বিয়োগ ").replace(/^\s*\(([কখগঘঙ])\)/, "$1, ").replace(/[()[\]*_|]/g, " ").replace(/\\[a-z]+|[\\{}$^]/gi, " ").replace(/\s+([।,?!])/g, "$1").replace(/,\s*(?=[।,])/g, "").replace(/।(?:\s*।)+/g, "।").replace(/\s+/g, " ").trim(); }

  // ---------- lines ----------
  const M = root.Maths, formula = (l) => M.inline(l);
  const size = (t) => root.Reel.plainLen(t);
  // (a spoken sentence may run over rows of the page; a calculation gets a line per step)
  function wrap(l, max) { // words and whole formulas stay together
    if (!/[=<>≤≥]|\\/.test(l)) max = max * 2.7; if (size(l) <= max * 1.25) return [l]; const o = []; let c = "";
    for (const w of l.match(/\$[^$]+\$[।,.;:]?|\S+/g) || []) { if (c && size(c + " " + w) > max) { o.push(c); c = w; } else c = c ? c + " " + w : w; }
    if (c) { if (o.length && size(c) < 9) o[o.length - 1] += " " + c; else o.push(c); } return o;
  }
  // every line of the solution, none left out; a formula Word set in rows becomes one line per row
  function lines(text, max) {
    const flat = String(text || "").replace(/\$([^$]*\\begin\{(aligned|array|cases|matrix)\}[^$]*)\$/g, (all, m, k) => (k !== "aligned" ? all : m.replace(/\\(?:begin|end)\{aligned\}/g, "").split("\\\\").map((x) => x.replace(/&/g, "").trim()).filter(Boolean).map((x) => `$${x}$`).join("\n")));
    const raw = flat.split("\n").map((x) => x.replace(/^\s*(?:[•*▪➢]|-(?=\s)|ধাপ\s*[০-৯\d]+\s*[:.)-])\s*/, "").trim()).filter(Boolean), out = [];
    for (const r of raw) if (root.Notes.TABLE.test(r) || root.Notes.FIG.test(r)) out.push(r); else for (const b of r.split(/(?<=[।?])\s+(?=\S)|\s+(?=∴|বা,\s)|(?<=[০-৯\d)}$])\s+(?=নির্ণেয়)|(?=\$\s*\\therefore)/).map((x) => x.trim()).filter(Boolean)) out.push(...wrap(formula(b).replace(/^\$\s*\\therefore\s*/, "∴ $").replace(/^\$\s*\\because\s*/, "∵ $").replace(/^\$\s*\\Rightarrow\s*/, "⇒ $").replace(/^([∴∵⇒]) \$\s*\$/, "$1"), max));
    return out;
  }

  // ---------- one written line -> what goes on the page ----------
  // "লব ১ এর বর্গমূল = √১ = ১" -> before: the words, chain: [√১, ১], after: what follows
  function cut(tex) { const o = [""]; let d = 0; for (let i = 0; i < tex.length; i++) { const c = tex[i]; if (c === "{" || c === "(") d++; if (c === "}" || c === ")") d--; if (c === "=" && !d && !/\\[a-z]*$|[<>!]$/.test(o[o.length - 1])) o.push(""); else o[o.length - 1] += c; } return o.map((x) => x.replace(/^(?:\s|\\ )+|(?:\s|\\ )+$/g, "")); }
  function chain(l) {
    const p = l.split(/(\$[^$]+\$)/).filter((x) => x.trim()), at = p.findIndex((x) => x[0] === "$" && cut(x.slice(1, -1)).length > 1); if (at < 0 || p.some((x, i) => i !== at && x[0] === "$" && cut(x.slice(1, -1)).length > 1)) return null;
    const c = cut(p[at].slice(1, -1)); return { before: p.slice(0, at).join("").trim(), left: c[0], steps: c.slice(1), after: p.slice(at + 1).join("").trim() };
  }
  const RESULT = /∴|\\therefore|অতএব|সুতরাং|নির্ণেয়|উত্তর/, FINAL = /নির্ণেয়|উত্তর|প্রমাণিত|\bAns/i, RULE = /আমরা জানি|সূত্র|জানা আছে|we know/i, GIVEN = /দেওয়া আছে|দেয়া আছে|^এখানে,?|^ধরি|^মনে করি|given/i, CARE = /সাবধান|মনে রাখ|লক্ষ/;

  // the rule a problem turns on, shown before the work begins. Only standard school facts.
  const IDEAS = [
    [/ভগ্নাংশ[\s\S]*বর্গমূল|\\sqrt\{\\frac/, "\\sqrt{\\frac{a}{b}}=\\frac{\\sqrt{a}}{\\sqrt{b}}", "ভগ্নাংশের বর্গমূল", "ভগ্নাংশের বর্গমূল করতে ভয় নেই। লবের বর্গমূল আলাদা, হরের বর্গমূল আলাদা, তারপর একসাথে বসালেই হলো।"],
    [/ঘনমূল/, "a\\times a\\times a=n \\Rightarrow \\sqrt[3]{n}=a", "ঘনমূল মানে", "ঘনমূল মানে এমন একটা সংখ্যা খোঁজা, যাকে তিনবার নিয়ে গুণ করলে আগের সংখ্যাটা পাওয়া যায়।"],
    [/বর্গমূল/, "a\\times a=n \\Rightarrow \\sqrt{n}=a", "বর্গমূল মানে", "বর্গমূল মানে এমন একটা সংখ্যা খোঁজা, যাকে নিজের সাথে গুণ করলে আগের সংখ্যাটা পাওয়া যায়।"],
    [/চক্রবৃদ্ধি/, "C=P(1+r)^n", "চক্রবৃদ্ধি মূলধন", "চক্রবৃদ্ধিতে প্রতি বছরের মুনাফা আসলের সাথে যোগ হয়, পরের বছর সেটার ওপরও মুনাফা আসে।"], [/মুনাফা|সুদ/, "I=Pnr", "সরল মুনাফা", "মুনাফা বের করতে আসল, সময় আর মুনাফার হার, এই তিনটা গুণ করি।"],
    [/পিথাগোরাস|সমকোণী ত্রিভুজ[\s\S]*অতিভুজ/, "a^2+b^2=c^2", "অতিভুজ $c$", "সমকোণী ত্রিভুজে দুই বাহুর বর্গের যোগফল অতিভুজের বর্গের সমান।"], [/বৃত্তের ক্ষেত্রফল|বৃত্তাকার[\s\S]*ক্ষেত্রফল/, "A=\\pi r^2", "ব্যাসার্ধ $r$", "বৃত্তের ক্ষেত্রফল হলো পাই গুণ ব্যাসার্ধের বর্গ।"], [/বৃত্ত[\s\S]*পরিধি|চাকার পরিধি/, "2\\pi r", "ব্যাসার্ধ $r$", "বৃত্তের পরিধি হলো দুই পাই আর।"], [/ত্রিভুজ[\s\S]*ক্ষেত্রফল/, "A=\\frac{1}{2}bh", "ভূমি $b$, উচ্চতা $h$", "ত্রিভুজের ক্ষেত্রফল হলো ভূমি আর উচ্চতার গুণফলের অর্ধেক।"], [/আয়তা?(?:কার|ক্ষেত্র)[\s\S]*ক্ষেত্রফল/, "A=ab", "দৈর্ঘ্য $a$, প্রস্থ $b$", "আয়তক্ষেত্রের ক্ষেত্রফল হলো দৈর্ঘ্য গুণ প্রস্থ।"],
    [/প্রাস|প্রক্ষেপ/, "R=\\frac{u^2\\sin 2\\alpha}{g}", "পাল্লা", "প্রাসের পাল্লা নির্ভর করে নিক্ষেপের বেগ আর কোণের ওপর।"], [/ত্বরণ[\s\S]*বল|বল[\s\S]*ত্বরণ/, "F=ma", "বলের সূত্র", "বল হলো ভর গুণ ত্বরণ।"], [/রোধ[\s\S]*(?:বিভব|তড়িৎ)|ওহম/, "V=IR", "ওহমের সূত্র", "বিভব পার্থক্য হলো প্রবাহ গুণ রোধ।"], [/সমান্তর ধারা/, "S_n=\\frac{n}{2}\\{2a+(n-1)d\\}", "সমষ্টি", "সমান্তর ধারায় প্রতিবার একই সংখ্যা যোগ হয়, তাই প্রথম পদ আর সাধারণ অন্তর জানলেই চলে।"], [/সম্ভাবনা/, "P=\\frac{m}{n}", "অনুকূল ÷ মোট", "সম্ভাবনা হলো অনুকূল ফলাফলকে মোট ফলাফল দিয়ে ভাগ।"], [/গড়\s*(?:নির্ণয়|কত|বয়স|নম্বর)/, "\\bar{x}=\\frac{\\Sigma x}{n}", "যোগফল ÷ সংখ্যা", "গড় মানে সবগুলো যোগ করে মোট সংখ্যা দিয়ে ভাগ।"], [/শতকরা|\\%|%/, "r\\%=\\frac{r}{100}", "শতকরা মানে", "শতকরা মানে প্রতি একশতে কত, তাই একশ দিয়ে ভাগ করি।"],
    [/উৎপাদকে বিশ্লেষণ/, "ab+ac=a(b+c)", "মিল খুঁজি", "উৎপাদকে বিশ্লেষণ মানে যোগ বিয়োগের রাশিকে গুণ আকারে লেখা।"], [/ভগ্নাংশ[\s\S]*(?:যোগ|বিয়োগ)/, "\\frac{a}{b}+\\frac{c}{d}=\\frac{ad+bc}{bd}", "হর সমান করি", "ভগ্নাংশ যোগ বিয়োগের আগে হরগুলো সমান করে নিতে হয়।"],
  ];
  const PART = { given: ["কী কী দেওয়া আছে", "আগে দেখি, প্রশ্নে কী কী দেওয়া আছে।", "orange"], rule: ["যে সূত্র লাগবে", "এবার দরকারি সূত্রটা মনে করি।", "purple"], top: ["প্রথমে লব", "প্রথমে শুধু ওপরের সংখ্যা, মানে লবটা ধরি।", "blue"], low: ["এবার হর", "এবার নিচের সংখ্যা, মানে হরটা ধরি।", "orange"], put: ["মান বসাই", "এবার জানা মানগুলো সূত্রে বসাই।", "blue"], join: ["এবার একসাথে করি", "যা যা পেলাম, এবার সব একসাথে বসাই।", "purple"], work: ["ধাপে ধাপে হিসাব", "এবার ধাপে ধাপে হিসাব করি।", "ink"] };

  // -> { beats, answer, bad }: a full worked page from the written solution
  function explain(src, q, o) {
    const L = lines(src, o.max), beats = [], bad = [], full = o.len !== "short", add = (b) => (beats.push(b), b), about = q.title + "\n" + (q.part || ""), all = about + "\n" + L.join("\n"); let part = "", tone = "ink", last = null, eq = null, first = null, final = "", whole = ""; const notes = new Set();
    const head = (k) => { if (part === k || (k === "work" && !["given", "rule", ""].includes(part))) return; part = k; const [t, s, c] = PART[k]; tone = c; if (L.length > 2 && full) { if (beats.length && beats[beats.length - 1].kind === "title") beats.pop(); add({ kind: "title", text: t, say: s, pose: "explain" }); } };
    if (full) { const i = ideaOf(about, all); if (i && !norm(all).includes(norm(i[1]))) { add({ kind: "title", text: "মূল কৌশল", say: "শুরুর আগে আসল কৌশলটা জেনে নিই।", pose: "idea" }); add({ kind: "write", text: `$${i[1]}$`, tag: i[2], say: i[3], tone: "purple", box: true, pose: "point" }); } }
    const chk = (a, b) => { const w = M.why(a, b); if (w && w.kind === "bad") { bad.push(`$${a}=${b}$`); return null; } return w; };
    const row = (text, say, w, extra) => { const b = add({ kind: "write", text, say, ...(tone !== "ink" ? { tone } : {}), ...(w && w.tag ? { tag: w.tag } : {}), ...extra }); return b; };
    L.forEach((l, i) => {
      const fig = root.Notes.FIG.exec(l); if (fig) { const img = (q.figures || [])[M.latin(fig[1]) - 1]; if (img) add({ kind: "write", text: "", img, say: "ছবিটা ভালো করে দেখো।", pose: "point", hold: 3 }); return; }
      if (root.Notes.TABLE.test(l)) { add({ kind: "write", text: l, say: l.split("|").map((x) => spoken(x)).filter(Boolean).join(", ") }); return; }
      const end = i === L.length - 1, c = chain(l), join = RESULT.test(l) && i > 0, lab = c ? c.before : l;
      head(CARE.test(l) ? part || "work" : RULE.test(l) ? "rule" : GIVEN.test(l) ? "given" : /লব/.test(l) && !/হর/.test(l) ? "top" : /হর(?=\s|[০-৯\d$])/.test(l) && !/লব/.test(l) ? "low" : join && (part === "top" || part === "low") ? "join" : "work");
      if (end) final = l;
      if (!c || (c.steps.length === 1 && !c.steps[0])) { if (!(end && o.last)) { const n = root.Notes.tag(l, notes); row(l, spoken(l), null, { ...(n && !join ? { tag: n } : {}), ...(CARE.test(l) ? { tone: "red" } : join ? { box: true, tone: "green" } : {}) }); } last = null; return; }
      // a line that only repeats the result goes straight to the answer
      if (end && o.last && c.steps.length === 1 && FINAL.test(l) && !c.left) return;
      const words = c.before.replace(/^[∴∵⇒]\s*/, "").replace(/^(?:বা|অতএব|সুতরাং|or|so)[,\s]*$|^.*[,:]$/i, "").trim(), mark = (t) => (t && t.length > 1 && t.length < 60 ? { mark: t } : {}); let from = c.left, prev = !c.left && !words && last ? last : c.left;
      const both = !words && c.left && eq && !(c.steps.length > 1 && M.number(c.left) !== null) ? M.move(eq[0], eq[1], c.left, c.steps[0]) : null;
      c.steps.forEach((s, j) => {
        let w = j === 0 && both ? both : prev ? chk(prev, s) : null; if (j === 0 && c.left && !both && w && w.kind === "put") w = null; if (w && w.kind === "put" && L.length > 4 && !["top", "low", "join"].includes(part)) head("put");
        for (const x of (full && w && w.mid) || []) { row(`$=${x.tex}$`, spoken(x.say), x, mark(prev)); prev = x.tex; }
        const lead = j === 0 ? c.before + (c.before ? " " : "") : "", body = j === 0 ? `$${from ? from + " " : ""}=${s}$` : `$=${s}$`, tail = j === c.steps.length - 1 && c.after ? " " + c.after : "", text = (lead + body + tail).trim(), read = spoken(text), plain = read.replace(/^(?:বা|অতএব|সুতরাং),?\s*/, ""), told = w ? spoken(w.say) : "", known = told.includes(plain.replace(/^সমান\s*/, "").trim());
        const say = !w ? read : j === 0 && (words || c.left) ? (w.kind === "root" || both ? `${spoken(w.say)} ${both ? "পাই, " : ""}${both ? plain : read}।` : `${read}। ${spoken(w.say)}`) : known ? told : `${spoken(w.say)} ${/^এবার|লিখি/.test(told) ? "পাই" : "তাহলে পাই"}, ${read.replace(/^সমান\s*/, "")}।`;
        const done = j === c.steps.length - 1, neat = done && size(text) < 30 && (c.steps.length > 1 || join || end); row(text, say, w, { ...(j || w && prev === last ? mark(prev) : {}), ...(neat ? { box: true, ...(join || end ? { tone: "green" } : {}) } : {}) }); prev = s;
      });
      last = c.steps[c.steps.length - 1]; if (c.left && !words) { eq = [c.left, last]; if (!first && M.parse(c.left) && M.parse(last) && M.vars(M.parse(c.left)).size === 1 && !/^[a-z]$/i.test(c.left.trim())) first = [c.left, c.steps[0]]; } else if (words) eq = null;
      if (c.left || words) whole = c.left && !words ? c.left : ""; if (end && !c.left && !words && whole && size(whole) < 26) final = `∴ $${whole}=${last}$`; else if (end) final = FINAL.test(l) && c.steps.length === 1 ? l : `${words && !FINAL.test(words) ? c.before.replace(/^[∴⇒]?\s*/, "∴ ") : words || (/^∴/.test(c.before) || c.left ? "∴" : "উত্তর:")} $${c.left && !words ? c.left + "=" : words && !/(?:নির্ণেয়|মান|উত্তর)[^$]*$/.test(words) ? "=" : ""}${last}$${c.after ? " " + c.after : ""}`;
    });
    if (full && o.last) check(q, final, L, first, add, bad);
    return { beats, answer: final, bad };
  }
  const ideaOf = (about, all) => IDEAS.find(([re]) => re.test(about)) || (/\\sqrt\{\\frac/.test(all) ? IDEAS[0] : null);
  const norm = (s) => s.replace(/\s|\\left|\\right|\$/g, "");
  // put the answer back into the question, only shown when the sum really comes out
  function check(q, final, L, first, add, bad) {
    const nums = [...String(final).matchAll(/\$([^$]+)\$/g)].map((x) => cut(x[1]).pop()), a = nums[nums.length - 1], v = a && M.number(a), title = () => add({ kind: "title", text: "মিলিয়ে দেখি", say: "উত্তরটা ঠিক হলো কি না, চলো মিলিয়ে দেখি।", pose: "think" }); if (v === null || v === undefined) return;
    const deg = /ঘনমূল/.test(q.title) ? 3 : /বর্গমূল/.test(q.title) ? 2 : 0;
    if (deg) { // √n = a: a × a must give n back
      const of = [...(q.title + "\n" + L.join("\n")).matchAll(/\\sqrt(?:\[[^\]]*\])?(\{(?:[^{}]|\{[^{}]*\})*\})|\$([^$=]+)\$/g)].map((x) => (x[1] ? x[1].slice(1, -1) : x[2])).find((t) => { const n = M.number(t); return n !== null && M.near(n, Math.pow(v, deg)); }); if (!of || v === 1) return;
      title(); const ten = Array(deg).fill(a).join("\\times "); add({ kind: "write", text: `$${ten}=${of}$ ✓`, say: `${spoken(`$${ten}$`)} করলে আবার ${spoken(`$${of}$`)} ফিরে আসে। মানে উত্তর একদম ঠিক।`, tone: "green", tag: "যাচাই", pose: "happy" }); return;
    }
    if (!first) return; const x = [...M.vars(M.parse(first[0]))][0]; if (!x || x.length !== 1 || !new RegExp(`(?:^|[^a-z\\\\])${x}\\s*=\\s*[^=]*\\$?[^=]*$`).test(final)) return;
    const env = { [x]: v }, l = M.val(M.parse(first[0]), env), r = M.val(M.parse(first[1]), env); if (!isFinite(l) || !isFinite(r) || [...M.vars(M.parse(first[1]))].some((k) => k !== x)) return;
    if (!M.near(l, r, 1e-6)) { if (!/অথবা|বা\s|,|\\pm/.test(final)) bad.push(`$${x}=${a}$ বসালে $${first[0]}=${first[1]}$ মেলে না`); return; }
    const put = (t) => t.replace(new RegExp(`(\\\\[a-zA-Z]+)|${x}`, "g"), (m, cmd) => cmd || `(${a})`), n = (z) => { const t = String(+z.toFixed(4)); return /[০-৯]/.test(first.join("") + a) ? M.bangla(t) : t; };
    title(); add({ kind: "write", text: `$${put(first[0])}=${n(l)}$`, say: `${x} এর জায়গায় ${spoken(`$${a}$`)} বসালে বাম পাশে পাই ${n(l)}।`, tone: "blue", tag: "বাম পাশ", pose: "write" }); add({ kind: "write", text: M.number(first[1]) !== null ? `ডান পাশও $${n(r)}$ ✓` : `$${put(first[1])}=${n(r)}$ ✓`, say: `ডান পাশেও ${n(r)}। দুই পাশ মিলে গেছে, মানে উত্তর ঠিক।`, tone: "green", tag: "যাচাই", pose: "happy" });
  }

  // ---------- the story around it ----------
  const TOPICS = [["river", /নদী|নৌকা|স্রোত|মাঝি|লঞ্চ|সাঁতার/], ["rain", /বৃষ্টি|ছাতা|মেঘ/], ["market", /টাকা|দাম|মূল্য|দোকান|লাভ|ক্ষতি|কেজি|মুনাফা|সুদ|বাজার/], ["field", /ক্রিকেট|ফুটবল|মাঠ|খেল|দৌড়|প্রক্ষেপ|প্রাস/], ["space", /মহাকাশ|গ্রহ|নক্ষত্র|উপগ্রহ|মহাবিশ্ব|আলোর (বেগ|দ্রুতি)|কৃষ্ণ|গ্যালাক্সি|মহাশূন্য/], ["lab", /পরমাণু|অণু|এসিড|বিক্রিয়া|দ্রবণ|আয়ন|বন্ধন|মোল|ইলেকট্রন|তড়িৎ|কোষ|ব্যাপন|লেন্স|আলোক/], ["city", /গাড়ি|বাস|ট্রেন|রাস্তা|শহর|বেগ|ত্বরণ|রিকশা/], ["village", /গাছ|বাগান|কৃষক|ধান|জমি|পুকুর|গ্রাম/], ["hills", /পাহাড়|উচ্চতা|মিনার|টাওয়ার|ছায়া/], ["beach", /সমুদ্র|জোয়ার|ঢেউ|তরঙ্গ/], ["classroom", /শিক্ষার্থী|বিদ্যালয়|ক্লাস|সংখ্যা|সমীকরণ|বর্গ|কোণ|ত্রিভুজ|বৃত্ত|সেট|sin|cos|tan|\\/]];
  const TALK = {
    open: ["আরে, দারুণ একটা প্রশ্ন!", "এই প্রশ্নটা কি পারবে?", "আজ একটা মজার চ্যালেঞ্জ!", "এক মিনিট সময় হবে?", "চলো, মাথাটা একটু খাটাই!"], openSay: ["আরে, আজ দারুণ একটা প্রশ্ন পেয়েছি! চলো দেখি।", "দেখো তো, এই প্রশ্নটা তুমি পারো কি না?", "আজ তোমার জন্য একটা মজার চ্যালেঞ্জ আছে!", "এক মিনিট সময় হবে? একটা দারুণ জিনিস দেখাই।", "চলো, আজ মাথাটা একটু খাটাই!"],
    doubt: ["উমম… কোথা থেকে শুরু করব?", "একটু ভেবে দেখি…", "প্রথম ধাপটা কী হবে?"], doubtSay: ["উমম, কোথা থেকে শুরু করা যায়? একটু ভেবে দেখি।", "থামো থামো, আগে একটু ভেবে নিই।", "প্রথম ধাপটা কী হবে, বলো তো?"],
    idea: ["পেয়ে গেছি!", "আইডিয়া!", "চলো, শুরু করি!"], ideaSay: ["পেয়ে গেছি! খাতা কলম নাও, একসাথে করি।", "আইডিয়া! ধাপে ধাপে করলেই একদম সহজ।", "চলো, খাতা খুলে শুরু করি!"],
    mid: ["এ পর্যন্ত বুঝেছ তো?", "দারুণ এগোচ্ছে!", "আর একটু বাকি!"], midSay: ["এ পর্যন্ত বুঝেছ তো? চলো, পরের ধাপে যাই।", "দারুণ এগোচ্ছে! আর একটু মন দাও।", "আর একটু বাকি, সাথে থাকো!"],
    win: ["হয়ে গেছে!", "কী সহজ, তাই না?", "পেরেছি!"], winSay: ["ব্যস, হয়ে গেছে! দেখলে, কত সহজ?", "কী সহজ, তাই না? ধাপে ধাপে করলেই হয়।", "পেরেছি! এবার তুমিও পারবে।"],
    end: ["এবার নিজে একবার খাতায় করে দেখো।", "ধাপগুলো মনে রেখো, পরীক্ষায় কাজে লাগবে।", "বন্ধুকেও প্রশ্নটা করে দেখো!"],
  };
  const solved = (q) => (q.kind === "cq" ? (q.parts || []).some((p) => (p.answer || "").trim()) : q.kind === "mcq" ? !!q.answer : !!(q.solution || "").trim());

  // The notebook only comes out for sums, formulas and tables. Every other block of the lesson is played in the scene:
  // the hero says the line, a picture shows it, the note sticks beside it. No line is dropped.
  const SUM = (t) => root.Notes.TABLE.test(t) || /[=√]|\\d?frac|\\sqrt|\\int|\\sum|\\lim/.test(t), POINT = /^(?:•|\(?[০-৯\da-zivx]{1,3}[).।])\s*/i;
  function play(beats, o) {
    const out = [], T = root.Tales, secs = o.topic ? T.secsOf(o.topic.sub) : null, POSES = ["explain", "point", "talk", "explain", "idea", "talk"]; let title = null, block = [], n = 0, told = false;
    const beat = (b, more) => { const { text, tag, tone, box, mark, kind, ...rest } = b, x = Math.floor(n / 2) % 2 ? 75 : 25; void box; void mark; void kind; const c = { ...rest, kind: "story", told: 1, caption: text, pose: POSES[n % POSES.length], x, move: n % 5 === 3 ? "hop" : "talk", ...(tag ? { note: tag } : {}), ...(tone ? { tone } : {}), ...(b.img ? { demo: "img" } : {}), ...more }; n++; return c; };
    const flush = () => {
      if (!title && !block.length) return; const sums = block.filter((b) => SUM(b.text || "")).length, keep = block.some((b) => root.Notes.TABLE.test(b.text || "") || (b.draw || []).length) || sums >= Math.max(1, block.length * 0.34);
      const red = title && title.tone === "red"; if (keep || (!block.length && !red)) { if (title) out.push(title); out.push(...block); if (block.length) told = false; }
      else {
        if (red) out.push(beat(title, { part: 1, main: 1, head: 1, tag: undefined, chip: "প্রশ্ন", chipColor: "red", pose: "point", demo: o.demo || "show:❓,ভাবো তো" }));
        const own = title && !red && spoken(title.text) === String(title.say || "").replace(/।$/, ""), chip = title && !red ? title.text : ""; let points = [], old = "";
        block.forEach((b, i) => {
          const t = b.text || "", m = POINT.exec(t); let demo = ""; if (m) { const s = t.slice(m[0].length).replace(/\*\*/g, "").replace(/\$[^$]*\$/g, "").trim(), l = /^(.{2,24}?)\s*(?:[:ঃ—–]|\s-\s)/.exec(s); points.push((l ? l[1] : s.split(/\s+/).slice(0, 4).join(" ").slice(0, 26)).replace(/,/g, " ").replace(/[।;]$/, "").trim()); points = points.filter(Boolean).slice(-5); if (points.length > 1) demo = "list:" + points.join(","); }
          else if (points.length > 1 && old.startsWith("list:") && i % 2) demo = old; if (!demo) { demo = o.demo === "set" ? "" : T.picture(t, secs, o.demo); if (demo === old && o.demo) demo = ""; } const main = !b.img && !demo; if (main) demo = o.demo || old || "show:📖,মন দিয়ে শোনো"; old = b.img ? old : demo;
          out.push(beat(own && !i ? { ...b, say: `${title.say} ${b.say || ""}`.trim() } : b, { ...(b.img ? {} : { demo }), ...(main && demo === o.demo ? { main: 1 } : {}), ...(chip ? { chip, chipColor: "purple" } : {}), ...(i ? {} : { head: 1 }) }));
        }); told = true;
      } title = null; block = [];
    };
    for (const b of beats) {
      if (b.kind === "title") { flush(); title = b; } else if (b.kind === "write") block.push(b);
      else { flush(); if (b.kind === "answer" && told && !o.mcq && !SUM(b.text || "")) { const h = out[out.length - 1], own = h.kind === "title" && h.tone !== "red" && out.pop(), named = own && spoken(own.text) === String(own.say || "").replace(/।$/, ""); out.push(beat(b, { ans: 1, main: 1, head: 1, demo: o.demo || "show:🎯,মূল কথা", chip: named ? own.text : "মূল কথা", chipColor: "green", pose: "thumbsup", fx: "party" })); } else out.push(b); }
    } flush(); return out;
  }

  function build(given, st) {
    const heal = M.mend(given), q = { ...heal.problem }; for (const k of ["title"]) q[k] = M.inline(q[k] || ""); if (q.options) q.options = Object.fromEntries(Object.entries(q.options).map(([k, v]) => [k, M.inline(v)])); if (q.parts) q.parts = q.parts.map((p) => ({ ...p, text: M.inline(p.text) }));
    if (!q.chapter && st.topic && root.Tales) q.chapter = root.Tales.short(st.topic.topic || st.topic.ch, 30).replace(/…$/, "");
    const story = st.layout === "story", seed = hash(q.title || q.num || 1), len = st.length || "normal", beats = [], add = (b) => (beats.push({ id: rid(), ...b }), b), max = story ? 38 : 40;
    const pick = (k, n = 0) => { const i = (seed + n) % TALK[k].length; return [TALK[k][i], TALK[k + "Say"] ? TALK[k + "Say"][i] : TALK[k][i]]; };
    const text = [q.title, q.chapter, ...(q.parts || []).map((p) => p.text)].join(" "), scenes = st.scenes && st.scenes.length ? st.scenes : ["village"], fit = TOPICS.filter(([id, re]) => scenes.includes(id) && re.test(text)).map((x) => x[0]), order = [...new Set([...fit, ...scenes.slice(seed % scenes.length), ...scenes])];
    let sc = 0; const scene = (next) => order[(next ? ++sc : sc) % order.length], name = (st.heroName || "").trim(), line = (t) => (name ? `${name}: “${t}”` : t);
    if (story) {
      const o = pick("open"); add({ kind: "story", scene: scene(), pose: "wave", move: "enter", x: 38, caption: line(o[0]), say: o[1], ...(q.chapter && q.chapter.length < 26 ? { chip: q.chapter, chipColor: ["red", "blue", "purple", "orange"][seed % 4] } : {}) });
    }
    add({ kind: "question", say: spoken(q.title && q.title.length > 420 ? q.title.slice(0, 420).replace(/\s\S*$/, "") : q.title || "ছবির প্রশ্নটা ভালো করে দেখো।") });
    if (story && len !== "short") { const d = pick("doubt", 1), i = pick("idea", 2); add({ kind: "story", scene: scene(1), pose: "think", move: "think", x: 30, camera: "close", bubble: { kind: "thought", text: d[0] }, say: d[1] }); add({ kind: "story", pose: "idea", move: "hop", x: 34, fx: "idea", bubble: { kind: "speech", text: i[0] }, say: i[1] }); }
    let mids = 0; const POSE = ["explain", "point", "write", "explain", "idea"];
    const bad = []; // steps whose numbers do not agree: told to the user, never explained away
    const page = (title, say, src, last, part) => { // the worked solution of one problem, or of one part of a CQ
      if (title) add({ kind: "title", text: title, say, pose: "explain", tone: "red" }); const words = root.Notes.prose(src), r = (words ? root.Notes.tell : explain)(src, { ...q, title: M.inline(q.title || ""), part: M.inline(part || "") }, { max, len, last, story, titled: !!title }); bad.push(...(r.bad || [])); let n = 0;
      if (!title && r.beats[0] && r.beats[0].kind !== "title") add(words ? { kind: "title", text: "উত্তর", say: "চলো, উত্তরটা দেখি।", pose: "explain" } : { kind: "title", text: "সমাধান", say: "চলো, ধাপে ধাপে সমাধান করি।", pose: "explain" });
      r.beats.forEach((b, i) => {
        add({ pose: POSE[i % POSE.length], ...b }); if (b.kind === "write") n++;
        if (story && len === "long" && n && n % 7 === 0 && b.kind === "write" && r.beats.length - i > 3) { const m = pick("mid", mids++); add({ kind: "story", scene: scene(1), pose: "thumbsup", move: "talk", x: 60, caption: line(m[0]), say: m[1] }); }
      });
      if (last && r.answer) { const s = spoken(r.answer).replace(/^অতএব,?\s*/, "").replace(/\s*উত্তর$/, ""); add({ kind: "answer", text: r.answer, say: words ? s : `তাহলে, ${s}।`, pose: "thumbsup", ...(r.tag ? { tag: r.tag } : {}) }); }
    };
    if (q.kind === "cq") {
      const P = q.parts.filter((p) => (p.answer || "").trim());
      P.forEach((p, i) => { if (i && story && len !== "short") { const m = pick("mid", mids++); add({ kind: "story", scene: scene(1), pose: i % 2 ? "point" : "happy", move: "talk", x: i % 2 ? 62 : 36, caption: line(m[0]), say: m[1], chip: `(${p.letter}) নম্বর`, chipColor: "blue" }); } page(size(p.text || "") < 64 && p.text ? `(${p.letter}) ${p.text}` : `(${p.letter}) নম্বরের উত্তর`, spoken(p.text), p.answer, i === P.length - 1, p.text); });
    } else if (q.kind === "mcq") {
      if ((q.solution || "").trim()) page("", "", q.solution, false);
      else { add({ kind: "title", text: "একটু ভাবো…", say: "উত্তরটা কী হবে, নিজে একবার ভেবে নাও।", pose: "think" }); add({ kind: "write", text: "৩ … ২ … ১ …", say: "তিন, দুই, এক!", tone: "red", hold: 3, pose: "think" }); }
      const o = (q.options || {})[q.answer] || ""; add({ kind: "answer", text: `সঠিক উত্তর: (${q.answer}) ${o}`.trim(), say: `সঠিক উত্তর ${q.answer}। ${spoken(o)}`, pose: "celebrate", fx: "party" });
    } else page("", "", q.solution, true);
    if (story) { const w = pick("win", 3); add({ kind: "story", scene: scene(1), pose: "celebrate", move: "hop", x: 50, fx: "party", caption: line(w[0]), say: w[1] }); }
    const e = TALK.end[seed % TALK.end.length], topic = topicOf(q); const calm = root.Notes.prose(q.kind === "cq" ? (q.parts || []).map((p) => p.answer).join("\n") : q.solution), key = len !== "short" && !calm && ideaOf(q.title + " " + (q.parts || []).map((p) => p.text).join(" "), q.solution || ""); add(key ? { kind: "end", text: key[2].includes("$") ? topic : key[2], caption: `$${key[1]}$`, say: `মনে রেখো, ${key[3].replace(/^[^।]*ভয় নেই।\s*/, "")}` } : { kind: "end", text: topic, caption: e, say: e });
    const done = { title: topic, head1: q.chapter || (q.kind === "math" && root.Notes.prose(q.solution) ? "প্রশ্ন ও উত্তর" : "সমাধান"), head2: q.num ? `প্রশ্ন ${bn(q.num)}` : "", question: q.kind === "cq" && [q.title, ...q.parts.map((p) => p.text)].join("").length < 620 ? [q.title, ...q.parts.map((p) => `(${p.letter}) ${p.text}`)].join("\n") : q.title, answer: q.answer || "", note: [heal.fixed.length ? "কপি করার সময় হারানো সূত্র ফিরিয়ে দিয়েছি: " + heal.fixed.join(", ") + "। প্রশ্নের সাথে মিলিয়ে নাও।" : "", bad.length ? "এই জায়গাগুলোর হিসাব মেলে না: " + [...new Set(bad)].slice(0, 4).join(", ") + "। কপি করতে গিয়ে ভগ্নাংশ বা √ হারিয়েছে কি না দেখো।" : ""].filter(Boolean).join(" "), beats };
    if (!story || !root.Stories || !root.Tales) return done;
    // the story: the ones the user picked for the topic, the topic's own, one the words of the question clearly name, or a general one
    const T = root.Tales, all = st.stories && st.stories.length === root.Stories.list.length, own = (st.tales || []).filter((x) => root.Stories.get(x)), near = own.length ? own : st.topic ? T.near(st.topic).map((t) => t.id) : [], g = near.length || !all ? null : T.guess(text + " " + (q.solution || ""));
    const P = root.Plots, prose = root.Notes.prose(q.kind === "cq" ? (q.parts || []).map((p) => p.answer).join("\n") : q.solution || ""), hand = st.topic && near.length && (T.get(near[0]) || {}).own, suits = hand || (st.topic && near.length && T.fits(T.get(near[0]), st.topic));
    // a story that grows out of the question itself, unless the user picked one or this very topic has a hand-made one for its theory
    if (P && all && !own.length && !(suits && prose && q.kind !== "mcq")) { const pid = P.pick({ title: [q.title, ...(q.parts || []).map((p) => p.text)].join(" "), solution: q.solution || "", options: q.kind === "mcq" ? q.options : null, prose, sub: st.topic && st.topic.sub, topic: st.topic && (st.topic.topic || st.topic.ch), turn: st.turn }); Object.assign(done, { options: q.kind === "mcq" ? q.options : {}, answer: q.kind === "mcq" ? q.answer : done.answer }); done.beats = play(done.beats, { mcq: q.kind === "mcq", topic: st.topic, demo: "set" }); return root.Stories.stage(done, pid, { name, topic: st.topic || undefined, short: len === "short" }); }
    const id = near.length ? near[(st.turn || 0) % near.length] : g ? g.id : root.Stories.choose(text, st.stories, st.turn), pic = id && root.Stories.get(id, st.topic);
    done.beats = play(done.beats, { mcq: q.kind === "mcq", topic: st.topic, demo: pic && pic.own ? "set" : pic && pic.demo ? pic.demo.replace(/\{N\}/g, name || root.Stories.HERO) : "" });
    return id ? root.Stories.stage(done, id, { name, guest: st.guestName, short: len === "short", topic: st.topic || undefined, scenes }) : done;
  }
  function topicOf(q) {
    const c = (q.chapter || "").replace(/^\s*(অধ্যায়|অনুশীলনী)\s*[-–:]?\s*[০-৯\d.]*\s*[-–:]?\s*/, "").trim(); if (c && c.length <= 30) return c;
    return { mcq: "আজকের MCQ", cq: "আজকের সৃজনশীল", math: root.Notes.prose(q.solution) ? "আজকের প্রশ্ন" : "আজকের সমস্যা" }[q.kind] || "আজকের প্রশ্ন";
  }

  root.Auto = { chain, build, explain, ready: solved, spoken, lines, formula, topicOf };
})(window);
