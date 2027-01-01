(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), rid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const KIND = { mcq: "MCQ", cq: "CQ", math: "অঙ্ক" }, BK = { story: "গল্প", question: "প্রশ্ন", title: "শিরোনাম", write: "লাইন", answer: "উত্তর", end: "শেষ" };
  const TONES = [["ink", "#17244d"], ["blue", "#1553b0"], ["red", "#cf2731"], ["green", "#187a35"], ["orange", "#d9560b"], ["purple", "#6d28b8"]];
  const fresh = () => ({ id: "w" + rid() + rid(), name: "নতুন কাজ", sel: null, projects: [], settings: { layout: "notebook", charId: "", subs: true, fps: 60, scenes: ["river", "classroom", "village", "city", "lab"], backgrounds: [], topic: null, tales: [], stories: Stories.list.map((s) => s.id), guestId: "", poses: {}, hero: "", voice: "teacher", voiceSet: 2, speed: 0, music: true, effects: true, length: "normal", ...(Cloud.on ? { fps: 30 } : {}) } });
  let work = fresh(), reel = null, playing = false, open = null, hist = {}, audioEl = new Audio(), buildNo = 0;
  const audio = new Map(); // project id -> { sig, durs, url }
  const solving = new Map(), renders = [];

  function toast(m, bad) { const t = $("toast"); t.textContent = m; t.className = "on" + (bad ? " bad" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ""), bad ? 7000 : 2800); }
  async function api(p, body, opt) { const r = await fetch(p, Object.assign(body !== undefined ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}, opt)).catch(() => { throw new Error(Cloud.on ? "ইন্টারনেট সংযোগ দেখো।" : "সার্ভার বন্ধ আছে। npm start চলছে কি না দেখো।"); }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "সমস্যা হয়েছে (" + r.status + ")"); return j; }
  async function follow(id, on) { for (;;) { const j = await api("/api/job/" + id); if (on) on(j); if (j.state === "done") return j.result; if (j.state === "error") throw new Error(j.error); await new Promise((r) => setTimeout(r, 700)); } }
  const cur = () => work.projects.find((p) => p.id === work.sel) || null, S = () => work.settings;
  // the chosen character: from the library, or the pictures an older work carried itself
  const hero = () => { const c = People.get(S().charId); if (c) return Object.keys(c.poses).length ? c : null; return Object.keys(S().poses).length ? { id: "old", name: "এই কাজের আগের চরিত্র", about: S().hero, poses: S().poses } : null; };
  const grounds = () => [...S().backgrounds, ...People.lib.backgrounds.filter((b) => !S().backgrounds.some((x) => x.id === b.id))];
  const space = () => { const c = hero(); return { scenes: S().scenes, backgrounds: grounds(), subs: S().subs, character: c ? { poses: c.poses } : null, guest: guest() ? { poses: guest().poses } : null }; };
  const guest = () => { const c = People.get(S().guestId); return c && Object.keys(c.poses).length ? c : null; }, heroName = () => (hero() && hero().id !== "old" ? hero().name : ""), guestName = () => (guest() ? guest().name : ""), tales = () => (S().stories = S().stories || Stories.list.map((s) => s.id));
  function renamed() { for (const p of work.projects) if (p.video && Stories.rename(p.video, heroName(), guestName())) remember(p); panel(); } // the names in the story follow the chosen character

  // ---------- saving ----------
  let saveT, quit = new AbortController(); // quit: stops voices being prepared for a work that has left the screen
  function save() { clearTimeout(saveT); $("saved").textContent = "সেভ হচ্ছে…"; saveT = setTimeout(saveNow, 600); }
  async function saveNow() { clearTimeout(saveT); saveT = 0; const w = work; try { await api("/api/work/" + w.id, undefined, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(w) }); if (w !== work) return; localStorage.setItem("reel.last", w.id); $("saved").textContent = "সেভ হয়েছে"; } catch (e) { $("saved").textContent = "সেভ হয়নি"; } }
  function remember(p) { const h = (hist[p.id] = hist[p.id] || { back: [], fwd: [] }), s = JSON.stringify(p.video); if (h.now === undefined) h.now = s; if (s !== h.now) { h.back.push(h.now); if (h.back.length > 80) h.back.shift(); h.now = s; h.fwd = []; } undoState(); }
  function undoState() { const p = cur(), h = p && hist[p.id]; $("undo").disabled = !(h && h.back.length); $("redo").disabled = !(h && h.fwd.length); }
  function step(from, to) { const p = cur(), h = p && hist[p.id]; if (!h || !h[from].length) return; h[to].push(h.now); h.now = h[from].pop(); p.video = JSON.parse(h.now); save(); refresh(); panel(); undoState(); }

  // ---------- step 1: questions ----------
  // a whole chapter or book: choose the ones to make videos of
  function pick(list, name) {
    const d = $("dlg"), on = new Set(), kinds = Object.keys(KIND).filter((k) => list.some((q) => q.kind === k)); let tab = kinds[0], find = "";
    const keyOf = list.map((q) => [q.num, bn(q.num || ""), q.chapter, q.board, q.title, ...Object.values(q.options || {}), ...(q.parts || []).map((x) => x.text)].join(" ").toLowerCase());
    d.innerHTML = `<div class="pick"><h2>কোনগুলোর ভিডিও বানাবে?</h2><div class="row"><div class="tabs">${kinds.map((k) => `<button class="btn sm" data-tab="${k}">${KIND[k]} ${bn(list.filter((q) => q.kind === k).length)}</button>`).join("")}</div><input id="pickFind" placeholder="খোঁজো: শব্দ, অধ্যায় বা নম্বর" aria-label="খোঁজো"></div><div class="pl" id="pickList"></div><div class="row"><button class="btn" data-a="close">বাতিল</button><span class="sp"></span><button class="btn cta" data-a="add"></button></div></div>`;
    const draw = () => { const hits = list.map((q, i) => i).filter((i) => list[i].kind === tab && keyOf[i].includes(find)); $("pickList").innerHTML = hits.slice(0, 120).map((i) => { const q = list[i]; return `<label class="pk"><input type="checkbox" data-i="${i}" ${on.has(i) ? "checked" : ""}><span><small class="mut">${esc([q.num && bn(q.num) + " নং", q.chapter, q.board].filter(Boolean).join(" · "))}</small><br>${q.title ? Reel.rich(q.title.slice(0, 200)) : "ছবির প্রশ্ন"}${q.image ? " 🖼" : ""}</span></label>`; }).join("") + (hits.length > 120 ? `<p class="mut">আরও ${bn(hits.length - 120)}টি আছে। খুঁজে ছোট করে নাও।</p>` : hits.length ? "" : `<p class="mut">কিছু মেলেনি।</p>`); d.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("cta", b.dataset.tab === tab)); foot(); };
    const foot = () => { const b = d.querySelector('[data-a="add"]'); b.disabled = !on.size; b.textContent = on.size ? `${bn(on.size)}টি যোগ করো` : "বেছে নাও"; };
    $("pickFind").oninput = (e) => { find = e.target.value.trim().toLowerCase(); draw(); };
    d.onchange = (e) => { if (e.target.dataset.i === undefined) return; const i = +e.target.dataset.i; e.target.checked ? on.add(i) : on.delete(i); foot(); };
    d.onclick = (e) => { const t = e.target.dataset; if (t.tab) { tab = t.tab; draw(); } if (t.a === "close") { d.close(); $("readMsg").textContent = ""; } if (t.a === "add") { d.close(); addProblems([...on].sort((a, b) => a - b).map((i) => list[i]), name, true); } };
    draw(); d.showModal();
  }
  const kindName = (q) => q.lesson ? "আজকের টপিক" : (q.kind === "math" && (Notes.prose(q.solution) || (!q.solution && !/[=√$²³]|নির্ণয়|সমাধান কর|মান কত/.test(q.title || ""))) ? "প্রশ্ন" : KIND[q.kind]);
  // figures go to the studio's own folder, so a video keeps a short address instead of the whole picture
  async function keepFigures(list) { for (const q of list) if (q.figures) for (let i = 0; i < q.figures.length; i++) if (/^data:/.test(q.figures[i])) { try { q.figures[i] = await art(await (await fetch(q.figures[i])).blob(), true); } catch (e) { console.warn("figure kept inline", e); } } }
  async function addProblems(list, name, picked) {
    if (!list.length) { $("readMsg").className = "msg err"; $("readMsg").textContent = "কোনো প্রশ্ন খুঁজে পাইনি। প্রশ্নের আগে ১। ২। নম্বর আছে কি না দেখো, অথবা এখানে পেস্ট করো।"; return; }
    if (list.length > 6 && !picked) return pick(list, name);
    $("readMsg").className = "msg"; $("readMsg").textContent = "সাজাচ্ছি…"; await keepFigures(list);
    // a new file or paste is a new piece of work: the one before it is saved and leaves the screen
    if (work.projects.length) { saveNow(); start({ ...fresh(), settings: JSON.parse(JSON.stringify(S())) }); }
    for (const q of list) work.projects.push({ id: "p" + rid(), problem: q, video: null });
    work.sel = (work.projects.find((x) => Auto.ready(x.problem)) || work.projects[0]).id;
    if (work.name === "নতুন কাজ" && name) { work.name = name; $("workName").value = name; }
    const names = list.map(kindName), bits = [...new Set(names)].map((k) => `${bn(names.filter((x) => x === k).length)}টি ${k}`), can = work.projects.filter((x) => Auto.ready(x.problem)); can.forEach((x) => makeFree(x, true));
    $("readMsg").className = "msg"; $("readMsg").textContent = `${bits.join(", ")} পেয়েছি।${can.length ? " ভিডিও তৈরি, ▶ চেপে দেখো।" : " সমাধান দিলে ভিডিও হবে।"}`; if (cur() && cur().video) warm(cur()); shown(); undoState();
  }
  async function readDocx(f) {
    if (!f) return; $("readMsg").className = "msg"; $("readMsg").textContent = "পড়ছি…";
    try { if (/\.doc$/i.test(f.name)) throw new Error("পুরোনো .doc ফাইল। Word-এ খুলে .docx হিসেবে সেভ করে দাও।"); const r = await ReelExtract.fromDocx(await f.arrayBuffer(), (m) => ($("readMsg").textContent = m)); await addProblems(r.problems, f.name.replace(/\.\w+$/, "")); }
    catch (e) { console.error(e); $("readMsg").className = "msg err"; $("readMsg").textContent = /zip|central/i.test(e.message) ? "এটা Word (.docx) ফাইল মনে হচ্ছে না।" : e.message; }
  }
  $("docx").onchange = (e) => { readDocx(e.target.files[0]); e.target.value = ""; };
  $("drop").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("docx").click(); } };
  for (const ev of ["dragover", "drop", "dragleave"]) $("drop").addEventListener(ev, (e) => { e.preventDefault(); $("drop").classList.toggle("over", ev === "dragover"); if (ev === "drop") readDocx(e.dataTransfer.files[0]); });
  // Word and web pages also put their formulas on the clipboard: take those, not the bare digits
  const KEYS = [["ভগ্নাংশ", "\\frac{", "}{}"], ["√", "\\sqrt{", "}"], ["∛", "\\sqrt[3]{", "}"], ["x²", "^{2}", ""], ["xⁿ", "^{", "}"], ["x₁", "_{", "}"], ["×", "\\times ", ""], ["÷", "\\div ", ""], ["°", "^{\\circ}", ""], ["θ", "\\theta ", ""], ["π", "\\pi ", ""], ["≤", "\\le ", ""], ["≥", "\\ge ", ""], ["∴", "∴ ", "", 1]];
  const inMath = (t) => (t.value.slice(0, t.selectionStart).match(/\$/g) || []).length % 2 === 1;
  function put(t, x, caret) { const at = t.selectionStart; t.setRangeText(x, at, t.selectionEnd, "end"); if (caret !== undefined) t.setSelectionRange(at + caret, at + caret); t.focus(); t.dispatchEvent(new Event("input", { bubbles: true })); }
  function maths(t) { // formula buttons above a box, and below it the lines as the video will set them
    if (t._m) return; t._m = 1; const bar = document.createElement("div"), see = document.createElement("div"); bar.className = "keys"; see.className = "see"; see.hidden = true;
    bar.innerHTML = KEYS.map(([n], i) => `<button type="button" class="btn sm" data-i="${i}" aria-label="${n} বসাও">${n}</button>`).join(""); t.before(bar); t.after(see);
    bar.onmousedown = (e) => e.preventDefault(); bar.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const i = e.target.dataset.i; if (i === undefined) return; const [, a, z, raw] = KEYS[i], sel = t.value.slice(t.selectionStart, t.selectionEnd), m = raw || inMath(t) ? "" : "$"; put(t, m + a + sel + z + m, m.length + a.length + sel.length + (sel && z.startsWith("}{") ? 2 : z ? 0 : m.length)); };
    let w; const draw = () => { const l = t.value.split("\n").filter((x) => x.trim()); see.hidden = !/[$√²³/^\\=]/.test(t.value); if (!see.hidden) see.innerHTML = `<small class="mut">ভিডিওতে যেমন দেখাবে</small>` + l.slice(0, 40).map((x) => `<div>${Reel.rich(Maths.inline(x))}</div>`).join(""); }; t.addEventListener("input", () => { clearTimeout(w); w = setTimeout(draw, 120); }); draw();
    t.addEventListener("paste", (e) => {
      const h = e.clipboardData.getData("text/html"), pic = [...e.clipboardData.files].find((f) => f.type.startsWith("image/")); if (pic && !e.clipboardData.getData("text/plain").trim()) { e.preventDefault(); return void pastePic(t, pic); } if (!h) return; let r; try { r = Maths.fromHtml(h); } catch (x) { console.error(x); return; }
      if (r.found || /^\||^• /m.test(r.text)) { e.preventDefault(); put(t, r.text); if (r.found) toast(`${bn(r.found)}টি সূত্রসহ পেস্ট হয়েছে।`); } else if (r.lost) toast("সূত্রগুলো ছবি হয়ে এসেছে, তাই পড়া গেল না। Word ফাইলটাই ওপরে দাও, অথবা বোতাম দিয়ে সূত্র লেখো।", 1);
    });
  }
  // pictures pasted among the text: "[ছবি ১]" marks the place
  let pasted = [];
  function giveFigures(list) { for (const q of list) { const all = [q.solution, ...(q.parts || []).map((x) => x.answer)].join("\n"); if (pasted.length && /\[ছবি/.test(all)) q.figures = pasted.slice(); const m = /\[ছবি\s*([০-৯\d]+)\]/.exec(q.title || ""); if (m) { q.image = pasted[Maths.latin(m[1]) - 1] || q.image; q.title = q.title.replace(/\s*\[ছবি\s*[০-৯\d]+\]\s*/g, "\n").trim(); } } return list; }
  async function pastePic(t, file) { try { const u = await art(file, true), l = t._figs ? t._figs() : pasted; l.push(u); const s = t.value.slice(0, t.selectionStart); put(t, `${s && !s.endsWith("\n") ? "\n" : ""}[ছবি ${bn(l.length)}]\n`); toast("ছবিটা যোগ হয়েছে। [ছবি] লেখাটা যেখানে থাকবে, ভিডিওতে সেখানেই আসবে।"); } catch (e) { toast(e.message, 1); } }
  maths($("paste"));
  // reads pasted text; `kind` is what the user said it is. Returns a message when it cannot be read that way
  async function readText(t, kind) {
    try {
      let list = kind === "explain" ? [] : (kind === "mcq" && ReelExtract.typedMcq(t, true)) || (await ReelExtract.fromText(t)).problems; const tp = T().topic || T().ch, plain = (title, body) => [{ kind: "math", num: 0, chapter: "", board: "", title, image: "", solution: body, ...(kind === "explain" ? { lesson: 1 } : {}) }];
      if (kind === "explain") list = tp ? plain(Tales.short(tp, 70).replace(/…$/, ""), t) : plain(t.split(/\n+/)[0], t.split(/\n+/).slice(1).join("\n") || t);
      if ((kind === "mcq" || kind === "cq") && !list.some((q) => q.kind === kind)) return kind === "mcq" ? "MCQ হিসেবে পড়া গেল না। ক) খ) গ) ঘ) অপশন আর “সঠিক উত্তর:” উদাহরণের মতো আছে কি না দেখো।" : "সৃজনশীল হিসেবে পড়া গেল না। উদ্দীপকের পরে ক) খ) গ) প্রশ্ন আলাদা লাইনে আছে কি না দেখো।";
      if (!list.length && t.length > 12) { const [a, ...b] = t.split(/\n+/); list = plain(a, b.join("\n")); }
      giveFigures(list); await addProblems(list); $("paste").value = ""; pasted = []; $("paste").dispatchEvent(new Event("input")); return "";
    } catch (e) { console.error(e); return e.message; }
  }
  $("readPaste").onclick = async () => { const t = $("paste").value.trim(); if (!t) return $("paste").focus(); const bad = await readText(t); if (bad) toast(bad, 1); };

  // ---------- the topic: class, subject, chapter, topic ----------
  const CLS = { "class-6": "ষষ্ঠ শ্রেণি", "class-7": "সপ্তম শ্রেণি", "class-8": "অষ্টম শ্রেণি", ssc: "এসএসসি (৯ম-১০ম)", hsc: "এইচএসসি (১১শ-১২শ)" };
  let book = { names: {}, list: [] }; const subName = Picker.subName, T = () => S().topic || {};
  function setTopic(t) {
    S().topic = t; S().tales = []; if (/^নতুন কাজ$|^$/.test(work.name) || work.name === work.auto) { work.name = work.auto = t.topic || Picker.chName(t.ch || "")[1] || work.name; }
    for (const p of work.projects) if (p.video && titled(p, 1)) remember(p); save(); settingsView(); if (cur() && cur().video) { refresh(); panel(); }
  }
  // the top of the page: "subject · chapter" and under it the topic. Words the user wrote there themselves stay
  function titled(p, late) {
    const t = T(), v = p.video, q = p.problem; if (!t.sub || !t.ch) return false; const was = v.heads || [v.head1, v.head2, v.title];
    const ch = Picker.chName(t.ch)[1].trim(), num = q.num ? `প্রশ্ন ${bn(q.num)}` : "", now = [`${Picker.subName(t.sub)} · ${ch}`, (t.topic || num).trim(), (t.topic || ch).trim()], end = v.beats.find((b) => b.kind === "end");
    if (late && !v.heads && v.head1 && ![q.chapter, "সমাধান", "প্রশ্ন ও উত্তর", Tales.short(q.chapter || "", 30).replace(/…$/, "")].includes(v.head1) && !v.beats.some((b) => b.kind === "end" && b.text === v.head1)) return false;
    if (end && (end.text === was[2] || (!late && v.layout === "notebook" && t.topic))) end.text = now[2]; ["head1", "head2", "title"].forEach((k, i) => { if ((v[k] || "") === (was[i] || "")) v[k] = now[i]; });
    if (t.topic && num && !v.badge.includes(num)) v.badge = `${v.badge} · ${num}`; v.heads = now; return true;
  }
  const pickTopic = (fresh, write, cls) => { stop(); Home.hide(); Picker.open({ book, cls, home: goHome, style: (v) => { if (v) { S().layout = v; save(); } return S().layout; }, now: S().topic, fresh, write, thumb: (id) => thumb(id), choose: (t) => { if (!work.projects.length) S().layout = "notebook"; /* a topic starts as the khata, whatever the last work was */ setTopic(t); }, tools: (t) => maths(t), hero: (el) => heroMenu(el), file: (f) => readDocx(f), send: async (t, kind) => { const bad = await readText(t, kind); if (!bad && Picker.isOpen) { Picker.hide(); settingsView(); } return bad; }, filmName: Painter.LABEL, film: async (t, kind, wish) => { Painter.wish(wish); if (!t && !topicOn()) return "আগে টপিক বেছে নাও, অথবা কনটেন্ট পেস্ট করো।"; const bad = t ? await readText(t, kind) : ""; if (bad) return bad; if (Picker.isOpen) { Picker.hide(); settingsView(); } if (!t) Painter.open(null); else if (cur() && $("dlg").open === false) film(cur()); return ""; }, done: (t) => { if (t) setTopic(t); else settingsView(); } }); };
  function film(p) { if (!Auto.ready(p.problem)) { toast("আগে সমাধানটা দাও, তারপর Gemini।"); return ask([p]); } if (!p.video) { makeFree(p); shown(); } Painter.open(p); }
  $("howTo").onclick = () => pickTopic(0, 1);
  $("tpChange").onclick = () => pickTopic(!T().sub);
  const topicPaint = [() => { const t = T(); $("tpNow").innerHTML = t.cls ? `<small>${esc([CLS[t.cls] || t.cls, t.sub && subName(t.sub)].filter(Boolean).join(" · "))}</small><b>${esc(t.topic || t.ch || "টপিক বাছা হয়নি")}</b>` : `<small>শ্রেণি, বিষয়, অধ্যায়, টপিক</small><b>এখনো বাছা হয়নি</b>`; $("tpChange").textContent = t.cls ? "বদলাও" : "বাছো"; }];
  const topicOn = () => (T().topic || T().ch ? S().topic : null), ownStories = () => (topicOn() ? Tales.find(topicOn(), 6) : []);

  // ---------- step 2: settings ----------
  const sceneUrl = {}; const thumb = (id) => (sceneUrl[id] = sceneUrl[id] || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(Scenes.svg(id)));
  function settingsView() {
    const s = S(); $("workName").value = work.name;
    for (const b of $("layout").children) { b.classList.toggle("on", b.dataset.v === s.layout); b.setAttribute("aria-pressed", b.dataset.v === s.layout); }
    $("sceneBox").hidden = s.layout !== "story"; heroPaint(); $("subsRow").hidden = s.layout !== "story"; $("subs").checked = s.subs; for (const k of ["voice", "speed", "length", "fps"]) $(k).value = s[k]; $("speedOut").value = (s.speed > 0 ? "+" : "") + s.speed + "%"; $("music").checked = s.music; $("effects").checked = s.effects;
    $("voiceNote").hidden = s.voice === "none"; $("voiceNote").textContent = s.voice === "teacher" ? (Cloud.on ? "টিচার ইনসাইটসের সেই কণ্ঠ।" : "টিচার ইনসাইটসের সেই কণ্ঠ। এই কম্পিউটারেই তৈরি হয়, কিছুই অনলাইনে যায় না।") : s.voice === "apa" ? (Cloud.on ? "বাংলাদেশি উচ্চারণের নারীকণ্ঠ।" : "বাংলাদেশি উচ্চারণের নারীকণ্ঠ। এই কম্পিউটারেই তৈরি হয়, কিছুই অনলাইনে যায় না।") : s.voice === "piya" ? "ম্যাকের নিজের কণ্ঠ, ইন্টারনেট লাগে না।" : "অনলাইন কণ্ঠে শুধু বলার লেখাটুকু Microsoft-এর সার্ভারে যায়।";
    const v = cur() && cur().video, mine = ownStories(), byTopic = mine.length > 0, on = byTopic ? s.tales : tales(), card = (t, demo, still = "") => `<button class="scn ${on.includes(t.id) ? "on" : ""}" data-id="${t.id}" aria-pressed="${on.includes(t.id)}"><img src="${thumb(t.scene)}" alt="">${still}${demo ? `<b class="pic">${demo}</b>` : ""}<span>${esc(t.name)}</span>${v && v.story === t.id ? "<em>এই ভিডিওতে</em>" : ""}</button>`;
    topicPaint.forEach((f) => f()); $("tpNote").textContent = s.layout === "notebook" && topicOn() ? "খাতার ওপরে অধ্যায় আর টপিকের নাম থাকবে।" : byTopic ? `এই টপিকের গল্প তৈরি: “${Tales.build(mine[0].id, topicOn()).name}”` : T().sub ? "এবার অধ্যায় বা টপিক বেছে নাও।" : ""; $("ownBox").hidden = !byTopic; $("ownWhat").textContent = byTopic ? (s.tales.length ? "" : "না বাছলে সবচেয়ে মানানসইটা নিজে থেকে আসে") : "";
    $("ownTales").innerHTML = mine.map((t) => { const b = Tales.build(t.id, topicOn()); if (b.sets) return card(b, "", Props.still(b.sets[0].set)); const d = Demos.make(t.demo.replace(/\{N\}/g, heroName() || Stories.HERO)); return card(b, d ? d.html : ""); }).join(""); if (byTopic) mine.forEach((t, i) => { if (t.own || window.Compose) return; const e = $("ownTales").children[i].querySelector(".pic"), d = Demos.make(t.demo.replace(/\{N\}/g, "")); if (e && d) d.tick(e, 2.4); });
    const plot = v && Plots.has(v.story), free = !s.tales.length && tales().length === Stories.list.length; $("tales").innerHTML = `<button class="scn ${free ? "on" : ""}" data-id="plot" aria-pressed="${free}"><img src="${thumb(plot ? Plots.get(v.story).scene : "village")}" alt=""><span>প্রশ্নের নিজের গল্প</span>${plot ? "<em>এই ভিডিওতে</em>" : ""}</button>` + Stories.list.map((t) => card(t)).join("");
    $("taleNote").textContent = byTopic ? "টপিক বাছা আছে, তাই টপিকের গল্পই চলবে। চাইলে এখান থেকেও একটা নিতে পারো। খোলা ভিডিওর গল্প বদলাতে যেকোনো কার্ড চাপো।" : on.length ? "প্রতিটি ভিডিও এগুলোর একটা পায়, প্রশ্নের সাথে মিলিয়ে। নতুন একটা চাপলে এই ভিডিওর গল্পও বদলে যায়, সমাধান একই থাকে।" : "কোনোটা বাছা নেই, তাই শুধু নিচের দৃশ্যগুলো চলবে।"; matePaint();
    $("scenes").innerHTML = Scenes.list().concat(grounds().map((b) => ({ ...b, own: 1 }))).map((c) => `<button class="scn ${s.scenes.includes(c.id) ? "on" : ""}" data-id="${esc(c.id)}" aria-pressed="${s.scenes.includes(c.id)}"><img src="${c.own ? esc(c.url) : thumb(c.id)}" alt=""><span>${esc(c.name)}</span>${c.own ? `<i class="x" data-del="1">✕</i>` : ""}</button>`).join("") + `<label class="scn add" style="display:grid;place-items:center">+ নিজের ছবি<input type="file" accept="image/*" hidden id="ownBg"></label>`;
    $("ownBg").onchange = async (e) => { try { const u = await art(e.target.files[0], true); const id = "own-" + rid(); People.lib.backgrounds.push({ id, name: "নিজের ছবি " + bn(grounds().length + 1), url: u }); People.save(); s.scenes.push(id); changed(); } catch (x) { toast(x.message, 1); } };
  }
  function changed(noBuild) { save(); settingsView(); if (!noBuild) refresh(); }
  async function art(file, keep) { if (!file) throw new Error("ছবি নেই"); return (await api("/api/cutout" + (keep ? "?keep=1" : ""), undefined, { method: "POST", body: file })).url; }
  const heroMenu = (el) => { const f = People.combo(el, () => { const c = People.get(S().charId) || hero(); return c ? { name: c.name, face: People.face(c) } : { name: "চরিত্র ছাড়া (টেন টেন)", face: "/assets/10ms-icon-logo-color.svg" }; }, (id) => { S().charId = id; if (!id) S().poses = {}; renamed(); changed(); if (id && !hero()) toast("এই চরিত্রের ছবি এখনো দেওয়া হয়নি। “ভান্ডার” খুলে ছবি দাও।", 1); }); f(); return f; }, heroPaint = heroMenu($("hero"));
  $("people").onclick = $("peopleTop").onclick = () => People.manage(S().charId, (id) => { S().charId = id; renamed(); changed(); });
  const matePaint = People.combo($("mate"), () => { const c = People.get(S().guestId); return c ? { name: c.name, face: People.face(c) } : { name: "আঁকা মাঝি / দোকানদার", face: "" }; }, (id) => { S().guestId = id; renamed(); changed(); if (id && !guest()) toast("এই সঙ্গীর ছবি এখনো দেওয়া হয়নি। “ভান্ডার” খুলে ছবি দাও।", 1); }, "আঁকা মাঝি / দোকানদার");
  $("ownTales").onclick = $("tales").onclick = (e) => {
    const b = e.target.closest("[data-id]"); if (!b) return; const own = ownStories().length > 0, l = own ? S().tales : tales(), id = b.dataset.id, p = cur(), v = p && p.video, had = l.includes(id), o = { name: heroName(), guest: guestName(), short: S().length === "short", topic: topicOn() || undefined, scenes: S().scenes };
    if (id === "plot") { // back to the story that grows out of the question itself
      S().tales = []; S().stories = Stories.list.map((s) => s.id); if (v && v.layout === "story") { Stories.stage(v, Plots.again(v), o); open = null; remember(p); panel(); refresh("q"); toast("প্রশ্নের নিজের গল্প ফিরে এসেছে।"); } save(); settingsView(); return;
    }
    if (had) l.splice(l.indexOf(id), 1); else l.push(id);
    if (v && v.layout === "story" && ((!had && v.story !== id) || (v.story === id && l.length))) { const pick = had ? Stories.choose(v.question, l, work.projects.indexOf(p)) : id; Stories.stage(v, pick, o); open = null; remember(p); panel(); save(); settingsView(); refresh("q"); toast(`গল্প বদলেছে: ${Stories.get(pick, v.topic).name}। আগেরটা চাইলে “ফিরাও” চাপো।`); } else { save(); settingsView(); }
  };
  $("scenePrompt").onclick = () => { const own = Scenes.list().filter((x) => S().scenes.includes(x.id)).map((x) => x.name); People.copy(People.scenePrompt(own.length ? own : ["গ্রামের পথ"]), "প্রম্পট কপি হয়েছে। ছবি বানিয়ে “+ নিজের ছবি”-তে দাও।"); };
  $("scenes").onclick = (e) => { const b = e.target.closest("button.scn"); if (!b) return; const s = S(), id = b.dataset.id; if (e.target.dataset.del) { s.backgrounds = s.backgrounds.filter((x) => x.id !== id); People.lib.backgrounds = People.lib.backgrounds.filter((x) => x.id !== id); People.save(); s.scenes = s.scenes.filter((x) => x !== id); } else s.scenes = s.scenes.includes(id) ? s.scenes.filter((x) => x !== id) : [...s.scenes, id]; if (!s.scenes.length) s.scenes = ["village"]; changed(); };
  $("layout").onclick = (e) => { const v = e.target.dataset.v; if (!v) return; S().layout = v; const p = cur(); if (p && p.video && p.video.layout !== v) { p.video.layout = v; remember(p); if (v === "story" && !p.video.beats.some((b) => b.kind === "story")) toast("এই ভিডিওতে গল্পের দৃশ্য নেই। দৃশ্য পেতে “আবার বানাও” চাপো।"); panel(); } changed(); };
  $("subs").onchange = (e) => { S().subs = e.target.checked; changed(); }; $("fps").onchange = (e) => { S().fps = +e.target.value; changed(1); };
  for (const k of ["voice", "length"]) $(k).onchange = (e) => { S()[k] = e.target.value; changed(k !== "voice"); };
  $("speed").oninput = (e) => { S().speed = +e.target.value; changed(1); }; $("music").onchange = (e) => { S().music = e.target.checked; changed(1); }; $("effects").onchange = (e) => { S().effects = e.target.checked; changed(1); };
  $("workName").onchange = (e) => { work.name = e.target.value.trim() || "নতুন কাজ"; save(); };
  $("tryVoice").onclick = async () => { if (S().voice === "none") return; $("tryVoice").disabled = true; try { const m = await voiceMix([{ id: "a", text: "কেমন আছো? চলো, আজকের অঙ্কটা মজা করে সমাধান করি।" }]); stop(); audioEl.src = m; await audioEl.play(); } catch (e) { toast(e.message, 1); } $("tryVoice").disabled = false; };
  async function voiceMix(items) { const v = await api("/api/voice", { items, voice: S().voice, speed: S().speed }); return (await api("/api/mix", { total: v.a.dur + 0.5, voices: [{ key: v.a.key, at: 0.1 }] })).url; }

  // ---------- step 3: videos ----------
  function listView() {
    const L = work.projects; $("count").textContent = L.length ? `${bn(L.length)}টি` : ""; const todo = L.filter((p) => !p.video && !solving.has(p.id)).length, ready = L.filter((p) => p.video).length;
    $("list").innerHTML = L.length ? L.map((p, i) => { const q = p.problem, s = solving.get(p.id); return `<div class="item ${p.id === work.sel ? "on" : ""}" data-id="${p.id}"><div class="hd"><b>${bn(i + 1)}.</b><span class="k ${q.kind}">${kindName(q)}</span><span class="st ${s ? "" : p.error ? "bad" : p.video ? "ok" : ""}">${s ? esc(s) + "…" : p.error ? "হয়নি" : p.video ? "তৈরি" : !Auto.ready(q) ? "সমাধান লাগবে" : "বাকি"}</span><span class="sp"></span><button class="x" data-do="del" aria-label="বাদ দাও">✕</button></div><div class="q">${q.image && !q.title ? `<img src="${esc(q.image)}" alt="">` : Reel.rich((q.title || "").slice(0, 170))}</div>${p.error ? `<p class="msg err">${esc(p.error)}</p>` : ""}<div class="do"><button class="btn sm ${p.video ? "" : "cta"}" data-do="make" ${s ? "disabled" : ""}>${p.video ? "আবার বানাও" : "ভিডিও বানাও"}</button>${!s ? `<button class="btn sm" data-do="sol">${Auto.ready(q) ? "সমাধান বদলাও" : "সমাধান দাও"}</button>` : ""}<button class="btn sm gem" data-do="film">✦ Gemini</button></div>${Painter.state(p) ? `<p class="mut">${esc(Painter.state(p))}</p>` : ""}</div>`; }).join("") : `<p class="mut">প্রশ্ন দিলে এখানে প্রতিটির আলাদা ভিডিও আসবে।</p>`;
    $("makeAll").hidden = !(L.length > 1 && (todo || ready > 1)); $("makeAll").textContent = todo ? `${todo === L.length ? "সবগুলোর" : `বাকি ${bn(todo)}টির`} ভিডিও বানাও` : `${bn(ready)}টি ভিডিও একসাথে ডাউনলোড`; $("makeAll").dataset.todo = todo;
  }
  $("list").onclick = (e) => { const it = e.target.closest(".item"); if (!it) return; const p = work.projects.find((x) => x.id === it.dataset.id), d = e.target.dataset.do; if (d === "del") { if (p.video && !it.dataset.sure) { it.dataset.sure = 1; toast("ভিডিওসহ বাদ যাবে। নিশ্চিত হলে আবার ✕ চাপো।"); return; } work.projects = work.projects.filter((x) => x !== p); if (work.sel === p.id) work.sel = (work.projects[0] || {}).id; save(); listView(); refresh(); panel(); return; } if (work.sel !== p.id) { work.sel = p.id; open = null; stop(); save(); listView(); refresh(0); panel(); undoState(); } if (d === "make") { if (p.video && !it.dataset.redo) { it.dataset.redo = 1; toast("তোমার সম্পাদনা মুছে নতুন করে হবে। নিশ্চিত হলে আবার চাপো।"); return; } go([p]); } if (d === "sol") ask([p]); if (d === "film") film(p); };
  $("makeAll").onclick = () => { if (+$("makeAll").dataset.todo) go(work.projects.filter((p) => !p.video && !solving.has(p.id))); else work.projects.filter((p) => p.video).forEach((p) => download(p)); };
  const letter = (s) => (/[কখগঘঙ]/.exec(s || "") || [""])[0];
  function adopt(q, r, layout) { const mcq = q.kind === "mcq"; return { ...r, layout, badge: q.board ? `${kindName(q)} · ${q.board.replace(/[[\]]/g, "")}`.slice(0, 40) : kindName(q), options: mcq ? q.options : {}, optionImages: mcq ? q.optionImages : {}, image: q.image || "", answer: mcq ? letter(r.answer) || q.answer : r.answer }; }
  // storyboard from the written solution, on this computer
  function makeFree(p, quiet) { p.error = ""; const was = p.problem; p.problem = Maths.mend(was).problem; p.video = adopt(p.problem, Auto.build(was, { ...S(), stories: tales(), topic: topicOn(), heroName: heroName(), guestName: guestName(), turn: work.projects.indexOf(p) }), S().layout); titled(p); remember(p); if (!quiet) warm(p); if (cur() === p) open = null; }
  let poster = -1; // a video that was just opened shows its question; ▶ still plays it from the start
  function shown() { save(); listView(); settingsView(); refresh("q"); panel(); }
  // no solution in the file: write it here, one problem after another
  function ask(list) {
    const d = $("dlg"), one = list[0], q = one.problem, more = list.slice(1), area = (k, l, v, r) => `<label class="f">${l}<textarea rows="${r}" data-s="${k}" placeholder="প্রতি লাইনে একটা ধাপ। সূত্র $…$ এর মধ্যে বা সাধারণভাবে: x² + 5 = 9">${esc(v || "")}</textarea></label>`;
    d.innerHTML = `<div class="ask"><h2>সমাধানটা দাও${more.length ? ` <small class="mut">আরও ${bn(more.length)}টি বাকি</small>` : ""}</h2><div class="aq">${Reel.rich((q.title || "").slice(0, 400))}${q.image ? `<img src="${esc(q.image)}" alt="প্রশ্নের ছবি">` : ""}</div>${q.kind === "mcq" ? `<label class="f">সঠিক উত্তর<select data-s="answer"><option value="">বেছে নাও</option>${Object.keys(q.options).map((l) => `<option ${l === q.answer ? "selected" : ""} value="${l}">(${l}) ${esc(q.options[l])}</option>`).join("")}</select></label>${area("solution", "ব্যাখ্যা (ঐচ্ছিক)", q.solution, 4)}` : q.kind === "cq" ? q.parts.map((x, i) => area("p" + i, `(${x.letter}) ${esc(x.text.slice(0, 120))}`, x.answer, 3)).join("") : area("solution", "সমাধানের ধাপ", q.solution, 7)}<div class="row"><button class="btn" data-a="close">বন্ধ</button>${more.length ? `<button class="btn" data-a="skip">পরেরটা</button>` : ""}<span class="sp"></span><button class="btn cta" data-a="own">ভিডিও বানাও</button></div></div>`;
    const val = (k) => { const e = d.querySelector(`[data-s="${k}"]`); return e ? e.value.trim() : ""; }; d.onchange = null;
    d.onclick = (e) => {
      const a = e.target.dataset.a; if (!a) return; if (a === "close") return d.close(); if (a === "skip") return ask(more);
      const c = { ...q }; if (q.kind === "cq") c.parts = q.parts.map((x, i) => ({ ...x, answer: val("p" + i) })); else { c.solution = val("solution"); if (q.kind === "mcq") c.answer = val("answer"); }
      if (!Auto.ready(c)) return toast(q.kind === "mcq" ? "সঠিক উত্তরটা বেছে দাও।" : "অন্তত একটা ধাপ লেখো।", 1);
      one.problem = c; work.sel = one.id; makeFree(one); shown(); more.length ? ask(more) : d.close();
    };
    d.querySelectorAll("textarea[data-s]").forEach((t) => { t._figs = () => (q.figures = q.figures || []); maths(t); }); if (!d.open) d.showModal();
  }
  function go(list) { // the button on a card, or on all of them
    const can = list.filter((p) => Auto.ready(p.problem)), no = list.filter((p) => !Auto.ready(p.problem));
    can.forEach((p) => makeFree(p)); if (can.length) shown(); if (no.length) ask(no);
  }

  // ---------- preview ----------
  const sigOf = (v) => JSON.stringify([S().voice, S().speed, S().music, S().effects, v.layout, v.image ? 1 : 0, v.question, v.options, v.answer, !!hero(), S().scenes[0], v.beats], (k, x) => (k === "shot" ? undefined : x)); // a new picture changes nothing in the sound
  const soundOf = (p) => { const a = audio.get(p.id); return a && a.sig === sigOf(p.video) ? a : null; };
  let buildT;
  function refresh(t, wait) { clearTimeout(buildT); buildT = setTimeout(() => build(t).catch((e) => { console.error(e); toast("প্রিভিউ বানাতে সমস্যা: " + e.message, 1); }), wait || 0); }
  async function build(t) {
    const p = cur(), n = ++buildNo; busy(); $("empty").hidden = !!(p && p.video); $("download").disabled = $("play").disabled = !(p && p.video);
    if (!p || !p.video) { reel = null; $("stage").innerHTML = ""; $("segs").innerHTML = ""; $("clock").textContent = "0:00"; stop(); return; }
    stop(); if (!reel) busy("প্রিভিউ সাজাচ্ছি"); const opened = t === "q"; if (opened) t = 0; const keep = t === undefined ? (reel ? reel.time : 0) : t, a = audio.get(p.id), hold = document.createElement("div"); // built off screen, then swapped in, so typing does not flicker
    hold.style.cssText = "position:fixed;left:-6000px;top:0"; document.body.appendChild(hold);
    let r; try { r = await Reel.create(hold, p.video, space(), a && a.durs); } catch (e) { hold.remove(); throw e; }
    if (n !== buildNo) return hold.remove();
    hold.id = "stage"; hold.style.cssText = ""; hold.classList.add("can"); $("stage").replaceWith(hold); reel = r; wire(hold); busy();
    $("segs").innerHTML = r.items.map((i) => `<i class="${i.beat.kind}" style="flex:${(i.end - i.start).toFixed(2)}"><b></b></i>`).join(""); $("seek").max = r.total;
    let at = keep; if (open) { const it = r.items.find((i) => i.beat.id === open); if (it && t === undefined) at = Math.max(it.start, it.end - 0.25); } poster = -1; if (opened) { const q = r.items.find((i) => i.beat.kind === "question"); if (q) at = Math.max(q.start, q.end - 0.25); } show(at); if (opened) poster = reel.time;
  }
  function show(t) { if (!reel) return; reel.seek(t); $("seek").value = reel.time; $("clock").textContent = `${mmss(reel.time)} / ${mmss(reel.total)}`; reel.items.forEach((it, i) => { const b = $("segs").children[i].firstChild, k = Math.min(1, Math.max(0, (reel.time - it.start) / (it.end - it.start))); if (b._k !== k) { b._k = k; b.style.width = k * 100 + "%"; } }); }
  function fit() { const w = $("phone").clientWidth; $("scaler").style.transform = `scale(${w / 1080})`; } new ResizeObserver(fit).observe($("phone"));
  function busy(m) { const p = cur(), s = m || (p && solving.get(p.id)); $("busy").hidden = !s; $("busyText").textContent = s ? s + "…" : ""; }
  // narration + timing + mix for one video; laid out off screen because the sound cues come from the layout
  async function narrate(says, st, on, alive, signal) { // line by line: finished lines are kept on disk, so an edit only re-voices its own line
    const made = {}, queue = says.map((b) => ({ id: b.id, text: b.say })), voice = st.voice, speed = st.speed; let n = 0; if (on) on(0, says.length);
    await Promise.all((alive ? [1, 2] : [1, 2, 3, 4]).map(async () => { for (let x; (!alive || alive()) && (x = queue.shift()); ) { Object.assign(made, await api("/api/voice", { items: [x], voice, speed }, signal ? { signal } : undefined)); if (on) on(++n, says.length); } }));
    return made;
  }
  // making a voice takes time, so narration starts as soon as there is a storyboard
  let warming = 0; // only the newest video is prepared ahead: the browser allows few requests at once
  function warm(p) { const st = { ...S() }, mine = ++warming; quit.abort(); quit = new AbortController(); if (p.video && st.voice !== "none") narrate(Reel.beatsOf(p.video).filter((b) => (b.say || "").trim()), st, null, () => mine === warming, quit.signal).catch(() => {}); }
  async function voiceUp(p, on) {
    const have = soundOf(p); if (have) return have; const v = p.video, sig = sigOf(v), st = S(), says = Reel.beatsOf(v).filter((b) => (b.say || "").trim());
    const made = st.voice === "none" || !says.length ? {} : await narrate(says, st, on);
    const durs = Object.fromEntries(Object.entries(made).flatMap(([k, x]) => [[k, x.dur], ["w:" + k, x.marks || []]])), h = document.createElement("div"); h.style.cssText = "position:fixed;left:-6000px;top:0"; document.body.appendChild(h);
    let r; try { r = await Reel.create(h, v, space(), durs); } finally { h.remove(); }
    const m = await api("/api/mix", { total: r.total, voices: r.items.filter((i) => made[i.beat.id]).map((i) => ({ key: made[i.beat.id].key, at: i.voiceAt })), sounds: r.sounds, music: st.music, effects: st.effects });
    const a = { sig, durs, url: m.url }; audio.set(p.id, a); return a;
  }
  function stop() { playing = false; audioEl.pause(); $("play").textContent = "▶"; $("play").setAttribute("aria-label", "চালাও"); }
  async function play() {
    const p = cur(); if (!reel || !p) return; if (playing) return stop(); if (reel.time === poster) show(0); poster = -1;
    try {
      if (!soundOf(p)) { if (!$("busy").hidden) return; const i = reel.index, off = reel.time >= reel.total - 0.1 ? 0 : null; busy("কণ্ঠ তৈরি করছি"); await voiceUp(p, (a, n) => { if (cur() === p) busy(`কণ্ঠ তৈরি করছি ${bn(a)}/${bn(n)}`); }); if (cur() !== p) return busy(); clearTimeout(buildT); await build(0); show(off === 0 ? 0 : reel.items[i] ? reel.items[i].start : 0); }
      busy(); const a = soundOf(p); if (reel.time >= reel.total - 0.1) show(0); if (!audioEl.src.endsWith(a.url)) audioEl.src = a.url; audioEl.currentTime = reel.time; await audioEl.play(); playing = true; let clock = audioEl.currentTime, was = performance.now(); // the sound card reports its time in jumps: follow it on a steady clock
      $("play").textContent = "❚❚"; $("play").setAttribute("aria-label", "থামাও");
      const mine = reel, tick = () => { if (!playing || reel !== mine) return; const now = performance.now(), dt = (now - was) / 1000; was = now; clock += audioEl.paused ? 0 : dt; const off = audioEl.currentTime - clock; clock += Math.abs(off) > 0.12 ? off : off * 0.04; show(clock); if (audioEl.ended || audioEl.currentTime >= reel.total - 0.02) return stop(); requestAnimationFrame(tick); }; tick();
    } catch (e) { busy(); stop(); toast(e.message, 1); }
  }
  $("play").onclick = play; $("seek").oninput = (e) => { stop(); show(+e.target.value); }; $("seek").onchange = () => { if (reel) select(reel.items[reel.index].beat.id, 1); };
  $("undo").onclick = () => step("back", "fwd"); $("redo").onclick = () => step("fwd", "back");
  addEventListener("keydown", (e) => { const typing = /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) || e.target.isContentEditable; if (e.key === " " && !typing) { e.preventDefault(); play(); } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); step(...(e.shiftKey ? ["fwd", "back"] : ["back", "fwd"])); } });

  // ---------- editing on the video ----------
  const real = (b, k) => (b && b.told ? { text: "caption", tag: "note" }[k] || k : k); // a line played in the scene is the same line on the page
  function field(v, key) {
    if (key[0] === "@") { const [k, l] = key.slice(1).split(":"); return k === "option" ? { get: () => v.options[l], set: (x) => (v.options[l] = x) } : { get: () => v[k] || { cta: "ঘুরে আসো", site: "10ms.com" }[k] || "", set: (x) => (v[k] = x) }; }
    const [i0, f0] = key.split(":"), id = i0.replace("~h", ""), b = v.beats.find((x) => x.id === id), f = i0 !== id ? "chip" : real(b, f0); if (!b) return null;
    return f === "bubble" ? { b, get: () => b.bubble.text, set: (x) => (b.bubble.text = x) } : { b, f, get: () => b[f] || "", set: (x) => (b[f] = x) };
  }
  function commit(wait) { const p = cur(); remember(p); save(); refresh(undefined, wait); }
  function wire(stage) {
    stage.addEventListener("click", (e) => {
      const el = e.target.closest("[data-edit]"), p = cur(); if (!el || !p || el.isContentEditable) return; stop();
      const f = field(p.video, el.dataset.edit); if (!f) return; const old = f.get(); if (f.b) { open = f.b.id; panel(); }
      el.style.opacity = 1; el.textContent = old; el.contentEditable = "plaintext-only"; el.focus(); getSelection().selectAllChildren(el); getSelection().collapseToEnd();
      let done = false; const end = (ok) => { if (done) return; done = true; const v = el.innerText.replace(/\u00a0/g, " ").trim(); el.contentEditable = "false"; if (ok && v !== old) { f.set(v); if (f.b && (f.f === "text" || (f.b.told && f.f === "caption")) && f.b.say) f.b.stale = true; commit(); panel(); } else refresh(); };
      el.onkeydown = (k) => { k.stopPropagation(); if (k.key === "Enter" && !k.shiftKey) { k.preventDefault(); end(true); } if (k.key === "Escape") end(false); }; el.onblur = () => end(true);
    });
    const c = stage.querySelector(".r-world .r-char"), tt = stage.querySelector(".r-tt"); if (!reel.story) return;
    const grab = (el) => { if (!el) return; el.addEventListener("pointerdown", (e) => { const it = reel.items[reel.index]; if (el === tt && (reel.hasChar || it.beat.kind !== "story")) return; e.preventDefault(); stop(); const k = $("phone").clientWidth / 1080, x0 = e.clientX, s0 = it.s.x; el.setPointerCapture(e.pointerId); let nx = s0; el.onpointermove = (m) => { nx = Math.max(5, Math.min(95, s0 + ((m.clientX - x0) / k / 1020) * 100)); el.style.marginLeft = ((nx - s0) / 100) * 1020 + "px"; }; el.onpointerup = () => { el.onpointermove = el.onpointerup = null; if (Math.abs(nx - s0) > 0.6) { it.beat.x = Math.round(nx); open = it.beat.id; commit(); panel(); } }; }); }; grab(c); grab(tt);
  }

  // ---------- the step list ----------
  function select(id, quiet) { open = open === id && !quiet ? null : id; panel(); const it = reel && reel.items.find((i) => i.beat.id === id); if (it && open && !quiet) { stop(); show(Math.max(it.start, it.end - 0.25)); } }
  const opts = (l, v, none) => (none ? `<option value="">${none}</option>` : "") + l.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(n)}</option>`).join("");
  const PIC = { pulley: "কপিকল", river: "নদী ও নৌকা", heart: "হৃৎপিণ্ড", eye: "চোখ", cell: "কোষ", dna: "ডিএনএ", atom: "পরমাণু", pythagoras: "পিথাগোরাস", tide: "জোয়ার-ভাটা", binary: "বাইনারি", network: "নেটওয়ার্ক", clock: "ঘড়ি" };
  const F = (n, h) => `<label class="f">${n}${h}</label>`, txt = (k, v, r) => (r ? `<textarea rows="${r}" data-k="${k}">${esc(v)}</textarea>` : `<input data-k="${k}" value="${esc(v)}">`);
  function form(b, v) {
    const story = v.layout === "story", w = b.kind === "write" || b.kind === "title" || b.kind === "answer", scn = [...(/@/.test(b.scene || "") && Scenes.know(b.scene) ? [Scenes.know(b.scene)] : []), ...Scenes.list(), ...grounds()].map((s) => [s.id, s.name]); let h = "";
    if (w || b.kind === "end") h += F(b.kind === "end" ? "বড় লেখা" : "লেখা <small>(সূত্র $…$ এর মধ্যে)</small>", txt("text", b.text || "", 2));
    if (b.stale) h += `<div class="stale">লেখা বদলেছ। নিচের কথাটাও মিলিয়ে নাও। <button class="link" data-do="fresh">ঠিক আছে</button></div>`;
    h += F("যা বলবে", txt("say", b.say || "", 3));
    if (b.kind === "end" || (b.kind === "story" && story)) h += F(b.kind === "end" ? "মূল শিক্ষা" : "নিচের ক্যাপশন", txt("caption", b.caption || "", 2));
    if (b.kind === "answer" && Object.keys(v.options || {}).length) h += F("সঠিক অপশন", `<select data-k="@answer">${opts(Object.keys(v.options).map((l) => [l, `(${l}) ${v.options[l]}`]), v.answer)}</select>`);
    if (w) h += `<div class="g2">${F("স্টিকি নোট", txt("tag", b.tag || ""))}${F("আগের লেখায় হাইলাইট", txt("mark", b.mark || ""))}</div><div class="row"><div class="tones">${TONES.map(([k, c]) => `<button data-tone="${k}" class="${(b.tone || "ink") === k ? "on" : ""}" style="background:${c}" aria-label="${k}"></button>`).join("")}</div><label class="tick"><input type="checkbox" data-k="box" ${b.box ? "checked" : ""}> বাক্স</label></div>`;
    if (story && b.kind !== "end") { h += `<div class="g2">${F("দৃশ্য", `<select data-k="scene">${opts(scn, b.scene, "আগেরটাই")}</select>`)}${F("ভঙ্গি", `<select data-k="pose">${opts(Reel.POSES, b.pose, "আগেরটাই")}</select>`)}`; if (b.kind === "story") h += `${F("স্টিকি নোট", txt("note", b.note || ""))}${F("পাশের ছবি", `<select data-k="demo">${opts([...(b.img ? [["img", "ফাইলের ছবি"]] : []), ...new Map([...v.beats.map((x) => x.demo).filter((d) => d && d !== "img"), ...ownStories().map((t) => t.demo)].map((d) => [d, d.replace(/^[a-z]+:?/, "").replace(/,/g, " ").trim() || PIC[d.split(":")[0]] || d])).entries()], b.demo, "নেই")}</select>`)}${v.story && Tales.get(v.story) && (Tales.build(v.story, v.topic) || {}).own ? F("আঁকা দৃশ্য", `<select data-k="set">${opts([...new Map([...Tales.build(v.story, v.topic).shots.map((x) => [x.set, x.text.replace(/\{N\}/g, v.hero || "").slice(0, 34)]), ...v.beats.filter((x) => x.set).map((x) => [x.set, (x.caption || x.text || "").slice(0, 34)])].reverse()).entries()].reverse(), b.set, "নেই")}</select>`) : ""}${F("নড়াচড়া", `<select data-k="move">${opts(Reel.MOVES, b.move, "স্বাভাবিক")}</select>`)}${F("ক্যামেরা", `<select data-k="camera">${opts([["wide", "দূর থেকে"], ["close", "কাছ থেকে"]], b.camera, "স্বাভাবিক")}</select>`)}${F("ইফেক্ট", `<select data-k="fx">${opts(Object.entries(Reel.FX), b.fx, "নেই")}</select>`)}${F("লেবেল", txt("chip", b.chip || ""))}${F("বেলুন", `<select data-k="bubble.kind">${opts([["speech", "কথা"], ["thought", "ভাবনা"]], (b.bubble || {}).kind || "speech")}</select>`)}${F("বেলুনের লেখা", txt("bubble.text", (b.bubble || {}).text || ""))}${F("মুখ কাছ থেকে", `<select data-k="face">${opts([["shock", "চমকে গেছে"], ["worry", "ঘাবড়ে গেছে"], ["happy", "খুশি"], ["gray", "সাদা-কালো"]], b.face, "না")}</select>`)}${F("সরঞ্জাম", `<select data-k="prop">${opts([["boat", "নৌকা"], ["umbrella", "ছাতা"], ["none", "সরাও"]], b.prop, "আগেরটাই")}</select>`)}${F("সঙ্গী", `<select data-k="guest">${opts([["talk", "কথা বলছে"], ["wave", "হাত নাড়ছে"], ["happy", "খুশি"], ["think", "ভাবছে"], ["worried", "চিন্তিত"], ["explain", "দেখাচ্ছে"], ["none", "সরাও"]], b.guest, "আগেরটাই")}</select>`)}`; h += `${F("চরিত্রের মাপ", `<input type="range" min="0.5" max="1.4" step="0.05" data-k="size" value="${b.size || 1}">`)}${F("চরিত্রের জায়গা", `<input type="range" min="5" max="95" data-k="x" value="${b.x === undefined ? 50 : b.x}">`)}</div>`; }
    if (w && ((b.draw && b.draw.length) || open === b.id)) h += `<details ${b._d ? "open" : ""}><summary class="link">নকশা ${b.draw && b.draw.length ? `(${bn(b.draw.length)}টি অংশ)` : "যোগ করো"}</summary>${(b.draw || []).map((d, i) => `<div class="row"><small style="width:52px">${esc(d.t)}</small><input data-d="${i}" value="${esc(d.t === "label" ? d.text : d.t === "plot" ? d.expr : d.label || "")}" placeholder="লেবেল"><button class="x" data-dd="${i}" aria-label="মুছো">✕</button></div>`).join("")}${F("উন্নত (JSON)", `<textarea rows="4" data-json spellcheck="false" style="font:12px monospace">${esc(JSON.stringify(b.draw || [], null, 0).replace(/\},\{/g, "},\n{"))}</textarea>`)}<label class="tick"><input type="checkbox" data-k="clear" ${b.clear ? "checked" : ""}> আগের নকশা মুছে শুরু</label></details>`;
    if (story && b.kind !== "end" && b.kind !== "question") h += Painter.form(b);
    return h + F("কমপক্ষে কত সেকেন্ড", `<input type="number" min="0" max="60" step="0.5" data-k="hold" value="${b.hold || ""}" placeholder="নিজে থেকে">`) + `<div class="tools"><button class="btn sm" data-do="up">↑</button><button class="btn sm" data-do="down">↓</button><button class="btn sm" data-do="copy">কপি</button><button class="btn sm" data-do="del">মুছো</button><span class="sp"></span><button class="btn sm" data-do="add">+ পরে লাইন</button>${story ? `<button class="btn sm" data-do="addstory">+ দৃশ্য</button>` : ""}</div>`;
  }
  function panel() {
    const p = cur(), v = p && p.video; $("note").hidden = !(v && v.note); if (v && v.note) $("note").innerHTML = `<b>দেখে নাও</b>${Reel.rich(v.note)}`;
    if (!v) { $("beats").innerHTML = `<p class="mut">ভিডিও তৈরি হলে প্রতিটি ধাপ এখানে বদলানো যাবে।</p>`; return; }
    const list = Reel.beatsOf(v).filter((b) => !b.id.endsWith("~h")); $("beats").innerHTML = list.map((b, i) => `<div class="beat ${b.kind} ${open === b.id ? "on" : ""}" data-id="${b.id}"><div class="hd" role="button" tabindex="0" aria-expanded="${open === b.id}"><span class="n">${bn(i + 1)}</span><span class="kd">${b.told && b.kind === "story" ? "বোঝানো" : BK[b.kind]}</span><span class="pv">${Reel.rich((b.text || b.caption || (b.bubble || {}).text || b.say || "").slice(0, 80))}</span>${b.stale ? "⚠️" : ""}</div>${open === b.id ? `<div class="bd">${form(b, v)}</div>` : ""}</div>`).join("");
    const o = $("beats").querySelector(".beat.on"); if (o) o.scrollIntoView({ block: "nearest" });
  }
  const beatAt = (e) => { const d = e.target.closest(".beat"), v = cur() && cur().video; return d && v ? v.beats.find((b) => b.id === d.dataset.id) : null; };
  $("beats").addEventListener("keydown", (e) => { if (e.target.classList.contains("hd") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.target.click(); } });
  $("beats").addEventListener("input", (e) => {
    const b = beatAt(e), v = cur().video, k = real(b, e.target.dataset.k); if (!b) return;
    if (e.target.dataset.json !== undefined) { try { const a = JSON.parse(e.target.value || "[]"); if (!Array.isArray(a)) throw 0; b.draw = a; e.target.style.borderColor = ""; } catch { e.target.style.borderColor = "#dc2626"; return; } return commit(500); }
    if (e.target.dataset.d !== undefined) { const d = b.draw[+e.target.dataset.d]; d[d.t === "label" ? "text" : d.t === "plot" ? "expr" : "label"] = e.target.value; return commit(350); }
    if (!k) return; let x = e.target.type === "checkbox" ? e.target.checked : e.target.value; if (["size", "x", "hold"].includes(k)) x = x === "" ? undefined : +x;
    if (k.startsWith("shot.")) { for (const o of v.beats) if (o.shot && b.shot && o.shot.id === b.shot.id) o.shot[k.slice(5)] = x || ""; return commit(300); }
    if (k === "@answer") v.answer = x; else if (k.startsWith("bubble.")) { b.bubble = Object.assign({ kind: "speech", text: "" }, b.bubble, { [k.slice(7)]: x }); if (!b.bubble.text) delete b.bubble; } else if (x === "" || x === undefined || x === false) { if (k === "text" || k === "say") b[k] = ""; else delete b[k]; } else b[k] = x;
    if ((k === "text" || (b.told && k === "caption")) && b.say) b.stale = true; if (k === "say") delete b.stale; commit(300);
  });
  $("beats").addEventListener("change", (e) => { if (e.target.dataset.gown !== undefined && e.target.files[0]) return void Painter.own(e.target.files[0], beatAt(e)); if (e.target.dataset.k === "text" || e.target.dataset.k === "say") panel(); });
  $("beats").addEventListener("click", (e) => {
    const b = beatAt(e); if (!b) return; const v = cur().video, i = v.beats.indexOf(b), d = e.target.dataset;
    if (e.target.closest(".hd")) return select(b.id);
    if (d.film) return void Painter.act(d.film, b);
    if (d.tone) { b.tone = d.tone; commit(); return panel(); } if (d.dd !== undefined) { b.draw.splice(+d.dd, 1); commit(); return panel(); }
    if (!d.do) return; const vis = Reel.beatsOf(v).filter((x) => !x.id.endsWith("~h")), j = vis.findIndex((x) => x.id === b.id), swap = (o) => { if (!o) return; const q = v.beats.findIndex((x) => x.id === o.id); [v.beats[i], v.beats[q]] = [v.beats[q], v.beats[i]]; };
    if (d.do === "fresh") delete b.stale; if (d.do === "up") swap(vis[j - 1]); if (d.do === "down") swap(vis[j + 1]);
    if (d.do === "copy") { const c = { ...JSON.parse(JSON.stringify(b)), id: "b" + rid() }; v.beats.splice(i + 1, 0, c); open = c.id; }
    if (d.do === "del") { if (vis.length < 2) return toast("অন্তত একটা ধাপ থাকতে হবে।", 1); v.beats.splice(i, 1); open = null; }
    if (d.do === "add" || d.do === "addstory") { const c = d.do === "add" ? { id: "b" + rid(), kind: "write", text: "নতুন লাইন", say: "" } : { id: "b" + rid(), kind: "story", caption: "নতুন দৃশ্য", say: "", pose: "neutral" }; v.beats.splice(i + 1, 0, c); open = c.id; }
    commit(); panel();
  });

  // ---------- download ----------
  function jobsView() { $("renderBox").innerHTML = renders.slice(-6).map((r) => `<div class="job"><b>${esc(r.name)}</b><span class="mut" style="margin:0">${r.url ? `তৈরি · ${mmss(r.dur)}` : r.error ? `<span class="err">${esc(r.error)}</span>` : esc(r.stage) + (r.left ? ` · আর ${r.left}` : "")}</span><span class="sp"></span>${r.url ? `<a href="${fileOf(r.url, r.name)}" download="${esc(r.name)}.mp4">ডাউনলোড</a>` : r.error ? "" : `<button class="btn sm" data-stop="${r.id || ""}">থামাও</button>`}${r.url || r.error ? "" : `<div class="pb"><i style="width:${((r.k || 0) * 100).toFixed(1)}%"></i></div>`}</div>`).join(""); }
  $("renderBox").onclick = (e) => { if (e.target.dataset.stop) api("/api/job/" + e.target.dataset.stop, undefined, { method: "DELETE" }).catch(() => {}); };
  const fileOf = (u, name) => (u.startsWith("blob:") ? u : `${u}?name=${encodeURIComponent(name + ".mp4")}`);
  let line = Promise.resolve();
  function download(p) {
    if (!p || !p.video) return; const i = work.projects.indexOf(p) + 1, r = { name: `${i}. ${(p.video.title || work.name).replace(/[\\/:*?"<>|$]/g, " ").trim().slice(0, 50)}`, stage: "কণ্ঠ তৈরি করছি" }; renders.push(r); jobsView();
    line = line.then(async () => { const snap = JSON.parse(JSON.stringify(p.video)), a = await voiceUp(p, (k, n) => { r.stage = `কণ্ঠ তৈরি করছি ${bn(k)}/${bn(n)}`; r.k = (k / n) * 0.999; jobsView(); }); if (cur() === p && !playing) refresh(); const { job } = await api("/api/render", { project: JSON.stringify(p.video) === JSON.stringify(snap) ? snap : p.video, workspace: space(), durs: a.durs, audio: a.url, fps: S().fps }); r.id = job; return job; })
      .then((job) => { follow(job, (j) => { r.stage = j.stage; r.k = j.frames ? j.done / j.frames : 0; r.left = r.k > 0.04 && r.k < 1 ? mmss((j.secs / r.k) * (1 - r.k)) : ""; jobsView(); }).then((x) => { r.url = x.url; r.dur = x.dur; jobsView(); const l = document.createElement("a"); l.href = fileOf(x.url, r.name); l.download = r.name + ".mp4"; document.body.appendChild(l); l.click(); l.remove(); }).catch((e) => { r.error = e.message; jobsView(); }); })
      .catch((e) => { r.error = e.message; jobsView(); });
  }
  $("download").onclick = () => download(cur());

  // ---------- works ----------
  function start(w, home) { const f = fresh(); Picker.hide(); if (!home) Home.hide(); warming++; quit.abort(); quit = new AbortController(); work = { ...f, ...w, settings: { ...f.settings, ...(w && w.settings) } }; if (!(w && w.settings && w.settings.voiceSet)) { work.settings.voiceSet = 2; if (work.settings.voice === "nabanita") work.settings.voice = "teacher"; } /* the voice every older work started with */ hist = {}; open = null; for (const p of work.projects) if (p.video) remember(p); stop(); audio.clear(); $("readMsg").textContent = ""; settingsView(); listView(); refresh(0); panel(); undoState(); }
  $("newWork").onclick = () => { /* the save goes on by itself: the page never waits for it */ saveNow(); start({ ...fresh(), settings: JSON.parse(JSON.stringify(S())) }); pickTopic(1); };
  // the first page
  async function openWork(id) { const w = await api("/api/work/" + id); start(w); localStorage.setItem("reel.last", w.id); }
  const anew = () => { if (work.projects.length) { saveNow(); start({ ...fresh(), settings: { ...JSON.parse(JSON.stringify(S())), topic: null, tales: [] } }); } };
  let booted = false, boot = null; const when = (f) => (...a) => (booted ? f(...a) : boot.then(() => f(...a))); // the home page is there before the topics and the older work are
  function goHome() {
    stop(); if (Picker.isOpen) Picker.hide();
    Home.open({ classes: Picker.CLASSES.filter((c) => !booted || book.list.some((x) => x[0] === c[0])), book, subName: Picker.subName, clsName: (c) => CLS[c] || "", works: async () => { if (!booted) await boot; if (saveT) await saveNow(); return (await api("/api/works")).filter((w) => w.count); },
      make: when((cls) => { anew(); pickTopic(1, 0, cls); }), paste: when(() => { anew(); S().topic = null; pickTopic(1, 1); }), file: when((f) => { anew(); S().topic = null; Home.hide(); settingsView(); readDocx(f); }), people: when(() => $("peopleTop").click()),
      work: when((id) => openWork(id).catch((e) => toast(e.message, 1))), drop: async (id) => { await api("/api/work/" + id, undefined, { method: "DELETE" }); if (id === work.id) { const h = fresh(); clearTimeout(saveT); saveT = 0; start(h); goHome(); } }, toast,
      sample: (layout) => { const t = { cls: "class-8", sub: "Mathematics", ch: "বর্গ ও বর্গমূল", topic: "ভগ্নাংশের বর্গমূল" }, q = Home.SAMPLE; const v = adopt(q, Auto.build(q, { ...fresh().settings, layout, stories: Stories.list.map((s) => s.id), topic: t }), layout); Object.assign(v, { head1: "গণিত · বর্গ ও বর্গমূল", head2: "ভগ্নাংশের বর্গমূল", title: "ভগ্নাংশের বর্গমূল" }); return [v, { scenes: ["village", "classroom"], backgrounds: [], subs: true, character: null, guest: null }]; } });
  }
  $("homeBtn").onclick = () => { if (!Home.isOpen) goHome(); };
  $("worksBtn").onclick = async () => { try { await saveNow(); const l = await api("/api/works"), d = $("dlg"); d.innerHTML = `<h2>আগের কাজ</h2>${l.map((w) => `<div class="wk" data-id="${esc(w.id)}"><div class="sp"><b>${esc(w.name)}</b><br><span class="mut">${bn(w.count)}টি প্রশ্ন · ${new Date(w.at).toLocaleString("bn-BD")}</span></div><button class="btn sm" data-a="open">খোলো</button><button class="btn sm" data-a="del">মুছো</button></div>`).join("") || "<p>কিছু নেই</p>"}<button class="btn wide" data-a="close">বন্ধ করো</button>`; d.onchange = null; d.showModal(); d.onclick = async (e) => { const a = e.target.dataset.a, r = e.target.closest(".wk"); if (a === "close" || e.target === d) d.close(); if (a === "open") { try { const w = await api("/api/work/" + r.dataset.id); d.close(); start(w); localStorage.setItem("reel.last", w.id); } catch (x) { toast(x.message, 1); } } if (a === "del") { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = "নিশ্চিত?"; return; } await api("/api/work/" + r.dataset.id, undefined, { method: "DELETE" }); r.remove(); if (r.dataset.id === work.id) start(fresh()); } }; } catch (e) { toast(e.message, 1); } };
  addEventListener("beforeunload", (e) => { if (solving.size || Painter.busy() || renders.some((r) => !r.url && !r.error) || saveT) e.preventDefault(); });
  Painter.init({ api, follow, toast, cur, hero, film, voiceUp, listView, panel, work: () => work, art: (f) => art(f, true), topic: () => ({ ...T(), cls: CLS[T().cls] || T().cls }), heroName: () => heroName() || Stories.HERO, guestName, length: () => S().length,
    commit: (p) => { remember(p); save(); refresh(); panel(); listView(); }, // a finished picture also reaches a work that is no longer on the screen
    saved: (w, p, more) => { if (w === work) { const h = hist[p.id]; if (more && h) { h.now = JSON.stringify(p.video); undoState(); } else remember(p); save(); if (cur() === p && !playing) refresh(); if (cur() === p && !/TEXTAREA|INPUT/.test((document.activeElement || {}).tagName)) panel(); } else api("/api/work/" + w.id, undefined, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(w) }).catch((e) => toast(e.message, 1)); },
    opened: (w, p) => { if (w !== work) return; S().layout = "story"; open = null; settingsView(); listView(); if (cur() === p) { refresh(0); panel(); } },
    lesson: async (title, lines) => { await addProblems([{ kind: "math", num: 0, chapter: "", board: "", title, image: "", solution: lines.join("\n"), lesson: 1 }]); return cur(); } });
  if (Cloud.on) { const o = $("voice"); o.querySelector('[value="piya"]').remove(); o.querySelector('[value="teacher"]').textContent = "টিচার ইনসাইটস · বাংলা"; o.querySelector('[value="apa"]').textContent = "আপা · বাংলাদেশ"; }
  work = fresh(); let set; boot = new Promise((r) => (set = r)); goHome();
  (async () => { const id = localStorage.getItem("reel.last"); let w = null; await Cloud.ready.catch((e) => toast(e.message, 1)); await api("/data/topics.json").then((b) => (book = b)).catch(() => toast("টপিকের তালিকা পড়া গেল না।", 1)); await People.load({ toast, onChange: () => { settingsView(); listView(); } }).catch((e) => toast(e.message, 1)); if (id) w = await api("/api/work/" + id).catch(() => null); start(w || fresh(), 1); booted = true; set(); const h = await api("/api/health").catch(() => null); if (!h) toast("সার্ভার বন্ধ আছে।", 1); })();
  window.Studio = { remember, get work() { return work; }, get reel() { return reel; }, play, stop, show, build, voiceUp, cur, download, renders };
})();
