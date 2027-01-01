import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { speakable, wordMarks } from "../lib/audio.js";
import { tidy } from "../lib/gemini.js";

test("the voice never reads LaTeX, emoji or markup", () => {
  assert.equal(speakable("সেক $\\theta$ 🎉 = ১"), "সেক = ১");
  assert.equal(speakable("$$"), "");
});
test("AI lives only in the optional Gemini maker, and nothing else talks to one", () => {
  const dir = path.dirname(path.dirname(fileURLToPath(import.meta.url))), own = ["lib/gemini.js", "public/js/gemini.js", "public/js/core/gemini.js", "public/js/cloud.js"], files = ["server.js", "public/index.html", ...["lib", "public/js", "public/scrape"].flatMap((d) => readdirSync(path.join(dir, d), { recursive: true }).filter((f) => /\.\w+$/.test(f) && !/\.pyc$/.test(f)).map((f) => d + "/" + f))].filter((f) => !own.includes(f));
  for (const f of files) assert.doesNotMatch(readFileSync(path.join(dir, f), "utf8"), /claude|anthropic|openai|ollama|chatgpt|googleapis|api\/gemini/i, f);
  for (const f of files.filter((f) => !["server.js", "public/index.html", "public/js/app.js"].includes(f))) assert.doesNotMatch(readFileSync(path.join(dir, f), "utf8"), /gemini/i, f);
});
test("word times: a pause in the voice is a pause on the screen", () => {
  const m = wordMarks("চলো, ৫ যোগ ৩ সমান ৮ হয়। তাহলে কত?", [["চলো", 0.1, 0.3], ["৫", 0.45, 0.25], ["যোগ", 0.75, 0.2], ["৩", 0.95, 0.2], ["সমান", 1.2, 0.3], ["৮", 1.5, 0.2], ["হয়", 1.7, 0.2], ["তাহলে", 2.9, 0.3], ["কত", 3.3, 0.3]], 0.1, 3.6);
  assert.equal(m.length, 9); assert.equal(m[0][1], 0); assert.ok(m[7][1] - m[6][2] > 0.25); for (let i = 1; i < m.length; i++) assert.ok(m[i][0] > m[i - 1][0] && m[i][1] >= m[i - 1][1]);
});
// ---------- the maker itself: the page's own files, run outside a browser ----------
globalThis.window = globalThis; globalThis.Reel = { plainLen: (s) => String(s || "").replace(/\\[a-zA-Z]+/g, "x").replace(/[{}$\\^_]/g, "").length };
for (const f of ["maths.js", "notes.js", "demos.js", "figures.js", "props.js", "life.js", "looks.js", "scenes.js", "places.js", "more-places.js", "own-places.js", "own-lands.js", "own-rest.js", "where.js", "words.js", "place.js", "compose.js", "examples.js", "tales.js", "tales/math.js", "tales/science.js", "tales/business.js", "tales/society.js", "drawn/class-6.js", "written/class-7.js", "written/class-8.js", "written/ssc.js", "written/ssc-2.js", "written/hsc-physics-1.js", "written/hsc-physics-2.js", "written/hsc-chemistry-1.js", "written/hsc-chemistry-2.js", "written/hsc-biology-1.js", "written/hsc-biology-2.js", "written/hsc-higher-math-1.js", "written/hsc-higher-math-2.js", "written/hsc-finance-1.js", "written/hsc-finance-2.js", "written/hsc-accounting-1.js", "written/hsc-accounting-2.js", "written/hsc-management-1.js", "written/hsc-management-2.js", "written/hsc-production-1.js", "written/hsc-production-2.js", "written/hsc-economics-1.js", "written/hsc-economics-2.js", "written/hsc-geography-1.js", "written/hsc-geography-2.js", "written/hsc-civics-1.js", "written/hsc-civics-2.js", "written/hsc-islamic-studies-1.js", "written/hsc-islamic-studies-2.js", "written/hsc-islamic-culture-1.js", "written/hsc-islamic-culture-2.js", "written/hsc-bangla-1.js", "written/hsc-ict.js", "written/hsc-bangla-2.js", "written/hsc-english-2.js", "written/hsc-english-1.js", "stories.js", "plots.js", "auto.js"]) (0, eval)(readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "public/js", f), "utf8"));
const M = globalThis.Maths, make = (title, solution, length = "long") => globalThis.Auto.build({ kind: "math", title, solution }, { layout: "notebook", length, scenes: ["village"] }), texts = (v) => v.beats.map((b) => b.text || "").join("\n");
test("a pasted solution that lost its fractions and roots gets them back, explained and checked", () => {
  const v = make("নিচের ভগ্নাংশগুলোর বর্গমূল নির্ণয় কর:\n(ক) ১৬৪", "ভগ্নাংশটির লব ১ এর বর্গমূল = ১= ১\nএবং হর ৬৪ এর বর্গমূল =৬৪ = ৮\n∴ ১৬৪ এর বর্গমূল = ১৬৪ = ১৮\n∴ নির্ণেয় বর্গমূল ১৮ (উত্তর)"), t = texts(v);
  assert.match(v.question, /\\frac\{১\}\{৬৪\}/); for (const x of ["\\sqrt{৬৪}", "\\sqrt{\\frac{১}{৬৪}}", "\\frac{\\sqrt{১}}{\\sqrt{৬৪}}", "\\frac{১}{৮}\\times \\frac{১}{৮}=\\frac{১}{৬৪}"]) assert.ok(t.includes(x), x);
  assert.doesNotMatch(t, /১৬৪|১৮/); assert.equal(v.beats.filter((b) => b.kind === "answer")[0].text, "∴ নির্ণেয় বর্গমূল $\\frac{১}{৮}$ (উত্তর)"); assert.match(v.note, /ফিরিয়ে/); assert.ok(v.beats.some((b) => /৮ গুণ ৮ সমান ৬৪/.test(b.say)));
});
test("numbers that prove nothing are left as they are", () => { const p = { kind: "math", title: "১৬৪ এর বর্গমূল কত?", solution: "বর্গমূল = ১৬৪ = ১৩" }; assert.equal(M.mend(p).problem, p); assert.match(make(p.title, p.solution).note, /মেলে না/); });
test("each step of an equation says what was done, and the answer is put back", () => {
  const v = make("সমাধান কর: 2x + 5 = 19", "2x + 5 = 19\nবা, 2x = 19 - 5\nবা, 2x = 14\nবা, x = 14/2\n∴ x = 7"), tags = v.beats.map((b) => b.tag).filter(Boolean).join(" ");
  assert.match(tags, /দুই পাশে \$-5\$/); assert.match(tags, /দুই পাশে \$\\div 2\$/); assert.match(texts(v), /2\(7\) \+5=19/); assert.equal(v.note, "");
});
test("no line of a solution is left out", () => { const L = ["প্রথম কথা হলো ক্ষেত্রফল লাগবে।", "ধরি, দৈর্ঘ্য a মিটার", "a × a = 49", "a = 7", "তাই বাগানের দৈর্ঘ্য পেলাম", "নির্ণেয় দৈর্ঘ্য 7 মিটার"], v = make("বাগানের দৈর্ঘ্য কত?", L.join("\n")), t = texts(v); for (const w of ["ক্ষেত্রফল", "ধরি", "49", "বাগানের", "নির্ণেয় দৈর্ঘ্য 7 মিটার"]) assert.ok(t.includes(w), w); });
test("typed maths is set as maths, dates and units are not", () => {
  assert.equal(M.inline("মান √(১/৬৪) হবে"), "মান $\\sqrt{\\frac{১}{৬৪}}$ হবে"); assert.equal(M.inline("$a$ = $b$"), "$a = b$"); for (const s of ["১২/০৫/২০২৪ তারিখ", "বেগ ৫ m/s হলে", "২ - ৩ ঘণ্টা", "মূল্য ১,২০০ টাকা"]) assert.equal(M.inline(s), s);
});
test("a step is only explained when the numbers agree", () => {
  assert.equal(M.why("12+5", "18").kind, "bad"); assert.equal(M.why("(x+3)^2", "x^2+6x+9").kind, "id"); assert.notEqual((M.why("(x+3)^2", "x^2+9") || {}).kind, "id"); assert.equal(M.same("২\\frac{৫}{১৮}", "\\frac{৪১}{১৮}"), true); assert.equal(M.same("2\\frac{x}{3}", "\\frac{2x}{3}"), true);
});
test("theory is told step by step: every word kept, with notes, bullets, tables and figures", () => {
  const src = "WHO এর পূর্ণরূপ World Health Organization।\nসংস্থাটির কাজ:\n• রোগ প্রতিরোধ করা\n• টিকা দেওয়া\n| রোগ | টিকা |\n| যক্ষ্মা | বিসিজি |\n[ছবি ১]\nসংস্থাটি ১৯৪৮ সালে গঠিত হয়। কারণ যুদ্ধের পরে রোগ ছড়িয়ে পড়েছিল। তাই সবাই মিলে এই সংস্থা গড়ে তোলে।";
  const v = globalThis.Auto.build({ kind: "math", title: "WHO সম্পর্কে লেখো।", solution: src, figures: ["data:image/png;base64,AA"] }, { layout: "notebook", length: "long", scenes: ["village"] }), t = texts(v).replace(/\*\*/g, "");
  for (const w of src.replace(/\[ছবি ১\]|[|•।:]/g, " ").split(/\s+/).filter(Boolean)) assert.ok(t.includes(w), w);
  assert.ok(v.beats.filter((b) => b.tag).length >= 2); assert.ok(v.beats.some((b) => b.img)); assert.equal(v.beats.filter((b) => /^\|/.test(b.text || "")).length, 2); assert.equal(v.beats.filter((b) => /^•/.test(b.text || "")).length, 2);
  for (const b of v.beats) assert.doesNotMatch(b.say || "", /[\\{}$*|]|undefined/);
});
test("chemistry and Typst formulas are set properly, ordinary letters are not", () => {
  assert.equal(M.inline("2H2 + O2 → 2H2O"), "$2\\mathrm{H_{2}} + \\mathrm{O_{2}}$ → $2\\mathrm{H_{2}O}$"); assert.equal(M.inline("Fe2+ আয়ন"), "$\\mathrm{Fe}^{2+}$ আয়ন");
  assert.equal(M.inline("A4 কাগজ, WHO, B2 ঘর"), "A4 কাগজ, WHO, B2 ঘর"); assert.match(M.inline("মান $frac(1, 2) = sqrt(x)$"), /\\frac\{1\}\{2\} = \\sqrt\{x\}/);
});
test("ions and electron shells are not read as powers", () => {
  const say = globalThis.Auto.spoken; assert.equal(say("$\\mathrm{Fe}^{2+}$ আয়ন"), "Fe 2 প্লাস আয়ন"); assert.match(say("$1s^{2} 2s^{2} 2p^{6}$"), /1s 2, 2s 2, 2p 6/); assert.match(say("$x^{2}$"), /স্কয়ার/);
});
test("a situation wraps any video: the solution stays word for word, names follow the hero", () => {
  const S = globalThis.Stories, q = { kind: "math", title: "2x = 8 সমাধান কর", solution: "2x = 8\nবা, x = 8/2\n∴ x = 4" }, keep = (v) => JSON.stringify(v.beats.filter((b) => b.kind !== "story").map(({ scene, look, ...b }) => b));
  assert.equal(S.choose("নৌকার বেগ", ["night", "boat"], 0), "boat"); assert.equal(S.choose("abc", [], 0), ""); assert.notEqual(S.choose("abc", ["night", "boat"], 0), S.choose("abc", ["night", "boat"], 1));
  for (const s of S.list) {
    const v = globalThis.Auto.build(q, { layout: "story", length: "normal", scenes: ["village"], stories: [s.id], heroName: "রায়হান" }), was = keep(v), text = () => JSON.stringify(v.beats);
    assert.equal(v.story, s.id); assert.ok(v.beats.filter((b) => b.kind === "story").length >= 5); assert.ok(v.beats.some((b) => b.face)); assert.match(text(), /রায়হান/); assert.doesNotMatch(text(), /\{[NG]\}|undefined/);
    assert.ok(S.rename(v, "করিম", "")); assert.doesNotMatch(text(), /রায়হান/); S.stage(v, "late", { name: "করিম" }); assert.equal(keep(v), was, s.id);
  }
});

const book = JSON.parse(readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "public/data/topics.json"), "utf8"));
for (const part of [1, 2, 3]) test(`every topic of the books has a story with a picture that can be drawn, part ${part} of 3`, () => { // every third topic each, so the parts can run side by side
  const drawn = new Map(), none = []; let n = 0;
  for (const [cls, sub, chs] of book.list) for (const [ch, topics] of chs) for (const topic of topics) {
    if (n++ % 3 !== part - 1) continue; const o = { cls, sub, ch, topic }, t = Tales.near(o)[0]; if (!t) { none.push([cls, sub, ch, topic].join(" / ")); continue; }
    if (!t.own && !drawn.has(t.demo)) { const d = Demos.make(Stories.named(t.demo, "রায়হান")); drawn.set(t.demo, !!d && !/NaN|undefined/.test(d.html)); } assert.ok(t.own || drawn.get(t.demo), t.demo);
    const v = Stories.stage({ title: "", beats: [{ id: "q", kind: "question", say: "" }, { id: "e", kind: "end", text: "", say: "" }] }, t.id, { name: "রায়হান", topic: o }), all = JSON.stringify(v.beats);
    assert.doesNotMatch(all, /\{N\}|undefined|রায়হান এর/, topic); const acts = v.beats.filter((b) => b.kind === "story"); assert.equal(acts.length, 4, topic); for (const b of acts) assert.ok(b.set && Props.parse(b.set).length, topic); assert.equal(v.topic.topic, topic);
  }
  assert.ok(n > 6900); assert.deepEqual(none, []);
});
const topic = { cls: "class-7", sub: "Bangladesh and Global Studies", ch: "", topic: "বাল্যবিবাহের ধারণা ও প্রভাব" }, tell = (solution, more) => Auto.build({ kind: "math", title: "বাল্যবিবাহের কারণ ব্যাখ্যা করো।", solution }, { layout: "story", length: "normal", scenes: ["village", "classroom"], stories: Stories.list.map((s) => s.id), topic, heroName: "রায়হান", ...more });
test("theory is played in the scene without the notebook, and no word is lost; sums still get the notebook", () => {
  const L = ["১৮ বছরের কম বয়সী মেয়ের বিয়েকে বাল্যবিবাহ বলে।", "বাল্যবিবাহের প্রভাব:", "• স্বাস্থ্যঝুঁকি: মা ও শিশুর মৃত্যুঝুঁকি বাড়ে।", "• শিক্ষা থেকে ঝরে পড়া: লেখাপড়া বন্ধ হয়ে যায়।", "তাই পরিবার ও সমাজকে সচেতন হতে হবে।"], v = tell(L.join("\n"));
  assert.ok(!v.beats.some((b) => ["title", "write", "answer"].includes(b.kind))); const all = v.beats.filter((b) => b.told).map((b) => [b.chip, b.caption].join(" ")).join(" ").replace(/\*\*/g, "");
  for (const w of L.join(" ").match(/[ঀ-৿]+/g)) assert.ok(all.includes(w), w); assert.ok(v.beats.every((b) => b.kind !== "story" || !b.demo || b.demo === "img" || Demos.make(b.demo))); assert.ok(v.beats.some((b) => /^list:/.test(b.demo || "")));
  const told = v.beats.filter((b) => b.told).map((b) => b.caption); Stories.stage(v, "rain", { name: "রায়হান" }); assert.deepEqual(v.beats.filter((b) => b.told).map((b) => b.caption), told); // another story, same lesson
  const m = tell("দেওয়া আছে, $P=500$\n$I=Prn$\n$I=500\\times3$\n$=1500$", { topic: { cls: "class-8", sub: "Math", ch: "", topic: "মুনাফা" } }); assert.ok(m.beats.filter((b) => b.kind === "write").length >= 3);
});
test("the ending of a name fits the name", () => { assert.equal(Stories.named("{N} এর ছাতা", "রায়হান"), "রায়হানের ছাতা"); assert.equal(Stories.named("{N} এর ছাতা, {N} কে দাও", "মিতা"), "মিতার ছাতা, মিতাকে দাও"); assert.equal(Stories.named("{N} এর ছাতা", "Fahad"), "Fahad-এর ছাতা"); });
test("a word's picture needs the whole word", () => {
  for (const t of ["ধাতব বন্ধন হলো আকর্ষণ বল", "অক্সিজেন ঋণাত্মক চার্জ পায়", "অর্থাৎ এটি একটি হ্যালোজেন"]) assert.doesNotMatch(Tales.picture(t, null), /🌳|💰/, t);
  assert.match(Tales.picture("সুন্দর বনের পাশে", null), /🌳/); assert.match(Tales.picture("কৃষকের ধান", null), /🌾/);
});

test("every Class 6 topic has its own drawn story and no two share one", () => {
  const seen = new Set(), words = new Set(); let n = 0;
  for (const [cls, sub, chs] of book.list) if (cls === "class-6") for (const [ch, topics] of chs) for (const topic of topics) {
    const o = { cls, sub, ch, topic }, r = Tales.near(o); n++; assert.equal(r.length, 1, topic); assert.ok(r[0].own, topic); seen.add(r[0].id); words.add(r[0].hook);
    for (const x of r[0].shots) { const l = Props.parse(x.set); assert.ok(l.length, topic); for (const a of l) { assert.ok(Props.draw(a).svg.length > 20, topic + " " + a.name); assert.ok(a.x > 100 && a.x <= 1120, topic + " " + a.name); } }
    const v = Stories.stage({ title: "", beats: [{ id: "q", kind: "question", say: "" }, { id: "w", kind: "write", text: "১", say: "" }, { id: "e", kind: "end", text: "", say: "" }] }, r[0].id, { name: "রায়হান", topic: o }); assert.doesNotMatch(JSON.stringify(v.beats), /\{N\}|undefined/, topic); assert.ok(v.beats.find((b) => b.id === "w").set);
  }
  assert.equal(n, 157); assert.equal(seen.size, n); assert.equal(words.size, n); assert.equal(Props.parse.bad, undefined);
  const back = Stories.stage(Stories.stage({ beats: [{ id: "w", kind: "write", text: "১", say: "" }] }, [...seen][0], {}), "boat", {}); assert.equal(back.beats.find((b) => b.id === "w").set, undefined);
});
test("typed MCQs are read in the usual styles", async () => {
  (0, eval)(readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "public/scrape/typed.js"), "utf8")); const T = ReelExtract.typedMcq, q = (t) => T(t).map((p) => [p.answer, p.options["ঘ"], p.solution]);
  assert.deepEqual(q("১। বলের একক কোনটি?\nক) জুল\nখ) নিউটন\nগ) ওয়াট\nঘ) প্যাসকেল\nউত্তর: নিউটন"), [["খ", "প্যাসকেল", ""]].map((x) => x.map((y) => y.normalize("NFC"))));
  assert.deepEqual(q("1. Capital?\n(a) Dhaka (b) Khulna (c) Sylhet (d) Bogura\nAnswer: a\nExplanation: It is Dhaka.\n2. Sea?\na) A b) B c) C d) D\nAns: d").map((x) => x[0]), ["ক", "ঘ"]);
  for (const k in Examples.all) { assert.deepEqual(Object.keys(Examples.all[k]), ["mcq", "cq", "solve", "explain"]); assert.ok(T(Examples.all[k].mcq).every((p) => p.answer && p.solution && Object.keys(p.options).length === 4), k); assert.equal((Examples.all[k].cq.match(/^[কখগঘ]\) /gm) || []).length, 8, k); } assert.equal(T("গাছ আমাদের বন্ধু।"), null);
});
test("every subject has examples of its own", () => {
  const list = JSON.parse(readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "public/data/topics.json"), "utf8")).list, F = (x) => Examples.family(x), seen = new Set(list.map((x) => F(x[1]))); assert.equal(seen.size, Object.keys(Examples.all).length);
  assert.deepEqual(["Higher Mathematics 1st Paper", "Science", "ICT", "Islamic History & Cultural Studies 1st Paper", "Finance and Banking 2nd Paper", "Production Management and Marketing 1st Paper", "Business Organization and Management 2nd Paper", "English 2nd Paper", ""].map(F), ["hmath", "sci", "ict", "islam", "finance", "market", "business", "eng2", "math"]);
});
test("every story scene shows what its own sentence says", () => {
  const names = (t) => Words.things(t).map((e) => e.name); assert.deepEqual(Words.bad(), []); assert.ok(Words.all().length > 300);
  assert.ok(names("গরুর পিঠে শালিক").includes("🐄")); assert.ok(!names("পাত্র গরম, চুলা তো নেই!").includes("chula")); assert.ok(!names("হত্যা কেন, ফল কী?").includes("🍎")); assert.ok(names("গাছে ফল ধরেছে").includes("🍎")); assert.ok(names("পতাকা উঠল, চোখ ভিজল").includes("flag")); assert.ok(!names("পতাকা উঠল, চোখ ভিজল").includes("🌧️"));
  assert.equal(Words.mood("দাদু ঘুমিয়ে পড়লেন"), "sleep"); assert.equal(Words.mood("কিছু একটা"), "");
  const s = Compose.shots({ sub: "Biology 1st Paper", ch: "", topic: "পরিবেশ" }, { hook: "গরু মাঠে দাঁড়িয়ে!", ask: "কেন?", idea: "এই তো।", end: "বাবা আম কিনল, সবাই খুশি!" });
  for (const i of [0, 1, 3]) assert.ok(s[i].startsWith("real; "), s[i]); assert.ok(s[0].includes("🐄")); assert.ok(s[1].includes("🐄"), "the question keeps the things of the line before"); assert.ok(s[3].includes("baba")); assert.ok(!s[3].includes("🐄"));
});
test("people have joints that can move, and the air of open places is alive", () => {
  for (const w in Figures.BASE) for (const m of ["", "talk", "happy", "wave", "sad", "worry", "shock", "think"]) { const s = Figures.draw(w, m), n = (c) => s.split(`class="${c}"`).length - 1; assert.deepEqual([n("wh"), n("ub"), n("hd"), n("fc"), n("mo"), n("ey"), n("lg"), s.split('class="am"').length - 1], [1, 1, 1, 1, 1, 2, 2, 2], w + m); assert.ok(!/undefined|NaN/.test(s), w + m); }
  const field = Life.make("field"), same = Life.make("field"); assert.ok(/data-life="bird"/.test(field.html) && /data-life="leaf"/.test(field.html)); assert.equal(field.html, same.html); assert.equal(Life.make("office"), null); assert.ok(/data-far="car"/.test(Life.make("city").html) && /data-far="boat"/.test(Life.make("river").html) && /data-far="pass"/.test(Life.make("market").html)); assert.ok(!/data-far="pass"/.test(Life.make("market", { calm: true }).html)); assert.ok(/data-life="glow"/.test(Life.make("roofnight").html));
  const shot = "card=মুনাফা/নয়@50,8; card=চাঁদা@70,8; 🌳@30", c = Props.cues(shot, [{ w: "সবাই", at: 1 }, { w: "চাঁদা,", at: 2.5 }, { w: "মুনাফার", at: 4 }]), at = Props.parse(shot).map((a) => c.get(a.key + "|" + a.art)); assert.deepEqual(at, [[4], [2.5], undefined]);
});
test("each pasted line is acted out with the things it names", () => {
  const o = { cls: "ssc", sub: "Physics", ch: "বল", topic: "নিউটনের সূত্র" }; for (let i = 0; i < 8; i++) for (const t of ["সূর্যের আলোতে উদ্ভিদ খাদ্য তৈরি করে।", "১৯৭১ সালে দেশ স্বাধীন হয়।", "গাড়ির বেগ বাড়ে, তাই জ্বালানি লাগে।"]) { const l = Compose.line(o, t, i); if (!l) continue; for (const a of Props.parse(l.set)) { assert.ok(a.x > 0 && a.x < 1200, l.set); assert.ok(Props.draw(a).svg.length > 20, l.set); } const tags = l.set.match(/t=[^@]+/g) || []; assert.equal(new Set(tags).size, tags.length, l.set); }
  assert.ok(Compose.line(o, "১৯৭১ সালে দেশ স্বাধীন হয়।", 0).set.includes("১৯৭১")); assert.equal(Compose.line(o, "এটা মনে রেখো।", 0), null);
});
test("a story of another topic never teaches its facts here", () => {
  const o = (sub, ch, topic) => ({ cls: "class-7", sub, ch, topic }), cap = (x) => { const t = Tales.near(x)[0]; return [Tales.fits(t, x), JSON.stringify(Tales.build(t.id, x))]; };
  const a = cap(o("Science", "পদার্থের গঠন", "ধাতু সংরক্ষণ")); assert.doesNotMatch(a[1], /বাঘ|সুন্দরবন|প্রজাতি/); const b = cap(o("Chemistry 1st Paper", "ল্যাবরেটরি", "pH মিটারে দ্রবণের pH নির্ণয়")); assert.equal(b[0], false); assert.match(b[1], /pH মিটার/); assert.doesNotMatch(b[1], /চিনি/);
  assert.equal(cap(o("Physics", "চল তড়িৎ", "ওহমের সূত্র"))[0], true); assert.equal(cap(o("Biology", "রক্ত", "রক্ত সঞ্চালন"))[0], true);
});
test("units stay upright and are said in words, letters of algebra are left alone", () => {
  const say = (t) => Auto.spoken(M.inline(t)); assert.equal(M.inline("a = 5 m/s2"), "$a =5$ m/s²"); assert.match(say("a = 5 m/s²"), /5 মিটার পার সেকেন্ড স্কয়ার/); assert.match(say("v = 20 ms^-1"), /20 মিটার পার সেকেন্ড$/); assert.match(say("m = 10 kg, F = 50 N"), /10 কেজি.*50 নিউটন/); assert.match(say("ঘনত্ব = 1000 kg/m³"), /কেজি পার ঘনমিটার/);
  for (const t of ["2m + 3 = 7", "5 m = 10", "2 m/n", "5 g + 3 g", "a/s = 2"]) assert.doesNotMatch(say(t), /মিটার|গ্রাম|সেকেন্ড/, t);
});
const HSC = { "Physics 1st Paper": 343, "Physics 2nd Paper": 367, "Chemistry 1st Paper": 205, "Chemistry 2nd Paper": 187, "Biology 1st Paper": 151, "Biology 2nd Paper": 202, "Higher Mathematics 1st Paper": 173, "Higher Mathematics 2nd Paper": 191, "Finance 1st Paper": 157, "Finance and Banking 2nd Paper": 147, "Accounting 1st Paper": 187, "Accounting 2nd Paper": 220, "Management 1st Paper": 147, "Business Organization and Management 2nd Paper": 125, "Production Management and Marketing 1st Paper": 161, "Production Management and Marketing 2nd Paper": 145, "Economics 1st Paper": 172, "Economics 2nd Paper": 187, "Geography 1st Paper": 144, "Geography 2nd Paper": 173, "Civics and Good Governance 1st Paper": 103, "Civics and Good Governance 2nd Paper": 111, "Islamic History & Cultural Studies 1st Paper": 101, "Islamic History & Cultural Studies 2nd Paper": 101, "Islamic History and Culture 1st Paper": 79, "Islamic History and Culture 2nd Paper": 77, "Bangla 1st Paper": 104, "ICT": 52, "Bangla 2nd Paper": 24, "English 2nd Paper": 17, "English 1st Paper": 312 }, hand = (cls, sub) => cls !== "hsc" || !!HSC[sub]; // the HSC books whose stories are all written by hand, with their number of topics
test("every Class 7, 8, SSC and finished HSC topic has its own hand-written story and picture, and no two share one", () => {
  const ids = new Set(), lines = new Set(), pics = new Set(); let n = 0; Props.parse.bad = undefined;
  for (const [cls, sub, chs] of book.list) if (cls !== "class-6" && hand(cls, sub)) for (const [ch, topics] of chs) for (const [i, topic] of topics.entries()) {
    const o = { cls, sub, ch, topic }, r = Tales.near(o); n++; assert.equal(r.length, topics.filter((x) => x === topic).length, topic); const t = r[topics.slice(0, i).filter((x) => x === topic).length]; assert.equal(Tales.get(t.id), t, topic); assert.ok(t.own, topic); ids.add(t.id); lines.add(t.shots.map((s) => s.text).join()); pics.add(t.shots[2].set);
    for (const s of t.shots) { const l = Props.parse(s.set); assert.ok(l.length, topic); for (const a of l) { assert.ok(a.x > 100 && a.x <= 1120, topic + " " + a.name); assert.ok(!/NaN|undefined/.test(Props.draw(a).svg) && Props.draw(a).svg.length > 20, topic + " " + a.name); } }
  }
  assert.equal(n, 1930 + Object.values(HSC).reduce((a, b) => a + b, 0)); assert.equal(ids.size, n); assert.equal(lines.size, n); assert.equal(pics.size, n); assert.equal(Props.parse.bad, undefined);
});
(0, eval)(readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "public/js/gemini.js"), "utf8"));
test("a Gemini story goes around the solution and never changes it", () => {
  const P = globalThis.Painter, v = globalThis.Auto.build({ kind: "math", title: "সমাধান কর: 2x + 5 = 19", solution: "2x + 5 = 19\nবা, 2x = 14\n∴ x = 7" }, { layout: "story", length: "normal", scenes: ["village"] }), core = (x) => JSON.stringify(x.beats.filter((b) => b.kind !== "story" || b.told).map((b) => [b.kind, b.text, b.caption, b.say, b.tag])), before = core(v), n = P.stepsOf(v).length, s = (when, step, more) => ({ when, step, place: "road", hero: true, others: [], pose: "talk", picture: "the hero " + when + step, motion: "walks", camera: "in", key: false, caption: "ক্যাপশন", say: "কথা", ...more });
  const st = tidy({ title: "ক", cast: [], places: [{ id: "road", look: "a road" }], shots: [s("open", 0), s("open", 0, { thought: "হুম?" }), s("step", 2), s("step", 99), s("between", 3), s("end", 0), s("nonsense", 0, { place: "moon" })] }, n);
  P.compose(v, st, "রায়হান"); assert.equal(core(v), before); assert.equal(v.beats[0].say, "কথা"); assert.ok(P.stepsOf(v).every((b) => b.shot)); assert.equal(new Set(v.beats.map((b) => b.id)).size, v.beats.length);
  const end = v.beats.findIndex((b) => b.kind === "end"); assert.ok(v.beats[end - 1].gem); assert.equal(P.order(P.shotsOf(v))[0].length, 1); P.compose(v, st, "রায়হান"); assert.equal(core(v), before); assert.equal(v.beats.filter((b) => b.gem).length, 5);
  const seen = tidy({ subject: "a road, 5 km", shots: [s("open", 0, { shows: "road 5 km long" })] }, n); assert.equal(seen.subject, "a road, 5 km"); P.compose(v, { ...seen, wish: "লাল গাড়ি" }, "রায়হান"); assert.equal(v.beats[0].shot.shows, "road 5 km long"); assert.equal(v.film.wish, "লাল গাড়ি");
  assert.throws(() => tidy({ shots: [] }, 3), /অসম্পূর্ণ/);
});
test("a free story is played on the studio's own stage, with only things it can draw", () => {
  const P = globalThis.Painter; assert.equal(P.stageOf("sromik.talk=সোজা গেলে হবে না!@84; dragon@60; nouka@60~.8!float; <b>x</b>; 🧊@50~2!shrink; hut@5; t=৫ m/s@62,40"), "sromik.talk=সোজা গেলে হবে না!@74; nouka@60~.8!float; 🧊@50~2!shrink; t=৫ m/s@62,40"); assert.equal(P.stageOf(undefined), "");
  const v = globalThis.Auto.build({ kind: "math", title: "সময় কত?", solution: "t = 100/5\n∴ t = 20" }, { layout: "story", length: "normal", scenes: ["village"] }), s = (when, step, set) => ({ when, step, place: "a", hero: true, picture: "x", caption: "ক", say: "ক", scene: "river", move: "run", face: "none", set });
  P.compose(v, tidy({ places: [{ id: "a", look: "" }], shots: [s("open", 0, "nouka@60"), s("step", 1, "t=১০০ ÷ ৫@62,40"), s("end", 0, "")] }, P.stepsOf(v).length), "রায়হান"); assert.equal(v.beats[0].set, "nouka@60"); assert.equal(v.beats[0].scene, "river"); assert.ok(P.stepsOf(v).every((b) => b.set && b.x === 20 && b.shot && !b.shot.url));
});

// ---------- stories that grow out of the question ----------
const nfc = (s) => s.normalize("NFC"), storyOf = (q, extra = {}) => globalThis.Auto.build(q, { layout: "story", length: "normal", scenes: ["village"], stories: Stories.list.map((s) => s.id), topic: null, turn: 0, ...extra });
test("the question's numbers get their right names, and what is asked is understood", () => {
  for (const [q, want, goal, id] of [
    ["একটি ট্রেন 60 km/h বেগে 3 ঘণ্টায় কত দূর যাবে?", "বেগ=60 km/h সময়=3 ঘণ্টা", "দূরত্ব", "travel"],
    ["৫০০ টাকার ৪ বছরের সরল মুনাফা ১০০ টাকা হলে মুনাফার হার কত?", "আসল=৫০০ টাকা সময়=৪ বছর সরল মুনাফা=১০০ টাকা", "মুনাফার হার", "bank"],
    ["একটি দ্রব্য ৩৮০ টাকায় বিক্রয় করায় ২০ টাকা ক্ষতি হলো। ক্রয়মূল্য কত?", "বিক্রয়মূল্য=৩৮০ টাকা ক্ষতি=২০ টাকা", "ক্রয়মূল্য", "shop"],
    ["10 kg ভরের বস্তুর উপর 50 N বল প্রয়োগ করলে ত্বরণ কত?", "ভর=10 kg বল=50 N", "ত্বরণ", "force"],
    ["পিতার বয়স ৪৫ বছর ও পুত্রের বয়স ১৫ বছর। তাদের বয়সের অনুপাত কত?", "পিতার বয়স=৪৫ বছর পুত্রের বয়স=১৫ বছর", "অনুপাত", "age"],
    ["রহিম সাহেব ব্যাংকে ১০,০০০ টাকা রাখলেন। ৫% হারে ২ বছর পর কত টাকা মুনাফা পাবেন?", "আসল=১০,০০০ টাকা হার=৫% সময়=২ বছর", "মুনাফা", "bank"]]) {
    assert.equal(Plots.facts(q).map((f) => f.label + "=" + f.value).join(" "), nfc(want)); assert.equal(Plots.goal(q), nfc(goal)); assert.equal(Plots.pick({ title: q, solution: "", prose: false }), "p-num-" + id);
  }
});
test("a number problem is lived through: need, plan, the used numbers light up, the real answer ends it", () => {
  const v = storyOf({ kind: "math", title: "একটি ট্রেন 60 km/h বেগে 3 ঘণ্টায় কত দূর যাবে?", solution: "দূরত্ব = বেগ × সময়\n= 60 × 3\n= 180 km\nউত্তর: 180 km" }), k = v.beats.map((b) => b.kind), use = v.beats.find((b) => /60 \\times 3/.test(b.text || "")), last = v.beats.filter((b) => b.kind === "story").at(-2);
  assert.equal(v.story, "p-num-travel"); assert.equal(k[0], "story"); assert.ok(k.indexOf("question") > 0 && k.indexOf("question") < k.indexOf("write")); assert.equal((use.set.match(/facton=/g) || []).length, 2); assert.match(v.beats.find((b) => b.kind === "answer").set, /goalok=180 km/); assert.match(last.caption, /180 km/);
});
test("every situation can be drawn, says nothing broken and leaves the solution alone", () => {
  const S = { num: ["দৈর্ঘ্য ৩০ মিটার ও প্রস্থ ২০ মিটার হলে ক্ষেত্রফল কত?", "ক্ষেত্রফল = ৩০ × ২০\n= ৬০০\nউত্তর: ৬০০ বর্গমিটার"], key: ["$x^2=4$ সমাধান করো।", "x² = 4\nx = 2\nউত্তর: x = 2"], why: ["শব্দ কীভাবে চলে?", "শব্দ মাধ্যমের কণার কম্পনে চলে।\nবাতাস না থাকলে শব্দ চলে না।"], duel: ["কোনটি মৌলিক সংখ্যা?", "৭ এর উৎপাদক কেবল ১ ও ৭।"] }, words = (v) => v.beats.filter((b) => b.kind !== "story" || b.told).map((b) => b.text || b.caption || ""), pick = Plots.pick; assert.ok(Plots.ids.length >= 30);
  try { for (const id of Plots.ids) for (const length of ["short", "normal", "long"]) {
    Plots.pick = () => id; Props.parse.bad = null; const [title, solution] = S[id.split("-")[1]], q = /duel/.test(id) ? { kind: "mcq", title, solution, options: { "ক": "৪", "খ": "৭", "গ": "৯", "ঘ": "৬" }, answer: "খ" } : { kind: "math", title, solution }, v = storyOf(q, { length }), all = JSON.stringify(v.beats);
    assert.equal(v.story, id); assert.doesNotMatch(all, /\{[ABNGRT]\}|undefined|NaN/, id); for (const b of v.beats) if (b.set) assert.ok(Props.parse(b.set).length, id); assert.ok(!Props.parse.bad, id + " " + Props.parse.bad); const t = words(v).join(" ").replace(/[*$]/g, ""); for (const w of /why|duel/.test(id) ? nfc(solution).split(/\s+/) : ["উত্তর"]) assert.ok(nfc(t).includes(w), id + " " + w);
  } } finally { Plots.pick = pick; }
});
test("everything stands where it really would, at its real size, and ideas never stand in the landscape", () => {
  const at = (set, scene, o) => Props.parse(Place.arrange(set, scene, { ground: 806, hero: 18, ...o })), one = (l, n) => l.find((a) => a.name === n), foot = (a) => 806 - a.y;
  const stop = at("bus@50; bhai@87", "stop"), bus = one(stop, "bus"); assert.ok(foot(bus) > 607 && foot(bus) < 711, "the bus is on the road"); assert.ok(300 * bus.s > 280 && 300 * bus.s < 460, "a bus is taller than a person at the same distance (" + 300 * bus.s + ")"); assert.equal(foot(one(stop, "bhai")), 806);
  const farm = at("🌳@50; apa@87", "farm"); assert.ok(foot(one(farm, "🌳")) < 640, "trees stand at the back"); const cake = one(at("🎂@50; dada@87", "home"), "🎂"); assert.equal(Math.round(foot(cake)), 536, "the cake is on the table"); assert.ok(cake.s < 1.2);
  assert.ok(one(at("🌳@50; arrow@60; t=আলো@70; apa@87", "village"), "megh"), "outside an idea is in a thought cloud"); assert.ok(one(at("🌳@50; arrow@60; t=আলো@70; apa@87", "classroom"), "pata"), "in a room it is on the board"); assert.ok(one(at("bus@50; apa@87", "river"), "megh"), "no bus on a river");
  const sky = at("⭐@48,50; ⭐@64,50; card=সপ্তর্ষি@66,6", "roofnight", { pic: true }); assert.equal(sky.filter((a) => a.name === "⭐").length, 2, "a star that is explained stays"); assert.ok(!one(at("🌍@50,20; ⭐@80,50!float; card=পৃথিবী@66,6", "roofnight"), "⭐") && !one(at("🌍@50,20; ⭐@80,50", "roofnight"), "⭐"), "glitter does not");
  for (const id of Plots.ids) { const p = Plots.get(id); assert.ok(Scenes.all[p.scene], id); }
  let n = 0; for (const [cls, sub, chs] of book.list) for (const [ch, ts] of chs) for (const topic of ts.slice(0, 3)) { const o = { cls, sub, ch, topic }, t = Tales.near(o)[0]; if (!t) continue; const v = Stories.stage({ title: "", beats: [{ id: "q", kind: "question", say: "" }] }, t.id, { name: "র", topic: o }); assert.ok(Scenes.know(v.beats[0].scene), topic + " " + v.beats[0].scene); for (const b of v.beats) if (b.set) { n++; const l = at(b.set, v.beats[0].scene); for (const a of l) { assert.ok(Number.isFinite(a.x + a.y + a.s) && a.s > 0, b.set); if (/^(?:t|red|green|arrow|card|tag|graph|bars|sign)$/.test(a.name) && !(a.name === "red" && a.label === "VS")) assert.ok(l.some((x) => x.name === "megh" || x.name === "pata"), topic + ": " + b.set); } } } assert.ok(n > 3000, String(n));
});
test("the people change with the topic, and stay the same within one", () => {
  const F = globalThis.Figures, a = F.cast("apa.talk@88; bhai=কী খবর?@70; 🍎@50", "topic one"), all = new Set(Array.from({ length: 60 }, (_, i) => F.WHO[F.vary("apa", "t" + i)].join()));
  assert.equal(a, F.cast("apa.talk@88; bhai=কী খবর?@70; 🍎@50", "topic one")); assert.notEqual(a, F.cast("apa.talk@88; bhai=কী খবর?@70; 🍎@50", "topic two")); assert.match(a, /^apa_\w+\.talk@88; bhai_\w+=কী খবর\?@70; 🍎@50$/); assert.ok(all.size > 50, String(all.size));
  for (const r of Object.keys(F.BASE)) for (let i = 0; i < 12; i++) for (const m of ["", "happy", "think"]) assert.doesNotMatch(F.draw(F.vary(r, "s" + i), m), /undefined|NaN/, r); for (let i = 0; i < 40; i++) assert.equal(F.WHO[F.vary("ma", "x" + i)][8], 1, "a mother stays a woman"); assert.deepEqual(Props.people, Object.keys(F.BASE));
  const who = (hook) => /;\s*([a-z]+)[.\w]*@88/.exec(Compose.shots({ sub: "Economics 1st Paper", ch: "", topic: "উপযোগ" }, { hook, ask: "কেন?", idea: "এই তো।", end: "শেষ!" })[0])[1]; assert.equal(who("জেলে জাল ফেলল!"), "jele"); assert.equal(who("নানি পিঠা বানালেন!"), "dadi");
});
test("the question screen is another one every time", () => {
  const L = globalThis.Looks, seen = []; for (let i = 0; i < L.names.length; i++) seen.push(L.make("s" + i, { n: L.next(), tone: "ask" }).kind); assert.equal(new Set(seen).size, L.names.length); assert.ok(L.names.length % 2, "two numbers a video still reach all of them");
  for (const n of L.names.keys()) for (const tone of ["ask", "win", "gray", "shock"]) { const k = L.make("same", { n, tone }); assert.deepEqual(k.layers.map((l) => l.src), L.make("same", { n, tone }).layers.map((l) => l.src)); for (const l of k.layers) { assert.doesNotMatch(decodeURIComponent(l.src), /undefined|NaN/, k.kind); if (l.move) assert.doesNotMatch(l.move(3.3), /undefined|NaN/); } }
  const v = storyOf({ kind: "math", title: "গতি কী?", solution: "অবস্থানের পরিবর্তনই গতি।" }); assert.ok(Number.isFinite(v.beats.find((b) => b.kind === "question").look));
});
test("an arrow always has clear ground between the things it joins", () => {
  for (const [a, b] of [["📈~2.4", "stall~1"], ["building=ব্যাংক~1", "factory~1"], ["pc~1.2", "💰~2.4"]]) for (const x of [18, 82]) { const l = Props.parse(Place.arrange(`${a.replace("~", "@48,11~")}; arrow=0||90@62,28; ${b.replace("~", "@78,11~")}`, "space", { ground: 806, hero: x })), w = l.find((q) => q.name === "arrow"), [A, B] = l.filter((q) => q.name !== "arrow" && q.name !== "megh" && q.name !== "pata").sort((p, q) => p.x - q.x), R = (q) => { const c = Place.box(q); return [q.x + c[0] * q.s, q.x + (c[0] + c[2]) * q.s]; }, n = +w.label.split("|")[2]; assert.ok(w.x >= R(A)[1] - 1 && w.x + n * w.s <= R(B)[0] + 1, [a, b, R(A), w.x, n * w.s, R(B)].join(" ")); assert.ok(n * w.s > 30); }
});
test("a grave topic is told without jokes or a party", () => {
  const v = storyOf({ kind: "math", title: "বাল্যবিবাহের কারণ ব্যাখ্যা করো।", solution: "দারিদ্র্য বাল্যবিবাহের প্রধান কারণ।\nসামাজিক নিরাপত্তার অভাবও একটি কারণ।" }); assert.ok(v.beats.every((b) => b.fx !== "party" && b.pose !== "celebrate")); assert.equal(v.story, "p-why-yard");
});

test("every hand-written story stands in a place of its own kind, and no place is used too often", () => {
  const use = {}, looks = new Set(); let n = 0, twins = 0;
  for (const [cls, sub, chs] of book.list) if (hand(cls, sub)) for (const [ch, ts] of chs) { let last = ""; for (const topic of ts) { const t = Tales.mine({ cls, sub, ch, topic })[0]; if (!t) continue; assert.ok(Scenes.all[t.scene] || (Scenes.all[Where.kind(t.scene)] && Own.read(Own.id(t.scene, { cls, sub, ch, topic, hook: "" }))), `${cls} ${sub} ${topic}: ${t.scene}`); const k = Where.kind(t.scene); use[k] = (use[k] || 0) + 1; looks.add(t.scene); n++; if (t.scene === last) twins++; last = t.scene; } }
  assert.ok(n > 2000, String(n)); assert.ok(Object.keys(use).length >= 80); assert.ok(looks.size >= 250, String(looks.size)); assert.ok(Math.max(...Object.values(use)) < n * 0.06); assert.ok(twins <= 25, String(twins));
  const at = (hook, topic) => Where.kind(Where.pick({ hook, topic, sub: "Civics", scene: "village" })); assert.equal(at("আদালতে বিচারক হাতুড়ি ঠুকলেন!", "আইন"), "court"); assert.equal(at("বন্দরে কনটেইনার নামছে!", "রপ্তানি"), "harbor");
  for (const s of Scenes.list()) assert.ok(!s.id.includes("~"));
});

test("every hand-written story has a background of its own, unlike any other", () => {
  const ids = new Set(), pictures = new Map(), plans = new Set(); let n = 0;
  for (const [cls, sub, chs] of book.list) if (hand(cls, sub)) for (const [ch, ts] of chs) for (const [i, topic] of ts.entries()) {
    const o = { cls, sub, ch, topic }, t = Tales.mine(o)[ts.slice(0, i).filter((x) => x === topic).length]; if (!t) continue; const id = Stories.stage({ title: "", beats: [{ id: "q", kind: "question", say: "" }] }, t.id, { name: "র", topic: o }).beats[0].scene, q = Own.read(id); n++;
    assert.ok(q, `${topic}: ${id}`); assert.equal(q.kind, Where.kind(t.scene), topic); ids.add(id); const { flip, ...P } = Own.plan(id); plans.add(JSON.stringify(P));
    const s = Scenes.svg(id).replace(/sc\d+_/g, "g"); assert.doesNotMatch(s, /NaN|undefined|\[object|=>/, id); assert.ok(!pictures.has(s), `${topic} looks like ${pictures.get(s)}`); pictures.set(s, topic); delete Scenes.all[id];
    if (P.top) for (const x of Places.zone(id).top || []) assert.ok(x > 0 && x < 1220, id);
  }
  assert.ok(n > 2000, String(n)); assert.equal(ids.size, n); assert.equal(pictures.size, n); assert.ok(plans.size > n * 0.95, `${plans.size} of ${n}`);
  // the same story always gets the same place back, and a story of 1952 has no flag of 1971
  const story = { cls: "ssc", sub: "BGS", ch: "1", topic: "ভাষা আন্দোলন", hook: "১৯৫২: রাজপথে মিছিল।", calm: true }, id = Own.id("rally~dawn!", story); assert.equal(id, Own.id("rally~dawn!", story)); assert.doesNotMatch(Scenes.svg(id), /#0b6e4f/);
});
