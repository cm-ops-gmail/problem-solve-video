// Drives the real app in headless Chrome on its own port: reading, editing, undo, sound, and a short MP4 of each layout.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { findChrome } from "../lib/render.js";

const PORT = 4399, U = `http://localhost:${PORT}`, dir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DATA = mkdtempSync(path.join(os.tmpdir(), "reel-test-")); // the system clears its temp folder itself
const load = (f) => JSON.parse(readFileSync(path.join(dir, "test", f)));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
let srv, b, g;
const until = async (f, ms = 15000) => {
  for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (await g.evaluate(f)) return;
  assert.fail("timed out: " + f);
};
const read = (t) => g.evaluate(async (x) => (await ReelExtract.fromText(x)).problems, t);
const status = (...a) => +execFileSync("curl", ["-s", "-o", "/dev/null", "-w", "%{http_code}", ...a]);

before(async () => {
  assert.ok(await fetch(U).then(() => false, () => true), `port ${PORT} is taken: another copy of the tool would lend the tests its real data`);
  srv = spawn("node", ["server.js"], { cwd: dir, env: { ...process.env, PORT, REEL_DATA: DATA }, stdio: "ignore" });
  for (let i = 0; i < 50 && !(await fetch(U).then(() => 1, () => 0)); i++) await wait(100);
  b = await puppeteer.launch({ executablePath: findChrome(), headless: "shell", args: ["--autoplay-policy=no-user-gesture-required"] });
  g = await b.newPage(); g.on("pageerror", (e) => errs.push(e.message));
  await g.setViewport({ width: 1500, height: 980 }); await g.goto(U); await until(() => !!window.Studio);
  await g.waitForSelector("#home [data-new]"); await g.click("#home [data-new]"); await g.waitForSelector("#picker .class-card"); await g.click("#picker [data-skip]"); await g.evaluate(() => { Studio.work.settings.layout = "story"; }); // home, then the class; most tests go straight to a question
});
after(async () => { if (b) await b.close(); srv.kill(); });

test("the server refuses other hosts, other sites and paths outside", async () => {
  assert.equal(status("-X", "POST", "-H", "Origin: http://evil.test", U + "/api/mix"), 403);
  assert.equal(status("--path-as-is", U + "/../server.js"), 404);
  assert.equal(status("-H", "Host: evil.test", U + "/"), 403);
});

test("reads MCQs, CQs and plain problems", async () => {
  let r = await read("১। পানির সংকেত কোনটি?\n(ক) $H_2O$ (খ) $CO_2$ (গ) $O_2$ (ঘ) $NaCl$\nউত্তর: (ক)\n২। আলোর বেগ কত?\n(ক) 1 (খ) 2 (গ) 3 (ঘ) 4\nউত্তর: গ");
  assert.deepEqual(r.map((q) => [q.kind, q.answer]), [["mcq", "ক"], ["mcq", "গ"]]);
  r = await read("প্রশ্ন-০১: একটি গাড়ি চলছে।\n(ক) বেগ কাকে বলে?\n(খ) ত্বরণ ব্যাখ্যা করো।\n(গ) সরণ নির্ণয় করো।\n(ঘ) গতি বিশ্লেষণ করো।\n১নং প্রশ্নের উত্তর\n(ক) সরণের হার।");
  assert.equal(r.length, 1); assert.equal(r[0].kind, "cq"); assert.equal(r[0].parts.length, 4); assert.equal(r[0].parts[0].answer, "সরণের হার।");
  // a short question right above a CQ must not become part of its stimulus, nor bring the CQ in twice
  r = await read("১২। ব্যষ্টিক অর্থনীতি কাকে বলে?\nউত্তর: ক্ষুদ্র অংশের আলোচনা।\nপ্রশ্ন-০১: আদিব সাহেব 'A' দেশে গেলেন।\n(ক) উৎপাদন সম্ভাবনা রেখা কী?\n(খ) পরস্পর পরিপূরক- ব্যাখ্যা কর।\n(গ) প্রকৃতি নির্ণয় কর।\n(ঘ) একই কি? বিশ্লেষণ কর।\n১নং প্রশ্নের উত্তর\n(ক) একটি রেখা।");
  const cqs = r.filter((q) => q.kind === "cq"); assert.equal(cqs.length, 1); assert.match(cqs[0].title, /^আদিব/); assert.equal(cqs[0].parts[0].answer, "একটি রেখা।");
  r = await read("1. Show that $a=b$\n2. Solve $x^2=4$\nSolution: $x=2$\n1. or minus two\n3. Find the area of a circle.");
  assert.deepEqual(r.map((q) => q.num), [1, 2, 3]); assert.match(r[1].solution, /minus two/);
});

test("reads worked exercises, run-together options and skips notes", async () => {
  let r = await read("প্রশ্ন-০১: ১৬ এর বর্গমূল কত?\nসমাধান: ১৬ = ৪ × ৪\nবর্গমূল ৪");
  assert.equal(r.length, 1); assert.match(r[0].solution, /বর্গমূল ৪/);
  r = await read("৩। বর্গমূল নির্ণয় কর:\n(ক) ৪৯\nসমাধান: ৭\n(খ) ৮১\nসমাধান: ৯");
  assert.deepEqual(r.map((q) => q.solution), ["৭", "৯"]); assert.match(r[1].title, /৮১/);
  r = await read("১। কোনটি অভেদ্য পর্দা?\n(ক) কোষপর্দাখ) কোষপ্রাচীরগ) পলিথিনঘ) মাছের পটকা\n২। আমি ব্যাপন কী, তা লিখতে পারি।");
  assert.deepEqual(r.map((q) => [q.kind, q.options && q.options["গ"]]), [["mcq", "পলিথিন"]]);
});

test("free mode: a storyboard from the written solution, without AI", async () => {
  const v = await g.evaluate(() => Auto.build({ kind: "math", title: "x² = 9 সমাধান করো।", solution: "x² = 9\n∴ x = ±3" }, { layout: "story", scenes: ["river", "city"], length: "normal", heroName: "রায়হান" }));
  assert.ok(v.beats.some((b) => (b.text || "").replace(/ /g, "") === "$x^{2}=9$")); assert.equal(v.beats.filter((b) => b.kind === "answer").length, 1); assert.equal(v.beats.at(-1).kind, "end");
  assert.match(v.beats.find((b) => (b.text || "").replace(/ /g, "") === "$x^{2}=9$").say, /স্কয়ার সমান 9/); assert.match(v.beats[0].caption, /^রায়হান/);
  assert.equal(await g.evaluate(() => Auto.ready({ kind: "math", title: "x", solution: "" })), false);
});

test("a named character is kept in the library and chosen from the search box", async () => {
  assert.equal(await g.evaluate(() => ["walk2", "Rayhan-thumbsup 1", "rayhan_think"].map((n) => People.guess(n + ".png")).join()), "walk2,thumbsup,think");
  await g.click("#people"); await g.type("#libName", "Rayhan"); await g.keyboard.press("Enter"); await until(() => People.lib.characters.length === 1);
  assert.equal(await g.evaluate(() => document.querySelectorAll('.po [data-p]').length), await g.evaluate(() => Reel.POSES.length));
  const f = path.join(DATA, "me.png"); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=300x400:d=1", "-frames:v", "1", f]);
  await (await g.$("#libRef")).uploadFile(f); await until(() => People.lib.characters[0].ref && document.querySelector('[data-a="ref"]')); await until(async () => !!((await (await fetch("/api/library")).json()).characters[0] || {}).ref);
  for (const k of await g.evaluate(() => { const c = People.lib.characters[0]; return [People.basePrompt(c), People.allPrompts(c), ...Reel.POSES.map((p) => People.posePrompt(c, p[0]))]; })) { assert.match(k, /SAME person/); assert.match(k, /semi-realistic 2D digital comic caricature/); assert.match(k, /reference/); }
  await g.click('[data-a="use"]'); await until(() => Studio.work.settings.charId); await until(async () => (await (await fetch("/api/library")).json()).characters.length === 1);
  await g.focus("#hero input"); await g.type("#hero input", "ray"); await g.keyboard.press("Enter"); await until(() => document.querySelector("#hero input").value === "Rayhan");
  await g.evaluate(() => (Studio.work.settings.charId = ""));
});

test("edit on the video, undo, drag, play", async () => {
  await g.type("#paste", "১। $x^2-5x+6=0$ সমাধান করো।\n২। বৃত্তের ব্যাসার্ধ 7 cm হলে ক্ষেত্রফল কত?");
  await g.click("#readPaste"); await until(() => document.querySelectorAll(".item").length === 2); await wait(300); // the page's own refresh comes first
  await g.evaluate(async (P, R) => {
    const w = Studio.work; w.name = "test"; w.settings.voice = "piya";
    w.projects[0].video = { ...P, layout: "notebook", options: {} };
    w.projects[1].video = { ...R, layout: "story", options: { ক: "20 s", খ: "25 s" } };
    w.projects.forEach(Studio.remember); await Studio.build(0); Studio.show(Studio.reel.items[3].end - 0.2);
  }, load("page.json"), load("story.json"));
  const text = () => g.evaluate(() => Studio.reel.items[2].beat.text), old = await text();
  const box = await (await g.$$(".r-ln .tx"))[1].boundingBox();
  await g.mouse.click(box.x + 20, box.y + box.height / 2);
  assert.equal(await g.evaluate(() => document.activeElement.textContent), old);
  await g.evaluate(() => getSelection().selectAllChildren(document.activeElement));
  await g.keyboard.type("$x+y=7$"); await g.keyboard.press("Enter");
  await until(() => Studio.reel.items[2].beat.text === "$x+y=7$");
  assert.ok(await g.$(".stale"), "the narration is flagged when its line changes");
  await wait(300); await g.click("#undo"); await wait(500); assert.equal(await text(), old);

  await (await g.$$(".item"))[1].click(); await until(() => Studio.reel && Studio.reel.story); await g.evaluate(() => Studio.show(3));
  const c = await (await g.$(".r-tt")).boundingBox(), was = await g.evaluate(() => Studio.reel.items[0].s.x), x = c.x + c.width / 2, y = c.y + c.height / 2;
  await g.mouse.move(x, y); await g.mouse.down(); await g.mouse.move(x + 50, y, { steps: 4 }); await g.mouse.up();
  await until(`Studio.reel.items[0].s.x > ${was + 5}`);
  await g.evaluate(() => void Studio.play()); await until(() => Studio.reel.time > 0.6, 25000); await g.evaluate(() => Studio.stop());
});

test("a new paste takes the place of the old one, which stays under earlier work", async () => {
  const old = await g.evaluate(() => Studio.work.id); await g.evaluate(() => { document.querySelector("#paste").value = ""; });
  await g.type("#paste", "১। WHO কী?\nসমাধান: WHO হলো বিশ্ব স্বাস্থ্য সংস্থা। এটি ১৯৪৮ সালে গঠিত হয়।"); await g.click("#readPaste");
  await until(() => document.querySelectorAll(".item").length === 1 && Studio.reel && JSON.stringify(Studio.reel.items.map((i) => i.beat)).includes("WHO"));
  assert.equal(await g.evaluate(() => Studio.reel.items[Studio.reel.index].beat.kind), "question", "the new question is on screen at once");
  assert.notEqual(await g.evaluate(() => Studio.work.id), old); assert.match(await g.evaluate(() => JSON.stringify(Studio.work.projects)), /WHO/);
  assert.match(await g.evaluate(() => JSON.stringify(Studio.reel.items.map((i) => i.beat))), /WHO/);
  await until(`fetch("/api/works").then((r) => r.json()).then((x) => JSON.stringify(x).includes("${old}"))`);
});

for (const [f, layout] of [["page.json", "notebook"], ["story.json", "story"]]) test(`MP4 of a ${layout} reel`, async () => {
  const body = JSON.stringify({ project: { ...load(f), layout, options: {} }, workspace: { scenes: ["river"] }, from: 2, to: 4, fps: 60 });
  const { job } = await (await fetch(U + "/api/render", { method: "POST", body })).json();
  let j; for (let i = 0; i < 200; i++) { j = await (await fetch(U + "/api/job/" + job)).json(); if (/done|error/.test(j.state)) break; await wait(150); }
  assert.equal(j.state, "done", j.error);
  const p = execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_entries", "stream=codec_name,width,height,nb_read_frames", "-of", "csv=p=0", path.join(DATA, "media/video", job + ".mp4")]).toString().trim().replace(/,$/, "");
  assert.equal(p, "h264,1080,1920,120");
});

test("a situation can be changed for the open video, and the hero's name follows", async () => {
  const lines = () => g.evaluate(() => JSON.stringify(Studio.cur().video.beats.filter((b) => b.kind !== "story").map((b) => b.text || ""))), was = await lines();
  assert.equal(await g.evaluate(() => document.querySelectorAll("#tales .scn").length), await g.evaluate(() => Stories.list.length + 1));
  assert.equal(await g.evaluate(() => document.querySelectorAll("#tales em").length), 1, "the open video's situation is marked");
  await g.evaluate(() => { const o = document.querySelector('#tales [data-id="boat"]'); if (o.classList.contains("on")) o.click(); }); await g.evaluate(() => document.querySelector('#tales [data-id="boat"]').click());
  await until(() => Studio.cur().video.story === "boat" && Studio.reel.items.some((i) => i.s.prop === "boat" && i.s.guest)); assert.equal(await lines(), was);
  await g.evaluate(() => document.querySelector('#tales [data-id="plot"]').click()); await until(() => Plots.has(Studio.cur().video.story)); assert.equal(await lines(), was); assert.equal(await g.evaluate(() => document.querySelector("#tales em").closest(".scn").dataset.id), "plot"); // and back again
  await g.evaluate(() => { const o = document.querySelector('#tales [data-id="boat"]'); if (o.classList.contains("on")) o.click(); }); await g.evaluate(() => document.querySelector('#tales [data-id="boat"]').click()); await until(() => Studio.cur().video.story === "boat" && Studio.reel.items.some((i) => i.s.prop === "boat"));
  await g.evaluate(() => { for (let t = 0; t < Studio.reel.total; t += 0.7) Studio.show(t); });
  await g.evaluate(() => { const c = People.lib.characters[0]; c.poses = { neutral: c.ref }; });
  await g.focus("#hero input"); await g.type("#hero input", "ray"); await g.keyboard.press("Enter"); await until(() => /Rayhan/.test(JSON.stringify(Studio.cur().video.beats)));
});
test("the home page is the first thing seen, never the work screen behind it", async () => {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(() => { window.SEEN = []; const f = () => { const m = document.querySelector("main"), h = document.querySelector("#home"); if (h) SEEN.push(m && m.getClientRects().length ? "work" : h.getClientRects().length ? "home" : "none"); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.setRequestInterception(true); p.on("request", (r) => (/topics\.json|api\/work/.test(r.url()) ? setTimeout(() => r.continue(), 700) : r.continue())); await p.goto(U); await p.waitForFunction(() => document.querySelector("#home [data-new]")); await p.click('#home [data-cls="class-8"]'); await p.waitForSelector("#picker:not([hidden])"); // a click before the topics are there still works
  const seen = await p.evaluate(() => SEEN); assert.equal(seen[0], "home"); assert.ok(!seen.includes("work")); await p.close();
});
test("class, subject and topic are chosen, then the pasted answer becomes that topic's story", async () => {
  const tap = (q) => g.evaluate((q) => document.querySelector(q).click(), q), seen = (q) => g.waitForSelector(q);
  await tap("#newWork"); await seen("#picker .class-card"); await tap('[data-cls="ssc"]'); await seen(".subject-card"); assert.equal(await g.evaluate(() => document.querySelectorAll(".subject-card .bookc svg").length), await g.evaluate(() => document.querySelectorAll(".subject-card").length));
  const subs = () => g.evaluate(() => [...document.querySelectorAll(".subject-card")].map((x) => x.dataset.sub)), all = await subs(); assert.equal(await g.evaluate(() => getComputedStyle(document.querySelector(".subject-list")).display), "block");
  for (const [k, has, not] of [["sci", "Physics", "Accounting"], ["hum", "Geography", "Physics"], ["biz", "Accounting", "Physics"], ["lang", "", "Physics"]]) { if (!(await g.evaluate((k) => !!document.querySelector(`[data-group="${k}"]`), k))) continue; await tap(`[data-group="${k}"]`); const l = await subs(); assert.ok(l.length && l.length < all.length); if (has) assert.ok(l.some((x) => x.startsWith(has)), k + " " + l); assert.ok(!l.some((x) => x.startsWith(not)), k + " " + l); } await tap('[data-group=""]'); assert.deepEqual(await subs(), all);
  await tap('[data-sub="Physics"]'); await seen(".chapter-card"); await tap("[data-back]"); await seen(".subject-card"); await tap('[data-sub="Physics"]'); await g.type(".pk-find", "আর্কিমিডিস"); await seen("#pkList .topic-card"); await tap("#pkList .topic-card");
  // the write page shows how to give each kind, with an example of this subject
  await seen("#pkText"); const ex = []; for (const k of ["mcq", "cq", "solve", "explain"]) { await tap(`#picker [data-kind="${k}"]`); await seen(`#picker [data-kind="${k}"].on`); await seen("#pkText"); ex.push(await g.evaluate((k) => Examples.get(k, "Physics"), k)); } assert.equal(new Set(ex).size, 4);
  await tap("#picker [data-make]"); assert.ok(await g.$eval("#pkMsg", (e) => e.textContent)); // nothing pasted yet
  await g.evaluate(() => { document.querySelector('#layout [data-v="story"]').click(); const x = document.getElementById("pkText"); x.value = "১। বস্তু পানিতে ভাসে কেন?\nসমাধান: তরল বস্তুর উপর উপরের দিকে বল দেয়, একে প্লবতা বলে।\nবস্তুর ওজন প্লবতার চেয়ে কম হলে বস্তুটি ভেসে ওঠে।\nতাই জাহাজ ভাসে।"; x.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector('#picker [data-kind="solve"]').click(); });
  await seen('#picker [data-kind="solve"].on'); await tap("#picker [data-make]");
  await until(() => document.getElementById("picker").hidden); assert.match(await g.$eval("#tpNow", (e) => e.textContent), /এসএসসি.*পদার্থবিজ্ঞান.*আর্কিমিডিস/s);
  assert.ok(await g.evaluate(() => document.querySelectorAll("#ownTales .scn").length) > 0);
  await until(() => { const v = Studio.cur() && Studio.cur().video; return v && /পানিতে ভাসে/.test(v.question) && Studio.reel && v.beats[0].set; });
  const v = await g.evaluate(() => { const v = Studio.cur().video; return { topic: v.topic.topic, kinds: v.beats.map((b) => b.kind), set: v.beats.filter((b) => b.told).map((b) => b.set), told: v.beats.filter((b) => b.told).length }; }); assert.match(v.topic, /আর্কিমিডিস/); assert.ok(v.set.every(Boolean)); assert.ok(new Set(v.set).size >= 2); assert.ok(v.told >= 3); assert.ok(!v.kinds.includes("write"));
  // the same lines are written on the page, and can be edited there
  await g.evaluate(() => document.querySelector('#layout [data-v="notebook"]').click()); await until(() => Studio.reel && !Studio.reel.story && document.querySelectorAll("#stage .r-ln").length >= 3);
  await g.evaluate(() => { const b = Studio.cur().video.beats.find((x) => x.told); document.querySelector(`#beats [data-id="${b.id}"] .hd`).click(); const t = document.querySelector('#beats .beat.on [data-k="text"]'); t.value = "বদলানো লাইন"; t.dispatchEvent(new Event("input", { bubbles: true })); });
  assert.equal(await g.evaluate(() => Studio.cur().video.beats.find((x) => x.told).caption), "বদলানো লাইন"); await until(() => /বদলানো/.test(document.getElementById("stage").textContent));
});

test("new work opens at once even while voices are being made, and the old work is saved", async () => {
  await g.evaluate(() => { window.realFetch = fetch; window.held = 0; window.cut = 0; window.fetch = (u, o) => (/api\/voice/.test(u) ? new Promise((_, no) => { held++; if (o && o.signal) o.signal.addEventListener("abort", () => { cut++; no(new DOMException("", "AbortError")); }); }) : realFetch(u, o)); window.oldId = Studio.work.id; });
  await g.evaluate(() => { const s = Studio.work.settings; s.voice = "nabanita"; document.getElementById("paste").value = "১। গাছ কী দেয়?\nসমাধান: গাছ অক্সিজেন দেয়।"; document.getElementById("readPaste").click(); }); await until(() => window.held > 0);
  const id = await g.evaluate(() => { const id = Studio.work.id; document.getElementById("newWork").click(); return document.getElementById("picker").hidden ? "" : id; }); assert.ok(id); await until(() => window.cut === window.held);
  let st = 0; for (let i = 0; i < 50 && st !== 200; i++) { await wait(100); st = (await fetch(U + "/api/work/" + id)).status; } assert.equal(st, 200); await g.evaluate(() => { window.fetch = realFetch; document.querySelector("#picker [data-skip]").click(); });
});
test("home page, then a topic and the khata: chapter and topic stand on the page, and stay right when the topic changes", async () => {
  const tap = (q) => g.evaluate((q) => document.querySelector(q).click(), q), heads = () => g.evaluate(() => { const v = Studio.cur().video; return [v.head1, v.head2, v.title, v.beats.at(-1).text]; });
  await g.evaluate(() => { Studio.work.settings.layout = "story"; }); await tap("#homeBtn"); await g.waitForSelector("#home .hm-work"); await until(() => Home.reel && Home.reel.total > 5); assert.equal(await g.evaluate(() => getComputedStyle(document.querySelector("main")).display), "none");
  await tap('#home [data-cls="class-8"]'); await g.waitForSelector('[data-sub="Mathematics"]'); assert.equal(await g.evaluate(() => Home.isOpen), false); await tap('[data-sub="Mathematics"]'); await g.waitForSelector(".chapter-card"); await g.evaluate(() => document.querySelectorAll(".chapter-card")[1].click()); await g.waitForSelector(".topic-card:not(.whole)"); await tap(".topic-card:not(.whole)");
  await g.waitForSelector("#pkText"); await tap('[data-kind="solve"]'); assert.equal(await g.$eval(".pk-style .on", (e) => e.dataset.style), "notebook"); /* the last work was a story: a topic still starts as the khata */ await g.evaluate(() => { document.getElementById("pkText").value = "১। 2 + 3 কত?\nসমাধান:\n2 + 3 = 5\nউত্তর: 5"; }); await tap("[data-make]");
  await until(() => Studio.cur() && Studio.cur().video && Studio.reel && !Studio.reel.story && Picker.isOpen === false); const N = (l) => l.map((x) => x.normalize("NFC")), t = "মুনাফা ও সরল মুনাফার হার";
  assert.deepEqual(N(await heads()), N(["গণিত · মুনাফা", t, t, t])); assert.equal(await g.evaluate(() => document.querySelector("#stage .r-h2").textContent.normalize("NFC")), t.normalize("NFC")); assert.equal(await g.evaluate(() => Studio.work.name.normalize("NFC")), t.normalize("NFC"));
  // another topic: the headings follow, but not the one the user wrote
  await g.evaluate(() => { Studio.cur().video.head1 = "আমার খাতা"; }); await tap("#tpChange"); await g.waitForSelector(".topic-card:not(.whole)"); await g.evaluate(() => document.querySelectorAll(".topic-card:not(.whole)")[1].click()); assert.deepEqual(N((await heads()).slice(0, 2)), N(["আমার খাতা", "সরল মুনাফা সংক্রান্ত সমস্যা সমাধান"])); await g.evaluate(() => Picker.hide());
});

test("the Teacher Insights voice speaks offline and gives word times", async () => {
  const say = (text) => fetch(U + "/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ id: "a", text }, { id: "b", text: "চলো, শুরু করি।" }], voice: "teacher", speed: 0 }) }).then((r) => r.json()), t = "লবের বর্গমূল সাত, আর হরের বর্গমূল আট।", { a, b } = await say(t);
  assert.ok(a.dur > 2 && a.dur < 8 && b.dur > 0.5 && b.dur < a.dur, JSON.stringify([a.dur, b.dur])); assert.equal(a.marks.length, t.split(" ").length); a.marks.forEach((m, i) => assert.ok(m[2] >= m[1] && (!i || m[1] >= a.marks[i - 1][1])));
  assert.equal(await g.evaluate(() => document.querySelector("#voice").options[0].value), "teacher");
});

test("the Bangladeshi woman's voice speaks offline, and every word keeps its time", async () => {
  const say = (voice, text) => fetch(U + "/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ id: "a", text }], voice, speed: 0 }) }).then((r) => r.json()).then((r) => r.a), t = "ঔষধ কী? ৩ ঘণ্টায় ট্রেনটি যায় ৬০ কিলোমিটার!", a = await say("apa", t), b = await say("teacher", t);
  assert.ok(a.dur > 3 && a.dur < 10, String(a.dur)); assert.notEqual(a.key, b.key); assert.equal(a.marks.length, t.split(" ").length); a.marks.forEach((m, i) => assert.ok(m[2] >= m[1] && (!i || m[1] >= a.marks[i - 1][1])));
  assert.ok(await g.evaluate(() => !!document.querySelector('#voice [value="apa"]')));
});

test("no page errors", () => assert.deepEqual(errs, []));
