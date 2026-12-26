/* The optional Gemini maker: story, painted shots and moving clips around the solution, which itself is never changed.
 * Nothing is sent anywhere until the person presses the button in the dialog. The rest of the tool works without this file's server part.
 * Painter.compose(video, story, hero) puts a story around the solution (pure, tested) · Painter.open(project|null) · Painter.form(beat) · Painter.act(what, beat) */
(function (root) {
  "use strict";
  const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]), rid = () => Math.random().toString(36).slice(2, 10), copy = (x) => JSON.parse(JSON.stringify(x));
  const LABEL = "Gemini দিয়ে বানাও", MASCOT = "mascot", CAMS = [["in", "ধীরে কাছে যায়"], ["out", "ধীরে দূরে যায়"], ["left", "ডান থেকে বাঁয়ে"], ["right", "বাঁ থেকে ডানে"], ["still", "প্রায় স্থির"], ["shake", "ঝাঁকুনি"]];
  let A = null, info = { ready: false, hint: "", price: { picture: 0.0504, second: 0.07 } }; const runs = []; let pending = ""; // extra instructions already written on the paste page

  // ---------- the story around the solution ----------
  const isStep = (b) => (b.kind !== "story" || b.told) && b.kind !== "question" && b.kind !== "end", stepsOf = (v) => v.beats.filter(isStep);
  const line = (b) => [b.head && b.chip ? b.chip + ":" : "", b.kind === "title" ? "[heading]" : "", b.kind === "answer" || b.ans ? "[final answer]" : "", b.told ? b.caption : b.text, b.tag || b.note ? `(note: ${b.tag || b.note})` : ""].filter(Boolean).join(" ");
  // what the stage can draw, explained to the writer; names it does not know are never offered
  const PEOPLE = { ma: "mother", apa: "young woman", dadi: "grandmother", baba: "father", sir: "teacher", dada: "grandfather", chasi: "farmer or boatman", dokani: "shopkeeper", bhai: "older boy", bondhu: "friend, a boy", bon: "sister", meye: "girl", khoka: "small boy", doctor: "doctor", bigyani: "scientist", police: "police officer", sromik: "construction worker", raja: "king", prachin: "person of ancient times", sahib: "colonial official", muktijoddha: "freedom fighter 1971", neta: "leader", bideshi: "foreigner" };
  const THINGS = { t: "=text", red: "=text in red", green: "=text in green", sign: "signpost =text", board: "blackboard =text", card: "=text card", bubble: "speech bubble =text", poster: "=text", box: "=text", building: "=name", stall: "shop stall =goods", bar: "fraction bar =3/5", pizza: "=3/4", grid: "hundred square =35", nline: "number line =-3|5|2", bars: "bar chart =name:2|name:4", thermo: "thermometer =80", scale: "weighing scale", beaker: "", cyl: "measuring cylinder", glass: "of water", pot: "cooking pot", chula: "stove", tri: "triangle", quad: "square", par: "parallelogram", circle: "", ruler: "", angle: "", plant: "", gach: "tree", seed: "", pcell: "plant cell", acell: "animal cell", river: "", nouka: "boat", road: "", wall: "", hill: "", mirror: "", torch: "", bulb: "", battery: "", magnet: "", ramp: "", lever: "", pulley: "", pc: "computer", coin: "", hut: "", house: "", factory: "", book: "", paper: "", table: "", desk: "", chair: "", jama: "shirt", setu: "bridge", flag: "", basket: "", jar: "", ballot: "ballot box", field: "", dhan: "paddy", tent: "", stupa: "", masjid: "mosque", smriti: "national memorial", crowd: "", coil: "wire coil", molecule: "", crack: "in the ground", rope: "" };
  const kit = () => { const say = (o, l) => Object.entries(o).filter(([k]) => l.includes(k)).map(([k, t]) => (t ? `${k} (${t})` : k)).join(", "); return { names: say(THINGS, root.Props.names), people: say(PEOPLE, root.Props.people) }; };
  // the drawn stage: only things the studio can really draw stay
  function stageOf(set) {
    const P = root.Props; if (!P || !set) return ""; const names = new Set([...P.names, ...P.people]), ok = [];
    for (const raw of String(set).split(";")) { const y = raw.trim(), who = /^([a-z]+)[^@]*=[^@]+@([\d.]+)/.exec(y), x = who && P.people.includes(who[1]) && +who[2] > 74 ? y.replace(/@[\d.]+/, "@74") : y /* room for what they say */, m = /^([a-z]+|\p{Extended_Pictographic}[\p{M}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}\p{Extended_Pictographic}]*)/u.exec(x); if (!m || (/^[a-z]/.test(m[1]) && !names.has(m[1]))) continue; try { const l = P.parse(x); if (!l.length || l.length > 12 || l.some((a) => !(a.x >= 440 && a.x <= 1130) || a.y > 480 || a.s > 3.4 || a.s < 0.2 || a.label.length > 40) || /NaN|undefined/.test(P.still(x))) continue; ok.push(x); } catch (e) { void e; } if (ok.length === 5) break; }
    return ok.join("; ");
  }
  function compose(v, st, hero) {
    const shot = (s) => ({ id: "s" + rid(), url: "", prompt: s.picture, ...(s.shows ? { shows: s.shows } : {}), motion: s.motion, cam: s.cam, place: s.place, hero: s.hero, others: s.others, pose: s.pose, key: s.key, ...(s.thought ? { thought: s.thought } : {}) });
    const beat = (s) => { const b = { id: "b" + rid(), kind: "story", gem: 1, pose: s.pose, x: 28, caption: s.caption, say: s.say, shot: shot(s) }; if (s.thought) b.bubble = { kind: "thought", text: s.thought }; if (s.chip) { b.chip = s.chip; b.chipColor = "red"; } if (s.scene) b.scene = s.scene; if (s.move) b.move = s.move; if (s.face) b.face = s.face; const set = stageOf(s.set); b.x = set ? 20 : 28; if (set) b.set = set; return b; };
    const of = (w) => st.shots.filter((s) => s.when === w), under = of("step").sort((a, b) => a.step - b.step).map((s) => ({ at: s.step, s: shot(s), chip: s.chip, scene: s.scene, set: stageOf(s.set) })); if (under.length) under[0].at = 1;
    const out = of("open").map(beat), body = v.beats.filter((b) => b.kind !== "story" || b.told).map((b) => { const c = { ...b }; delete c.shot; if (c.gchip) { delete c.chip; delete c.gchip; } return c; }); let k = 0, now = null, ended = false; const finish = () => { if (!ended) out.push(...of("end").map(beat)); ended = true; };
    for (const b of body) {
      if (b.kind === "end") finish();
      if (isStep(b)) { k++; out.push(...of("between").filter((s) => s.step === k).map(beat)); const u = under.filter((x) => x.at <= k).pop(); if (u) { if (u !== now && u.chip && !b.chip) { b.chip = u.chip; b.chipColor = "purple"; b.gchip = 1; } now = u; b.shot = u.s; if (u.scene) b.scene = u.scene; if (u.set) { b.set = u.set; b.x = 20; if (b.demo !== "img") delete b.demo; } } }
      out.push(b);
    }
    finish(); Object.assign(v, { beats: out, layout: "story", story: "", hero, film: { cast: st.cast, places: st.places, subject: st.subject || "", wish: st.wish || "" } }); if (st.title && !v.title) v.title = st.title; return v;
  }
  // every shot once, in the order it is seen
  const shotsOf = (v) => { const m = new Map(); for (const b of v.beats) if (b.shot && !m.has(b.shot.id)) m.set(b.shot.id, b.shot); return [...m.values()]; };
  const change = (v, id, o) => { for (const b of v.beats) if (b.shot && b.shot.id === id) Object.assign(b.shot, copy(o)); };
  function refs() { const c = A.hero(); if (!c) return () => [MASCOT]; return (pose) => [...new Set([c.poses.neutral || Object.values(c.poses)[0], c.poses[pose], c.ref].filter((u) => /^\/media\/art\//.test(u || "")))].slice(0, 3); }
  // which finished pictures a new one should match: the same place first, then the same other person
  function same(v, s) { const done = shotsOf(v).filter((x) => x.id !== s.id && x.url && !x.own), a = done.find((x) => x.place === s.place), b = done.find((x) => (x.others || []).some((o) => (s.others || []).includes(o))) || done[0]; return [...new Set([a, b].filter(Boolean).map((x) => x.url))].slice(0, 2); }
  const order = (l) => { const seen = new Set(), first = l.filter((s) => !seen.has(s.place) && seen.add(s.place)); return [first.slice(0, 1), first.slice(1), l.filter((s) => !first.includes(s))].filter((x) => x.length); };
  // how long each shot is on screen, from the real voice
  function spans(v, durs) { const m = new Map(); for (const it of root.Reel.timeline(v, durs).items) { const s = it.beat.shot; if (s) m.set(s.id, (m.get(s.id) || 0) + it.end - it.start); } return m; }

  // ---------- running it ----------
  const usd = (x) => "$" + (x < 0.1 && x > 0 ? x.toFixed(2) : x.toFixed(x < 10 ? 2 : 1));
  function view() { $("filmBox").innerHTML = runs.slice(-3).map((r, i) => `<div class="job"><b>Gemini</b><span class="mut" style="margin:0">${r.end ? `<span class="${r.bad ? "err" : ""}">${esc(r.end)}</span>` : esc(r.stage)}</span><span class="sp"></span>${r.end ? `<button class="x" data-shut="${r.id}" aria-label="সরাও">✕</button>` : `<button class="btn sm" data-stop="${r.id}">থামাও</button><div class="pb"><i style="width:${(r.k * 100).toFixed(1)}%"></i></div>`}</div>`).join(""); }
  async function call(r, url, body) {
    if (r.stop) throw new Error("থামানো হয়েছে"); const { job } = await A.api(url, body); r.jobs.add(job); if (r.stop) A.api("/api/job/" + job, undefined, { method: "DELETE" }).catch(() => {});
    try { const x = await A.follow(job); r.spent += x.paid || 0; return x; } finally { r.jobs.delete(job); }
  }
  const FATAL = /billing|API key|সীমা|অনুমতি নেই|থামানো|বাতিল|পৌঁছানো গেল না/;
  function begin(p, w) { const r = { id: rid(), p, w, jobs: new Set(), stage: "শুরু হচ্ছে", k: 0.01, spent: 0, bad: 0 }; runs.push(r); view(); return r; }
  const kept = (r, more) => { A.saved(r.w, r.p, more); }; // more: a part of the same change, so one “ফিরাও” takes back the whole story
  function finish(r, e) { r.end = r.stop ? "থামানো হয়েছে।" : e ? e.message : "গল্প তৈরি। ▶ চেপে দেখো।"; r.bad = !!e && !r.stop; if (r.spent) r.end += ` আনুমানিক খরচ ${usd(r.spent)}।`; view(); A.listView(); if (e && !r.stop) console.error(e); }
  async function each(l, f) { let err = null; await Promise.all(l.map((s) => f(s).catch((e) => { err = err && FATAL.test(err.message) ? err : e; }))); if (err && FATAL.test(err.message)) throw err; return err; }

  async function paint(r, list) {
    const v = () => r.p.video, hero = refs(); let n = 0, err = null; const total = list.length, say = () => { r.stage = `ছবি আঁকছে ${bn(n)}/${bn(total)}`; r.k = 0.08 + (0.5 * n) / total; view(); }; say();
    for (const wave of order(list)) err = (await each(wave, async (s) => {
      const film = v().film || { cast: [], places: [] }, x = await call(r, "/api/gemini/picture", { picture: s.prompt, place: (film.places.find((q) => q.id === s.place) || film.places[0] || {}).look || "", cast: film.cast.filter((c) => (s.others || []).includes(c.id)), heroRefs: s.hero === false ? [] : hero(s.pose), sameRefs: same(v(), s), again: s.again || 0 });
      change(v(), s.id, { url: x.url, clip: null, own: 0 }); n++; say(); kept(r, 1);
    })) || err;
    if (err) r.miss = `${bn(shotsOf(v()).filter((s) => !s.url).length)}টি ছবি হয়নি: ${err.message}`;
  }
  // free: the scenes are drawn as code, a few at a time; until one is there the studio's own stage is seen
  const bare = (v) => shotsOf(v).filter((s) => !s.url && !s.art && !s.own && s.prompt);
  function brief(v) { // what each scene must show, with the words spoken over it
    const len = spans(v, {}), said = new Map(); for (const b of v.beats) if (b.shot) { const l = isStep(b) ? line(b) : b.caption || b.say || ""; said.set(b.shot.id, [...(said.get(b.shot.id) || []), l].filter(Boolean)); }
    return (s, wish) => { const b = v.beats.find((x) => x.shot && x.shot.id === s.id) || {}; return { id: s.id, secs: Math.ceil(len.get(s.id) || 5), picture: s.prompt, shows: s.shows || "", motion: s.motion, place: s.place, hero: s.hero, pose: s.pose, others: s.others, when: isStep(b) ? "step" : "story", line: (said.get(s.id) || []).join(" / "), thought: s.thought || "", chip: b.chip || "", art: s.art || "", ...(wish ? { wish } : {}) }; };
  }
  async function draw(r, list, wish) {
    const c = A.hero(), heroLook = c ? { faces: root.Drawn.facesOf(c.poses), look: [await root.Drawn.lookOf(c.poses), c.about].filter(Boolean).join("; ") } : null; // only words go out
    const v = () => r.p.video, film = () => v().film || (v().film = { cast: [], places: [] }), base = () => ({ title: v().title || "", question: v().question || "", steps: stepsOf(v()).map(line), subject: film().subject || "", wish: film().wish || "", heroLook, kit: film().kit || "" }); let n = 0, err = null;
    if (!film().kit && !wish) { r.stage = "জায়গা আর মানুষ আঁকছে (কয়েক মিনিট লাগতে পারে)"; r.k = Math.max(r.k, 0.1); view(); try { const x = await call(r, "/api/gemini/set", { ...base(), places: film().places, cast: film().cast }); film().kit = x.kit; kept(r, 1); } catch (e) { if (FATAL.test(e.message)) throw e; err = e; } }
    const say = () => { r.stage = `দৃশ্য আঁকছে ${bn(n)}/${bn(list.length)}`; r.k = 0.25 + (0.55 * n) / list.length; view(); }, put = (arts) => { for (const [id, art] of Object.entries(arts)) change(v(), id, { art }); if (Object.keys(arts).length) kept(r, 1); }, packs = []; for (let i = 0; i < list.length; i += 4) packs.push(list.slice(i, i + 4)); say();
    try { err = (await each(packs, async (l) => { const b = brief(v()), x = await call(r, "/api/gemini/draw", { ...base(), shots: l.map((s) => b(s, wish)) }); n += Object.keys(x.arts).length; put(x.arts); say(); })) || err; } catch (e) { if (r.stop || !shotsOf(v()).some((s) => s.art)) throw e; r.miss = `${bn(bare(v()).length)}টি দৃশ্য বাকি: ${e.message}`; return; }
    if (!wish) { r.stage = "নিজের আঁকা মিলিয়ে দেখছে"; r.k = 0.85; view(); try { const b = brief(v()), x = await call(r, "/api/gemini/look", { ...base(), shots: list.map((s) => b(shotsOf(v()).find((q) => q.id === s.id) || s)) }); put(x.arts); } catch (e) { if (r.stop) throw e; console.warn("look: " + e.message); } } // the film is complete without this last check
    const left = bare(v()).length; if (left && !wish) r.miss = `${bn(left)}টি দৃশ্য আঁকা হয়নি${err ? ": " + err.message : "।"}`; else if (wish && err) throw err;
  }
  async function move(r, list) {
    if (!list.length) return; r.stage = "কণ্ঠ তৈরি করছি, যাতে ক্লিপ কথার সমান লম্বা হয়"; view(); const a = await A.voiceUp(r.p), len = spans(r.p.video, a.durs); let n = 0, err = null; const say = () => { r.stage = `দৃশ্য চলমান করছে ${bn(n)}/${bn(list.length)} (একটু সময় লাগে)`; r.k = 0.6 + (0.38 * n) / list.length; view(); }; say();
    err = await each(list, async (s) => { const x = await call(r, "/api/gemini/clip", { url: s.url, picture: s.prompt, motion: s.motion, secs: Math.max(3, Math.min(10, Math.ceil(len.get(s.id) || 5))), again: s.moved || 0 }); const now = shotsOf(r.p.video).find((q) => q.id === s.id); if (now && now.url === s.url) change(r.p.video, s.id, { clip: x.clip }); n++; say(); kept(r, 1); });
    if (err) r.miss = `${bn(list.length - n)}টি ক্লিপ হয়নি: ${err.message}`;
  }
  const toMove = (v, how) => { const l = shotsOf(v).filter((s) => s.url && !s.clip && !s.own); if (how === "none") return []; if (how === "all") return l; const k = l.filter((s) => s.key); return (k.length ? k : l).slice(0, 4); };
  async function make(p, o) {
    const r = begin(p, A.work()); A.listView();
    try {
      if (!p) { r.stage = "টপিকটা লিখছে"; r.k = 0.02; view(); const l = await call(r, "/api/gemini/lesson", { topic: A.topic(), wish: o.wish || "" }); if (A.work() !== r.w) throw new Error("অন্য কাজ খোলা হয়েছে, তাই থামানো হয়েছে"); p = r.p = await A.lesson(l.title, l.lines); r.w = A.work(); p.video.note = "এই লেখাটা Gemini-র। বইয়ের সাথে মিলিয়ে নাও।"; }
      if (o.story) {
        r.stage = "গল্প লিখছে"; r.k = 0.05; view(); const v = p.video, st = await call(r, "/api/gemini/story", { topic: A.topic(), question: v.question, options: Object.entries(v.options || {}).map(([k, x]) => `${k}) ${x}`).join("  "), steps: stepsOf(v).map(line), hero: A.heroName(), guest: A.guestName(), length: A.length(), wish: o.wish, kit: kit() });
        st.wish = o.wish || ""; compose(p.video, st, A.heroName()); kept(r); A.opened(r.w, p);
      }
      if (o.how === "free") await draw(r, bare(p.video)); else await paint(r, shotsOf(p.video).filter((s) => !s.url)); if (o.how === "key" || o.how === "all") await move(r, toMove(p.video, o.how));
      finish(r, r.miss ? new Error(r.miss + " “Gemini” বোতাম চেপে বাকিগুলো আবার চালানো যায়।") : null);
    } catch (e) { finish(r, e); }
  }

  // ---------- the dialog ----------
  async function open(p) {
    const d = $("dlg"); if (p && runs.some((r) => r.p === p && !r.end)) return A.toast("এই ভিডিওতে Gemini এখনো কাজ করছে।"); try { info = await A.api("/api/gemini"); } catch (e) { return A.toast(e.message, 1); }
    const v = p && p.video, old = v ? shotsOf(v).filter((s) => !s.own) : [], miss = old.filter((s) => !s.url).length, undone = v ? bare(v).length : 0, steps = v ? stepsOf(v).length : 9, len = A.length(), pics = { short: 4, normal: 7, long: 9 }[len] + Math.min(10, Math.max(2, Math.ceil(steps / 2))) + (steps > 6 ? 2 : 1), c = A.hero(); let how = "free", key = !info.ready, hope = pending || (v && v.film && v.film.wish) || "", drawnOnce = 0; pending = "";
    const cost = (h, n = pics) => h === "free" ? 0 : n * info.price.picture + (h === "key" ? 4 : h === "all" ? n : 0) * 6.5 * info.price.second;
    const draw = () => {
      if (drawnOnce && $("gWish")) hope = $("gWish").value; drawnOnce = 1; const wish = hope;
      d.innerHTML = `<div class="film"><h2>Gemini দিয়ে গল্পের ভিডিও</h2><p>${p ? `<b>${root.Reel.rich(String(v.question || "").slice(0, 150))}</b>` : `<b>${esc(A.topic().topic || A.topic().ch)}</b><br><small class="mut">কিছু পেস্ট করোনি, তাই টপিকের ব্যাখ্যাটাও Gemini লিখবে। প্রকাশের আগে মিলিয়ে নিও।</small>`}</p>
      ${key ? `<label class="f">Gemini API key<input id="gKey" type="password" autocomplete="off" placeholder="${info.ready ? "নতুন key" : "AIza…"}"></label><p class="mut"><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> থেকে key নাও। <b>ফ্রি key-ই যথেষ্ট</b>, billing লাগে না। key শুধু ${root.Cloud && root.Cloud.on ? "এই ব্রাউজারে" : "এই কম্পিউটারে"} থাকে, আর শুধু Google-এ যায়।</p><div class="row"><button class="btn cta" data-g="save">key সেভ করো</button>${info.ready ? `<button class="btn" data-g="remove">key মুছে ফেলো</button>` : ""}</div>`
      : `<p class="mut">API key আছে (${esc(info.hint)}) <button class="link" data-g="key">বদলাও</button></p>
      <p>${c ? `<span class="gh"><img src="${esc(Object.values(c.poses)[0])}" alt=""><span>নায়ক: <b>${esc(A.heroName())}</b><br><small class="mut">${how === "free" ? "ভান্ডারের ছবি থেকে শুধু মুখ নেওয়া হবে; শরীর, পোশাক আর কাজ Gemini গল্প অনুযায়ী আঁকবে।" : "ভান্ডারের ছবি দেখে প্রতিটি দৃশ্যে একই চেহারা আঁকবে।"}</small></span></span>` : `নায়ক: <b>টেন টেন</b> <small class="mut">নিজের চরিত্র চাইলে আগে চরিত্র বেছে নাও।</small>`}</p>
      ${old.length && miss ? `<div class="row">${undone ? `<button class="btn cta" data-g="more">বাকি ${bn(undone)}টি দৃশ্য আঁকো · ফ্রি</button>` : ""}<button class="btn" data-g="board">নিজে ছবি বসাও · ফ্রি</button><button class="btn" data-g="rest">${bn(miss)}টি ছবি আঁকো · প্রায় ${usd(miss * info.price.picture)}</button></div><p class="mut">অথবা নতুন গল্প:</p>` : ""}
      <h3>কীভাবে বানাবে?</h3><div class="gways">${[["free", "ফ্রি: Gemini-র আঁকা দৃশ্য", "Gemini গল্প লেখে, তারপর প্রতিটি দৃশ্য নিজে HTML/SVG কোডে আঁকে ও নাড়ায়। তোমার চরিত্রের শুধু মুখ বসে, শরীর আর ভঙ্গি গল্প অনুযায়ী আঁকা হয়"], ["none", "ছবির গল্প", "প্রতিটি দৃশ্য Gemini-র আঁকা, ক্যামেরা নড়ে"], ["key", "মূল দৃশ্য চলমান", "৪টি পর্যন্ত দৃশ্যে চরিত্র সত্যি নড়ে"], ["all", "সব দৃশ্য চলমান", "প্রতিটি দৃশ্য ভিডিও ক্লিপ"]].map(([k, n, t]) => `<button type="button" data-how="${k}" aria-pressed="${k === how}" class="${k === how ? "on" : ""}"><b>${n}</b><small>${t}</small><em>${k === "free" ? "ফ্রি" : `প্রায় ${usd(cost(k))} পর্যন্ত · billing লাগে`}</em></button>`).join("")}</div>
      <label class="f">বাড়তি নির্দেশনা <small>(ঐচ্ছিক)</small><textarea id="gWish" rows="3" maxlength="1500" placeholder="যেমন: গল্পটা নৌকায় হোক, স্রোতের তীর লাল দেখাও, শেষে মজার কিছু থাকুক">${esc(wish)}</textarea></label>
      <p class="mut">${how === "free" ? "শুধু টপিক, প্রশ্ন, সমাধান, নায়কের নাম আর Gemini-র নিজের আঁকা দৃশ্য Google-এ যাবে। তোমার চরিত্রের ছবি যাবে না। দৃশ্য আঁকতে কয়েক মিনিট লাগতে পারে। ফ্রি key-র লেখা Google তাদের সেবা উন্নত করতে ব্যবহার করতে পারে। দিনে কতবার চলবে তার একটা সীমা আছে।" : "প্রশ্ন, সমাধান আর চরিত্রের ছবি Google-এ যাবে। খরচটা আনুমানিক, তোমার Google অ্যাকাউন্টে যোগ হবে।"}${old.length ? " এই ভিডিওর আগের গল্প বদলে যাবে; “ফিরাও” চাপলে ফিরে আসবে।" : ""} তোমার সমাধান যেমন আছে তেমনই থাকবে।</p>`}
      <p class="msg err" id="gMsg" role="alert"></p><div class="row"><button class="btn" data-g="close">বন্ধ</button><span class="sp"></span>${key ? "" : `<button class="btn cta" data-g="go">${LABEL}</button>`}</div></div>`;
    };
    const say = (m) => { $("gMsg").textContent = m; };
    d.onchange = null; d.onclick = async (e) => {
      const b = e.target.closest("button"); if (!b) return; if (b.dataset.how) { how = b.dataset.how; return draw(); } const g = b.dataset.g; if (!g) return;
      if (g === "close") return d.close(); if (g === "key") { key = true; draw(); return $("gKey").focus(); }
      if (g === "save" || g === "remove") { const k = g === "save" ? $("gKey").value.trim() : ""; if (g === "save" && !k) return say("আগে key পেস্ট করো।"); b.disabled = true; say(g === "save" ? "Google-এ মিলিয়ে দেখছি…" : ""); try { info = await A.api("/api/gemini", undefined, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: k }) }); key = !info.ready; draw(); } catch (x) { b.disabled = false; say(x.message); } return; }
      if (g === "board") { d.close(); return board(p); } if (g === "more") { d.close(); return void make(p, { how: "free" }); } if (g === "rest") { d.close(); return void make(p, { how: "none" }); } if (g === "go") { const wish = $("gWish").value.trim(); d.close(); make(p, { story: 1, how, wish }); }
    };
    draw(); if (!d.open) d.showModal();
  }

  // ---------- pictures made for free in the Gemini app (or anywhere else) ----------
  async function board(p) {
    if (!p || !p.video) return; const d = $("dlg"), v = p.video, film = v.film || { cast: [], places: [] }, c = A.hero(), face = c ? c.poses.neutral || Object.values(c.poses)[0] : "/assets/10ms-icon-logo-color.svg";
    const text = async (s) => (await A.api("/api/gemini/prompt", { picture: s.prompt, place: (film.places.find((q) => q.id === s.place) || film.places[0] || {}).look || "", cast: film.cast.filter((x) => (s.others || []).includes(x.id)), heroRefs: s.hero === false ? 0 : 1 })).prompt, said = (s) => { const b = v.beats.find((x) => x.shot && x.shot.id === s.id); return b.caption || b.text || ""; };
    const draw = () => { const l = shotsOf(v), left = l.filter((s) => !s.url).length; d.innerHTML = `<div class="film gboard"><h2>ছবি বসাও</h2><ol><li>${c ? `<a href="${esc(face)}" download="${esc(A.heroName())}.png">${esc(A.heroName())}-এর ছবি সেভ করো</a>, তারপর <a href="https://gemini.google.com" target="_blank" rel="noopener">Gemini অ্যাপে</a> আপলোড করো।` : `<a href="https://gemini.google.com" target="_blank" rel="noopener">Gemini অ্যাপ</a> খোলো।`}</li><li>একটা দৃশ্যের প্রম্পট কপি করে সেখানে দাও। সব দৃশ্য একই চ্যাটে বানালে চেহারা মেলে।</li><li>ছবি ডাউনলোড করে এখানে দাও। সব একসাথে দিলে যেটা আগে ডাউনলোড করেছ সেটা আগে বসে।</li></ol>
      <div class="row"><label class="btn cta">সব ছবি একসাথে দাও<input type="file" accept="image/*" multiple hidden data-many></label><span class="mut" style="margin:0">${left ? `বাকি ${bn(left)}টি। ছবি না দিলে আঁকা দৃশ্যই থাকবে।` : "সব দৃশ্যে ছবি আছে।"}</span></div>
      <div class="glist">${l.map((s, i) => `<div class="gone"><span class="gpic">${s.url ? `<img src="${esc(s.url)}" alt="">` : bn(i + 1)}</span><span class="sp">${root.Reel.rich(said(s).slice(0, 90))}</span>${s.prompt ? `<button class="btn sm" data-copy="${s.id}">প্রম্পট কপি</button>` : ""}<label class="btn sm">${s.url ? "বদলাও" : "ছবি দাও"}<input type="file" accept="image/*" hidden data-one="${s.id}"></label></div>`).join("")}</div><p class="msg err" id="gMsg" role="alert"></p><div class="row"><span class="sp"></span><button class="btn" data-g="close">হয়ে গেছে</button></div></div>`; };
    const put = async (pairs) => { $("gMsg").textContent = "ছবি বসাচ্ছি…"; let bad = ""; for (const [s, f] of pairs) try { change(v, s.id, { url: await A.art(f), clip: null, own: 1 }); } catch (e) { bad = `${f.name}: ${e.message}`; } A.commit(p); if (!d.open) return; draw(); $("gMsg").textContent = bad; };
    d.onclick = async (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.g === "close") return d.close(); if (b.dataset.copy) { try { root.People.copy(await text(shotsOf(v).find((s) => s.id === b.dataset.copy)), "প্রম্পট কপি হয়েছে। Gemini অ্যাপে পেস্ট করো।"); } catch (x) { $("gMsg").textContent = x.message; } } };
    d.onchange = (e) => { const t = e.target, f = [...(t.files || [])]; if (!f.length) return; if (t.dataset.one) return void put([[shotsOf(v).find((s) => s.id === t.dataset.one), f[0]]]); const gaps = shotsOf(v).filter((s) => !s.url); f.sort((a, b) => a.lastModified - b.lastModified); put(gaps.slice(0, f.length).map((s, i) => [s, f[i]])).then(() => { if (f.length > gaps.length && $("gMsg")) $("gMsg").textContent = `${bn(f.length - gaps.length)}টি ছবি বেশি ছিল, বসেনি।`; }); };
    draw(); if (!d.open) d.showModal();
  }

  // ---------- one shot, in the step editor ----------
  const one = (s) => runs.some((r) => !r.end && r.shot === s.id);
  function form(b) {
    const s = b.shot; if (!s) return `<div class="row"><label class="btn sm">+ এই ধাপে নিজের ছবি<input type="file" accept="image/*" hidden data-gown></label></div>`;
    return `<div class="gshot">${s.url ? `<img src="${esc(s.url)}" alt="এই ধাপের ছবি">` : `<p class="mut">${s.art ? "এই দৃশ্যটা Gemini কোড দিয়ে এঁকেছে।" : "আলাদা ছবি নেই, তাই স্টুডিওর আঁকা দৃশ্য চলছে।"}</p>${s.prompt && !one(s) ? `<label class="f">${s.art ? "কী বদলাবে?" : "কোনো ইচ্ছা? (ঐচ্ছিক)"}<textarea rows="2" data-wish placeholder="যেমন: নৌকাটা বড় করো, স্রোতের তীর লাল করো"></textarea></label><div class="row"><button class="btn sm cta" data-film="draw">${s.art ? "আবার আঁকো" : "আঁকো"} · ফ্রি</button></div>` : ""}`}${s.own ? "" : `<label class="f">ছবিতে যা থাকবে<textarea rows="4" data-k="shot.prompt">${esc(s.prompt || "")}</textarea></label><label class="f">যেভাবে নড়বে<textarea rows="2" data-k="shot.motion">${esc(s.motion || "")}</textarea></label>`}<label class="f">ক্যামেরা<select data-k="shot.cam">${CAMS.map(([k, n]) => `<option value="${k}" ${k === (s.cam || "in") ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <div class="tools">${one(s) ? `<span class="mut">Gemini কাজ করছে…</span>` : `${s.own ? "" : `<button class="btn sm" data-film="again">${s.url ? "আবার আঁকো" : "ছবি আঁকো"} · ${usd(info.price.picture)}</button>`}${s.url && !s.own ? `<button class="btn sm" data-film="move">${s.clip ? "আবার চলমান করো" : "চলমান করো"} · $0.2–0.7</button>` : ""}${s.clip ? `<button class="btn sm" data-film="still">ক্লিপ সরাও</button>` : ""}`}<label class="btn sm">নিজের ছবি<input type="file" accept="image/*" hidden data-gown></label><button class="btn sm" data-film="board">সব ছবি</button><button class="btn sm" data-film="off">ছবি সরাও</button></div></div>`;
  }
  async function act(what, b) {
    const p = A.cur(), v = p.video, s = b.shot; if (!s) return; if (what === "board") return board(p); if (what === "off") { for (const x of v.beats) if (x.shot && x.shot.id === s.id) delete x.shot; return A.commit(p); } if (what === "still") { change(v, s.id, { clip: null }); return A.commit(p); }
    if (one(s)) return; if (!info.ready) { try { info = await A.api("/api/gemini"); } catch (e) { return A.toast(e.message, 1); } if (!info.ready) return open(p); }
    const ask = what === "draw" ? ((document.querySelector(`#beats [data-id="${b.id}"] [data-wish]`) || {}).value || "").trim().slice(0, 400) || "Draw it better: richer, clearer, with a different framing." : ""; const r = begin(p, A.work()); r.shot = s.id; A.panel(); try { if (what === "draw") await draw(r, [s], ask); else if (what === "again") { change(v, s.id, { again: (s.again || 0) + (s.url ? 1 : 0) }); await paint(r, [s]); } else { change(v, s.id, { moved: (s.moved || 0) + (s.clip ? 1 : 0) }); await move(r, [s]); } finish(r, r.miss ? new Error(r.miss) : null); if (!r.miss) { r.end = `হয়ে গেছে।${r.spent ? ` আনুমানিক খরচ ${usd(r.spent)}।` : ""}`; view(); } } catch (e) { finish(r, e); } A.panel();
  }
  async function own(file, b) { const p = A.cur(); try { const url = await A.art(file); if (b.shot) change(p.video, b.shot.id, { url, clip: null, own: 1 }); else b.shot = { id: "s" + rid(), url, own: 1, cam: "in" }; A.commit(p); } catch (e) { A.toast(e.message, 1); } }
  function init(ctx) {
    A = ctx; const box = document.createElement("div"); box.id = "filmBox"; $("renderBox").before(box); box.onclick = (e) => { const { stop, shut } = e.target.dataset, r = runs.find((x) => x.id === (stop || shut)); if (!r) return; if (shut) { runs.splice(runs.indexOf(r), 1); return view(); } r.stop = 1; r.stage = "থামাচ্ছি…"; view(); for (const j of r.jobs) A.api("/api/job/" + j, undefined, { method: "DELETE" }).catch(() => {}); };
    const b = document.createElement("button"); b.className = "btn gem"; b.id = "filmBtn"; b.textContent = "✦ Gemini"; b.title = LABEL; b.onclick = () => { const p = A.cur(); p ? A.film(p) : A.toast("আগে একটা টপিক বা প্রশ্ন দাও।"); }; $("download").before(b); A.api("/api/gemini").then((x) => (info = x)).catch(() => {});
  }
  const state = (p) => { const r = runs.find((x) => x.p === p && !x.end); return r ? "Gemini: " + r.stage : ""; };
  root.Painter = { LABEL, init, wish: (t) => { pending = t || ""; }, open, board, stageOf, compose, stepsOf, shotsOf, order, spans, line, form, act, own, state, busy: () => runs.some((r) => !r.end) };
})(typeof window !== "undefined" ? window : globalThis);
