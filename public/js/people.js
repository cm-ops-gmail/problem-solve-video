/* The character library: every character has a name and a picture for each pose, kept for all videos.
 * People.list, People.get(id), People.manage(id), People.combo(el, onPick) */
(function (root) {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])), bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]), rid = () => Math.random().toString(36).slice(2, 10);
  const POSES = root.Reel.POSES; let lib = { characters: [], backgrounds: [] }, onChange = () => {}, toast = console.log, busy = 0;
  const face = (c) => c.poses.neutral || c.poses.explain || Object.values(c.poses)[0] || "", get = (id) => lib.characters.find((c) => c.id === id) || null;
  async function call(p, opt) { const r = await fetch(p, opt).catch(() => { throw new Error("সার্ভার বন্ধ আছে।"); }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "সমস্যা হয়েছে"); return j; }
  let line = Promise.resolve();
  const save = () => (line = line.then(() => call("/api/library", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lib) })).then(() => onChange(), (e) => toast("ভান্ডার সেভ হয়নি: " + e.message, 1)));
  const art = async (file, keep) => (await call("/api/cutout" + (keep ? "?keep=1" : ""), { method: "POST", body: file })).url;
  async function copy(t, m) { try { await navigator.clipboard.writeText(t); toast(m || "কপি হয়েছে"); } catch { const a = document.createElement("textarea"); a.value = t; (document.querySelector("dialog[open]") || document.body).appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); toast(ok ? m || "কপি হয়েছে" : "কপি করা গেল না", !ok); } }

  async function copyPic(u) { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": fetch(u).then((r) => r.blob()) })]); toast("ছবি কপি হয়েছে। AI-তে পেস্ট করো।"); } catch { const a = document.createElement("a"); a.href = u; a.download = "reference.png"; a.click(); toast("ছবিটা ডাউনলোড হয়েছে। AI-তে আপলোড করো।"); } }

  // ---------- drawing prompts ----------
  // The look is taken from the reference reels: a real person's likeness as a semi-realistic comic caricature.
  const STYLE = `ART STYLE (follow exactly): semi-realistic 2D digital comic caricature, like a premium vector cartoon portrait made from a photo.
- Bold, clean BLACK ink outline around the whole figure, thicker on the outside, thinner lines inside for the face, fingers and cloth folds.
- Smooth airbrushed skin shading with soft highlights on the forehead, nose and cheeks, plus one crisp darker shadow shape under the chin, hair and arms.
- Realistic facial features and natural-sized eyes with normal irises. Beard, stubble and moustache drawn as fine texture.
- Hair as dense dark shapes with visible strands and a few soft highlights.
- Head slightly larger than real life (whole body about 5 heads tall), normal adult hands with five fingers.
- Clothes in solid colours with simple folds and two or three shadow tones. Even, warm, bright light from the front upper left.
NOT anime, NOT manga, NOT chibi, NOT 3D / Pixar, NOT flat minimal vector, NOT watercolour, NOT a photo.`;
  const SAME = `IDENTITY (most important rule): this must be instantly recognisable as the SAME person as in the attached picture. Do not invent a new face, do not beautify, do not make them younger, slimmer or lighter-skinned.
Copy exactly from the attached picture: face shape, forehead, eyebrows, eye shape, nose, lips, ears, beard or moustache, hairstyle and hairline, skin tone, body build, glasses if any, and the same clothes, colours, printed text, logos and shoes.`;
  const FRAME = "PICTURE: one person only, full body from the top of the hair to the shoes, nothing cropped, centred, small margin on every side. Plain solid white background, no floor, no shadow on the ground, no scenery, no extra text, no frame. Portrait 2:3, high resolution.";
  const CLOSE = "PICTURE: one person only, CLOSE-UP portrait from the chest up, the head fills most of the picture, nothing of the hair cropped. Plain solid white background, no scenery, no text, no frame. Portrait 4:5, high resolution.";
  const frameOf = (k) => (/^face/.test(k) ? CLOSE : FRAME);
  const who = (c) => c.name || "this person";
  const basePrompt = (c) => !c.ref && c.about ? `Create a cartoon character for educational videos: ${who(c)}, ${c.about}. A friendly Bangladeshi person with a natural, believable face. If a photo is attached, it is the reference: keep the SAME person, face, hair, skin tone and clothes exactly.\n\n${STYLE}\n\nPOSE: ${POSES[0][2]}.\n${FRAME}\nFile name: neutral.png` : `The attached picture is the reference photo of ${who(c)}. Redraw this exact person as a cartoon character.\n\n${SAME}\nIf the photo does not show the legs or shoes, continue the same outfit with plain dark trousers and simple black sneakers.\n\n${STYLE}\n\nPOSE: ${POSES[0][2]}.\n${FRAME}${c.about ? `\nAbout the person (only for the mood, never change the face or clothes because of it): ${c.about}.` : ""}\nFile name: neutral.png`;
  const posePrompt = (c, k) => { const p = POSES.find((x) => x[0] === k); return `The attached picture is the reference of ${who(c)}. Draw the SAME person again. Change ONLY the pose and the expression.\n\n${SAME}\n\n${STYLE}\nIf the attached picture is already a cartoon in this style, match its line thickness, colours and proportions exactly, so all pictures look like frames of one cartoon.\n\nNEW POSE: ${p[2]}.\n${frameOf(k)}\nFile name: ${k}.png`; };
  const allPrompts = (c) => `The attached picture is the reference of ${who(c)}. Make ${POSES.length} separate images of this same person, one at a time, one pose per image. After each image wait for me to write "next". For every image look at the attached reference again, not at your previous image, so the face never drifts.\n\n${SAME}\n\n${STYLE}\n\n${FRAME}\nOnly for the poses whose name starts with \"face\": ${CLOSE}\n\nPOSES:\n${POSES.map((p, i) => `${i + 1}. ${p[0]}: ${p[2]}`).join("\n")}\n\nUse the word before the colon as the file name.`;
  const scenePrompt = (names) => `Paint background illustrations for an educational cartoon video, one image each:\n${names.map((n, i) => `${i + 1}. ${n}`).join("\n")}\nStyle: detailed semi-realistic 2D comic background, thin dark ink outlines on buildings, trees and objects, rich natural colours, smooth painted shading, realistic light and reflections, strong depth with foreground, middle and far distance. It must match a semi-realistic comic caricature character with bold black outlines. NOT anime, NOT 3D, NOT flat vector. Setting: Bangladesh. Eye-level camera. Empty clear ground across the lower third where a character will stand. No people, no text, no watermark. Landscape 7:5, high resolution.`;

  // "rayhan-think 2.png" -> think; the longest name wins, so walk2 is not read as walk
  const ALSO = { neutral: /normal|idle|stand|base|front/i, explain: /teach|present/i, talk: /speak|mouth/i, think: /confus/i, idea: /bulb|eureka/i, happy: /smile|joy/i, celebrate: /jump|cheer|win/i, thumbsup: /thumb|like/i, wave: /hello|\bhi\b|greet/i, shock: /surpris|scare|wow/i, worried: /worry|nervous|tens/i, sad: /cry|upset/i, write: /note|pen/i, sit: /chair/i };
  const guess = (n) => { const f = n.toLowerCase().replace(/\.\w+$/, "").replace(/[\s_-]+/g, ""); return POSES.map((p) => p[0]).sort((a, b) => b.length - a.length).find((k) => f.includes(k)) || Object.keys(ALSO).find((k) => ALSO[k].test(n)) || ""; };
  const isPic = (f) => /^image\//.test(f.type);

  async function put(c, jobs, draw) { // [[pose, file]]
    let ok = 0; busy = jobs.length; draw();
    for (const [k, f] of jobs) { try { c.poses[k] = await art(f); ok++; } catch (e) { toast(`${f.name}: ${e.message}`, 1); } busy--; draw(); }
    await save(); if (ok) toast(`${bn(ok)}টি ছবি যোগ হয়েছে`);
  }
  function manage(id, done) {
    const d = document.getElementById("dlg"); let sel = get(id) || lib.characters[0] || null, find = "", sure = "";
    const draw = () => {
      const l = lib.characters.filter((c) => c.name.toLowerCase().includes(find)), c = sel;
      d.innerHTML = `<div class="lib"><div class="ll"><h2>চরিত্রের ভান্ডার</h2><form class="row" id="libNew"><input id="libName" placeholder="নতুন চরিত্রের নাম, যেমন: রায়হান" maxlength="60"><button class="btn cta">যোগ</button></form>${lib.characters.length > 6 ? `<input id="libFind" placeholder="খোঁজো" value="${esc(find)}" style="margin-top:8px">` : ""}<div class="lc">${l.map((x) => `<button class="ch ${c && x.id === c.id ? "on" : ""}" data-c="${x.id}">${face(x) || x.ref ? `<img src="${esc(face(x) || x.ref)}" alt="">` : `<i>?</i>`}<span><b>${esc(x.name)}</b><small>${bn(Object.keys(x.poses).length)}টি ভঙ্গি</small></span></button>`).join("") || `<p class="mut">এখনো কোনো চরিত্র নেই। ওপরে একটা নাম লিখে “যোগ” চাপো।</p>`}</div></div>
      <div class="lr">${c ? `<div class="row"><input id="libEdit" value="${esc(c.name)}" aria-label="নাম" maxlength="60"><input id="libAbout" value="${esc(c.about)}" placeholder="পরিচয়, যেমন: হাসিখুশি বিজ্ঞানের শিক্ষক" aria-label="পরিচয়"></div>
        <div class="rf">${c.ref ? `<img src="${esc(c.ref)}" alt="রেফারেন্স ছবি">` : "<i>?</i>"}<div><b>রেফারেন্স ছবি</b><p class="mut">${c.ref ? "প্রতিটি প্রম্পটের সাথে এই ছবিটাও দিতে হবে, না হলে চেহারা বদলে যাবে। আগে “ছবি কপি” চেপে AI-তে পেস্ট করো, তারপর প্রম্পট কপি করে পেস্ট করো।" : "আসল মানুষটার পরিষ্কার একটা ছবি এখানে রাখো। মুখ, চুল আর জামা যেন ভালো দেখা যায়।"}</p><div class="row wrap">${c.ref ? `<button class="btn sm cta" data-a="ref">ছবি কপি</button>` : ""}<label class="btn sm">${c.ref ? "ছবি বদলাও" : "ছবি দাও"}<input type="file" accept="image/*" hidden id="libRef"></label></div></div></div>
        <div class="row wrap"><label class="btn cta">সব ছবি একসাথে দাও<input type="file" accept="image/*" multiple hidden id="libMany"></label><button class="btn" data-p="base">চরিত্র বানানোর প্রম্পট</button><button class="btn" data-p="all">সব ভঙ্গির প্রম্পট</button></div>
        <p class="mut">প্রতিটি ঘরের “প্রম্পট” চাপলে শুধু ওই ভঙ্গির প্রম্পট কপি হবে। ছবি বানানোর যেকোনো AI-তে রেফারেন্স ছবিসহ দাও। প্রথমে “স্বাভাবিক” বানাও; সেটা পছন্দ হলে পরের ভঙ্গিগুলোতে আসল ছবি আর ওই কার্টুন দুটোই দাও। ফাইলের নাম think, happy, walk… রাখলে একসাথে দিলেও ঠিক ঘরে বসবে। সব ভঙ্গি না দিলেও চলবে, কাছাকাছিটা ব্যবহার হবে।${busy ? ` <b>${bn(busy)}টি ছবি তৈরি হচ্ছে…</b>` : ""}</p>
        <div class="pg">${POSES.map(([k, n]) => `<div class="po ${c.poses[k] ? "has" : ""}"><label title="${esc(n)}">${c.poses[k] ? `<img src="${esc(c.poses[k])}" alt="${esc(n)}">` : `<i>+</i>`}<input type="file" accept="image/*" hidden data-k="${k}"></label>${c.poses[k] ? `<button class="x" data-rm="${k}" aria-label="${esc(n)} ছবি সরাও">✕</button>` : ""}<b>${esc(n)}</b><button class="link" data-p="${k}">প্রম্পট</button></div>`).join("")}</div>` : `<div class="none"><b>প্রথমে একটা চরিত্র বানাও</b><p class="mut">নাম দিলে এখানে তার সব ভঙ্গির ঘর আর প্রতিটির প্রম্পট আসবে।</p></div>`}
      <div class="row">${c ? `<button class="btn sm" data-a="del">${sure === c.id ? "নিশ্চিত? আবার চাপো" : "চরিত্রটা মুছো"}</button>` : ""}<span class="sp"></span><button class="btn cta" data-a="use">${c && done ? "এই চরিত্র ব্যবহার করো" : "ঠিক আছে"}</button></div></div></div>`;
    };
    d.onclick = (e) => {
      const t = e.target.closest("button"), s = t && t.dataset; if (!t) return;
      if (s.c) { sel = get(s.c); sure = ""; draw(); } if (s.p) { const c = sel; copy(s.p === "base" ? basePrompt(c) : s.p === "all" ? allPrompts(c) : s.p === "neutral" ? basePrompt(c) : posePrompt(c, s.p), "প্রম্পট কপি হয়েছে"); }
      if (s.rm) { delete sel.poses[s.rm]; save(); draw(); } if (s.a === "del") { if (sure !== sel.id) { sure = sel.id; return draw(); } lib.characters = lib.characters.filter((x) => x !== sel); sel = lib.characters[0] || null; sure = ""; save(); draw(); }
      if (s.a === "ref") copyPic(sel.ref);
      if (s.a === "use") { d.close(); if (done && sel) done(sel.id); }
    };
    d.onchange = async (e) => {
      const el = e.target, c = sel; if (el.id === "libEdit") { c.name = el.value.trim() || c.name; save(); return draw(); } if (el.id === "libAbout") { c.about = el.value.trim(); return save(); }
      if (el.dataset.k && el.files[0]) return put(c, [[el.dataset.k, el.files[0]]], draw);
      if (el.id === "libRef" && el.files[0]) { try { c.ref = await art(el.files[0], true); save(); toast("রেফারেন্স ছবি রাখা হয়েছে"); } catch (x) { toast(x.message, 1); } return draw(); }
      if (el.id === "libMany") { const jobs = [], lost = []; for (const f of [...el.files].filter(isPic)) { let k = guess(f.name); if (!k || jobs.some((j) => j[0] === k)) { if (!k && !c.poses.neutral && !jobs.some((j) => j[0] === "neutral")) k = "neutral"; else { lost.push(f.name); continue; } } jobs.push([k, f]); } await put(c, jobs, draw); if (lost.length) toast(`কোন ভঙ্গি বুঝিনি: ${lost.slice(0, 4).join(", ")}${lost.length > 4 ? "…" : ""}। ঘরে ক্লিক করে আলাদা দাও।`, 1); }
    };
    d.oninput = (e) => { if (e.target.id === "libFind") { find = e.target.value.trim().toLowerCase(); const p = e.target.selectionStart; draw(); const n = document.getElementById("libFind"); n.focus(); n.setSelectionRange(p, p); } };
    d.onsubmit = (e) => { e.preventDefault(); const n = document.getElementById("libName").value.trim(); if (!n) return; sel = { id: "c" + rid(), name: n, about: "", poses: {} }; lib.characters.push(sel); save(); draw(); };
    d.addEventListener("close", () => { d.onsubmit = d.oninput = d.onchange = d.onclick = null; }, { once: true });
    draw(); d.showModal();
  }

  // ---------- searchable dropdown ----------
  function combo(el, value, onPick, none = "চরিত্র ছাড়া (টেন টেন)") { // value() -> {id, name, face} now chosen; onPick(id)
    el.classList.add("combo"); el.innerHTML = `<span class="cf"></span><input role="combobox" aria-expanded="false" aria-label="চরিত্র খোঁজো" autocomplete="off" placeholder="চরিত্র খোঁজো…"><span class="ca">▾</span><div class="cl" role="listbox" hidden></div>`;
    const inp = el.querySelector("input"), box = el.querySelector(".cl"); let on = 0, rows = [];
    const paint = () => { const v = value(); el.querySelector(".cf").innerHTML = v.face ? `<img src="${esc(v.face)}" alt="">` : ""; if (document.activeElement !== inp) inp.value = v.name; };
    const list = (q) => { rows = [{ id: "", name: none, face: "" }, ...lib.characters.map((c) => ({ id: c.id, name: c.name, face: face(c), n: Object.keys(c.poses).length }))].filter((r) => r.name.toLowerCase().includes(q)); on = Math.min(on, Math.max(0, rows.length - 1)); box.innerHTML = rows.map((r, i) => `<div role="option" class="${i === on ? "on" : ""}" data-i="${i}">${r.face ? `<img src="${esc(r.face)}" alt="">` : `<i></i>`}<span>${esc(r.name)}</span>${r.n !== undefined ? `<small>${r.n ? bn(r.n) + "টি ভঙ্গি" : "ছবি নেই"}</small>` : ""}</div>`).join("") || `<p class="mut">এই নামে কেউ নেই</p>`; };
    const close = () => { box.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.blur(); paint(); }, choose = (r) => { if (!r) return; close(); onPick(r.id); };
    inp.onfocus = () => { inp.value = ""; on = 0; list(""); box.hidden = false; inp.setAttribute("aria-expanded", "true"); }; inp.oninput = () => { on = 0; list(inp.value.trim().toLowerCase()); }; inp.onblur = () => setTimeout(() => { if (!box.hidden) close(); }, 120);
    inp.onkeydown = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); on = (on + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % Math.max(1, rows.length); list(inp.value.trim().toLowerCase()); const o = box.querySelector(".on"); if (o) o.scrollIntoView({ block: "nearest" }); } if (e.key === "Enter") { e.preventDefault(); choose(rows[on]); } if (e.key === "Escape") close(); };
    box.onpointerdown = (e) => { const r = e.target.closest("[data-i]"); if (r) { e.preventDefault(); choose(rows[+r.dataset.i]); } }; paint(); return paint;
  }
  root.People = { async load(o) { onChange = o.onChange; toast = o.toast; lib = await call("/api/library"); }, get, face, manage, combo, copy, scenePrompt, posePrompt, basePrompt, allPrompts, guess, save, get lib() { return lib; } };
})(window);
