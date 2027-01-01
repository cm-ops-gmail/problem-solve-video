/* The website version (Vercel). There is no server that keeps anything: works, characters and pictures stay in this browser (core/disk.js, sw.js),
 * the sound is mixed and the MP4 is made here (film.js), and Gemini is asked straight from here with the person's own key.
 * Only the voice is made on the website's server (api/voice.py). The rest of the page keeps calling the same /api/... addresses.
 * On localhost this file does nothing, unless the address has ?cloud (for trying it out). */
(function (root) {
  "use strict";
  try { if (/[?&]cloud\b/.test(location.search)) sessionStorage.cloud = 1; } catch (e) { void e; }
  const on = !["localhost", "127.0.0.1"].includes(location.hostname) || !!sessionStorage.cloud; root.Cloud = { on, ready: Promise.resolve() }; if (!on) return;
  const net = root.fetch.bind(root), fail = (code, m) => Object.assign(new Error(m), { code }), RATE = 48000;
  const S = import("/js/core/sound.js"), G = import("/js/core/gemini.js"), W = import("/js/core/works.js"), { Disk } = root;
  const bytes = (x) => (typeof x === "string" ? new TextEncoder().encode(x) : x), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const sha = async (...l) => { const p = l.flatMap((x) => [bytes(x), new Uint8Array(1)]), a = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { a.set(x, i); i += x.length; } return hex(await crypto.subtle.digest("SHA-1", a)); };
  function limiter(n) { let now = 0; const q = [], next = () => { if (now < n && q.length) { now++; const [f, ok, no] = q.shift(); f().then(ok, no).finally(() => { now--; next(); }); } }; return (f) => new Promise((ok, no) => { q.push([f, ok, no]); next(); }); }
  const jobs = new Map(), voiceQ = limiter(3), filmQ = limiter(1);
  function job(work) { const j = { id: Math.random().toString(36).slice(2) + Date.now().toString(36), state: "wait", stage: "লাইনে আছে", ac: new AbortController() }; jobs.set(j.id, j); work(j).then((r) => { j.state = "done"; j.result = r; }, (e) => { console.error(e); j.state = "error"; j.error = e.message; }); return { job: j.id }; }

  // ---------- voice ----------
  const VOICES = ["teacher", "apa", "nabanita", "pradeep", "tanishaa", "bashkar"], asked = new Map();
  async function speak(text, voice, speed) {
    const s = await S, v = VOICES.includes(voice) ? voice : "teacher", said = s.speakable(text), r = Math.max(-30, Math.min(40, Math.round(+speed || 0))); if (!/[\p{L}\p{N}]/u.test(said)) return null;
    const key = await sha([v, r, said, "1"].join("|")), at = "/voice/" + key; let have = await Disk.get(at);
    if (!have) {
      if (!asked.has(key)) asked.set(key, (async () => {
        let res, m = ""; for (let a = 0; a < 3; a++) { res = await net("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: said, voice: v, speed: r }) }).catch(() => null); if (res && res.ok && !/octet-stream/.test(res.headers.get("Content-Type") || "")) res = { ok: false, status: 502, json: async () => ({ error: "ভুল উত্তর" }) }; if (res && res.ok) break; m = res ? ((await res.json().catch(() => ({}))).error || "HTTP " + res.status) : "ইন্টারনেট নেই"; if (res && res.status < 500 && res.status !== 429) break; await new Promise((ok) => setTimeout(ok, 900 * (a + 1))); }
        if (!res || !res.ok) throw fail(502, `কণ্ঠ তৈরি হয়নি (${m})। একটু পরে আবার চেষ্টা করো${v === "teacher" ? "" : ", অথবা “টিচার ইনসাইটস” কণ্ঠ নাও"}।`);
        const b = await res.arrayBuffer(), n = new DataView(b).getUint32(0, true), { words } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), au = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(b.slice(4 + n));
        const cut = s.trim(s.level(au.getChannelData(0))), dur = cut.pcm.length / RATE; await Disk.put(at, { pcm: cut.pcm, dur, marks: s.wordMarks(said, words, cut.lead, dur) });
      })().finally(() => asked.delete(key)));
      await asked.get(key); have = await Disk.get(at);
    }
    return { key, dur: have.body.dur, marks: have.body.marks };
  }

  // ---------- pictures ----------
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }, blobOf = (c, t = "image/png", q) => new Promise((ok) => c.toBlob(ok, t, q)), b64 = async (b) => (await root.Raster.pack(URL.createObjectURL(b))).split(",")[1];
  async function bitmap(b) { try { return await createImageBitmap(b); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i; } }
  const size = (i) => [i.naturalWidth || i.width, i.naturalHeight || i.height], fromDisk = async (u) => { const f = await Disk.get(u); if (!f) throw fail(404, "ছবিটা পাওয়া যায়নি"); return f.body; };
  const scaled = (im, k) => { const [w, h] = size(im), c = canvas(w * k, h * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c; };
  // a character on a plain background: the background is removed from the edges inwards, so white inside the figure stays
  function cutout(c) {
    const g = c.getContext("2d", { willReadFrequently: true }), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), a = d.data; let clear = 0; for (let i = 3; i < a.length; i += 4) if (a[i] < 20) clear++;
    if (clear <= (w * h) / 12) {
      const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
      const mid = [0, 1, 2].map((k) => edge.map((i) => a[i * 4 + k]).sort((p, q) => p - q)[edge.length >> 1]), far = (i) => Math.max(Math.abs(a[i * 4] - mid[0]), Math.abs(a[i * 4 + 1] - mid[1]), Math.abs(a[i * 4 + 2] - mid[2]));
      if (edge.filter((i) => far(i) < 34).length < edge.length * 0.6) throw fail(422, "ছবির পেছনটা এক রঙের না, তাই চরিত্র আলাদা করা গেল না। সাদা পেছনের ছবি বা স্বচ্ছ PNG দাও।");
      const seen = new Uint8Array(w * h), q = edge.filter((i) => far(i) < 34); q.forEach((i) => (seen[i] = 1));
      while (q.length) { const i = q.pop(), x = i % w; for (const n of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (n >= 0 && n < w * h && !seen[n] && far(n) < 34) { seen[n] = 1; q.push(n); } }
      for (let i = 0; i < w * h; i++) { if (seen[i]) a[i * 4 + 3] = 0; else { const x = i % w; if ((x && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || seen[i - w] || seen[i + w]) a[i * 4 + 3] = Math.min(a[i * 4 + 3], Math.max(60, Math.min(255, far(i) * 3))); } } g.putImageData(d, 0, 0);
    }
    let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 20 || y1 - y0 < 20) throw fail(422, "ছবিতে আলাদা করার মতো চরিত্র পাওয়া যায়নি। পুরো শরীরের পরিষ্কার ছবি দাও।"); const o = canvas(x1 - x0 + 1, y1 - y0 + 1); o.getContext("2d").drawImage(c, -x0, -y0); return o;
  }
  async function picture(file, keep) {
    const b = file instanceof Blob ? file : new Blob([file]), url = `/media/art/${await sha(new Uint8Array(await b.arrayBuffer()))}-${keep ? "k" : "c"}.png`; if (await Disk.get(url)) return { url };
    let im; try { im = await bitmap(b); } catch { throw fail(422, "ছবিটা পড়া যায়নি।"); } const [w, h] = size(im), c = keep ? scaled(im, Math.min(1, 1600 / w)) : cutout(scaled(im, Math.min(1, 1300 / h, 1600 / w))); await Disk.put(url, await blobOf(c), "image/png"); return { url };
  }

  // ---------- Gemini: from this browser straight to Google ----------
  const io = {
    base: "https://generativelanguage.googleapis.com/v1beta", fast: false, log: () => {}, sha,
    request: async (url, { method = "GET", key, body, signal } = {}) => { const r = await net(url, { method, signal, referrerPolicy: "no-referrer", headers: { ...(key ? { "x-goog-api-key": key } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: new Uint8Array(await r.arrayBuffer()) }; },
    getKey: async () => { const f = await Disk.get("/key/gemini"); return f ? f.body : ""; }, setKey: (k) => (k ? Disk.put("/key/gemini", k) : Disk.del("/key/gemini")),
    read: async (u) => { const f = await Disk.get(u); return f ? (typeof f.body === "string" ? f.body : f.body.text()) : null; }, write: (u, t) => Disk.put(u, t, "application/json"), has: async (u) => !!(await Disk.get(u)),
    savePicture: async (d, u) => { const im = await bitmap(await (await net("data:image/jpeg;base64," + d)).blob()); await Disk.put(u, await blobOf(scaled(im, Math.min(1, 2048 / size(im)[0])), "image/jpeg", 0.92), "image/jpeg"); },
    small: async (u) => { if (u === "mascot") { const im = await bitmap(await (await net("/assets/ten-ten-blink.png")).blob()), [w, h] = size(im), c = canvas((w / 2 / h) * 600, 600); c.getContext("2d").drawImage(im, 0, 0, w / 2, h, 0, 0, c.width, 600); return b64(await blobOf(c)); } const im = await bitmap(await fromDisk(u)); return b64(await blobOf(scaled(im, Math.min(1, 1024 / Math.max(...size(im)))))); },
    first: async (u) => { const im = await bitmap(await fromDisk(u)), [w, h] = size(im), k = Math.max(1280 / w, 720 / h), c = canvas(1280, 720); c.getContext("2d").drawImage(im, (1280 - w * k) / 2, (720 - h * k) / 2, w * k, h * k); return b64(await blobOf(c, "image/jpeg", 0.92)); },
    frames: async (mp4, id) => {
      const v = document.createElement("video"), url = URL.createObjectURL(new Blob([mp4], { type: "video/mp4" })); v.muted = true; v.preload = "auto"; v.src = url; await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(fail(422, "ক্লিপটা পড়া গেল না।")); });
      const n = Math.floor(v.duration * 24), w = v.videoWidth, h = v.videoHeight, k = Math.max(1020 / w, 867 / h), c = canvas(1020, 867), g = c.getContext("2d");
      try { for (let i = 0; i < n; i++) { await new Promise((ok, no) => { v.onseeked = ok; v.onerror = no; v.currentTime = (i + 0.5) / 24; }); g.drawImage(v, (1020 - w * k) / 2, (867 - h * k) / 2, w * k, h * k); await Disk.put(`/media/clip/${id}/${String(i + 1).padStart(4, "0")}.jpg`, await blobOf(c, "image/jpeg", 0.88), "image/jpeg"); } } finally { URL.revokeObjectURL(url); } return { id, n, fps: 24 };
    },
    sheet: (docs, list, signal) => root.Film.sheet(docs, list, signal),
  };

  // ---------- the addresses the page calls ----------
  const json = async (q) => { try { return JSON.parse(q.body || "{}"); } catch { throw fail(400, "bad JSON"); } };
  const api = {
    "GET /api/health": async () => ({ ok: true, voices: VOICES }),
    "GET /api/library": async () => { const f = await Disk.get("/library"); return f ? f.body : { characters: [], backgrounds: [] }; }, "PUT /api/library": async (q) => { const l = await json(q); await Disk.put("/library", l); return l; },
    "GET /api/works": async () => { const { about } = await W; return (await Disk.all("/work/")).map((f) => about(f.body, f.at)).sort((a, b) => b.at - a.at); },
    "POST /api/voice": async (q) => { const { items = [], voice, speed } = await json(q), r = await Promise.all(items.map((x) => voiceQ(() => speak(String(x.text).slice(0, 1200), voice, speed)).then((v) => [x.id, v]))); return Object.fromEntries(r.filter(([, v]) => v)); },
    "POST /api/mix": async (q) => { const { voices = [], ...o } = await json(q), l = []; for (const v of voices) { const f = await Disk.get("/voice/" + v.key); if (f) l.push({ at: v.at, pcm: f.body.pcm }); } const r = (await S).mixdown({ ...o, voices: l }); return { url: URL.createObjectURL(new Blob([r.wav], { type: "audio/wav" })), dur: r.dur }; },
    "POST /api/render": async (q) => { const b = await json(q); if (!b.project || !(b.project.beats || []).length) throw fail(400, "ভিডিওতে কিছু নেই।"); return job((j) => filmQ(async () => { if (j.cancelled) throw new Error("বাতিল করা হয়েছে"); j.state = "run"; j.stage = "শুরু হচ্ছে"; return root.Film.make(b, j); })); },
    "POST /api/cutout": (q) => picture(q.body, new URL(q.url, location.href).searchParams.get("keep")),
  };
  const gem = G.then((m) => m.gemini({ io, json, job, limiter }));
  async function route(q) {
    const p = new URL(q.url, location.href).pathname, k = `${q.method} ${p}`; if (api[k]) return api[k](q); let m = /^\/api\/job\/([\w-]+)$/.exec(p);
    if (m) { const j = jobs.get(m[1]); if (!j) throw fail(404, "job নেই"); if (q.method === "DELETE") { j.cancelled = true; j.ac.abort(); } return { state: j.state, stage: j.stage, error: j.error, result: j.result, frames: j.frames, done: j.done, secs: j.t0 ? (Date.now() - j.t0) / 1000 : 0 }; }
    m = /^\/api\/work\/([\w-]{4,64})$/.exec(p); if (m) { const at = "/work/" + m[1]; if (q.method === "PUT") { await Disk.put(at, await json(q)); return { ok: true }; } if (q.method === "DELETE") { await Disk.del(at); return { ok: true }; } const f = await Disk.get(at); if (!f) throw fail(404, "কাজটা পাওয়া যায়নি"); return f.body; }
    const g = (await gem)[k]; if (g) return g(q); throw fail(404, "not found");
  }
  root.fetch = (u, o = {}) => {
    const url = typeof u === "string" ? u : u.url || String(u); if (!url.startsWith("/api/")) return net(u, o); const s = o.signal; if (s && s.aborted) return Promise.reject(s.reason);
    const run = route({ url, method: (o.method || "GET").toUpperCase(), body: o.body }).then((r) => new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json" } }), (e) => { if (!Number.isInteger(e.code)) console.error(e); return new Response(JSON.stringify({ error: e.message }), { status: Number.isInteger(e.code) ? e.code : 500 }); });
    return s ? Promise.race([run, new Promise((_, no) => s.addEventListener("abort", () => no(s.reason), { once: true }))]) : run;
  };
  root.Cloud.ready = (async () => {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // asks the browser not to clear the works by itself
    if (!navigator.serviceWorker) throw new Error("এই ব্রাউজারে ছবি রাখা যায় না। সাধারণ (Private নয়) উইন্ডোতে Chrome বা Edge-এ খোলো।");
    await navigator.serviceWorker.register("/sw.js"); if (navigator.serviceWorker.controller) return;
    if (!(await new Promise((ok) => { navigator.serviceWorker.addEventListener("controllerchange", () => ok(1), { once: true }); setTimeout(() => ok(0), 5000); })) && !sessionStorage.swTried) { sessionStorage.swTried = 1; location.reload(); await new Promise(() => {}); }
  })();
})(window);
