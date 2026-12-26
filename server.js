// TenTen Reel Studio: a local web app. `npm start`, then open http://localhost:4310
import http from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile, stat, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { speak, mix, run, dataDir, VOICES } from "./lib/audio.js";
import { render } from "./lib/render.js";
import { about } from "./public/js/core/works.js";
import { gemini } from "./lib/gemini.js"; // optional: works only when a Gemini button is pressed

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(ROOT, "public"), DATA = dataDir(ROOT), PORT = +process.env.PORT || 4310;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".mp4": "video/mp4", ".wav": "audio/wav" };
const jobs = new Map();
const fail = (code, msg) => Object.assign(new Error(msg), { code });
const send = (res, code, body) => { const b = Buffer.from(JSON.stringify(body)); res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Content-Length": b.length, "Cache-Control": "no-store" }); res.end(b); };
async function body(req, max = 60e6) { const a = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw fail(413, "ফাইলটা অনেক বড়।"); a.push(c); } return Buffer.concat(a); }
const json = async (req) => { try { return JSON.parse((await body(req)).toString("utf8") || "{}"); } catch (e) { throw e.code ? e : fail(400, "bad JSON"); } };
const idOk = (s) => { if (!/^[\w-]{4,64}$/.test(s || "")) throw fail(400, "bad id"); return s; };
function limiter(n) { let on = 0; const q = []; const next = () => { if (on < n && q.length) { on++; const [f, ok, no] = q.shift(); f().then(ok, no).finally(() => { on--; next(); }); } }; return (f) => new Promise((ok, no) => { q.push([f, ok, no]); next(); }); }
const voiceQ = limiter(4), renderQ = limiter(1);

function job(work) { // long work: the page polls /api/job/<id>
  const j = { id: randomUUID(), state: "wait", stage: "লাইনে আছে", ac: new AbortController() }; jobs.set(j.id, j);
  work(j).then((r) => { j.state = "done"; j.result = r; }, (e) => { console.error(e); j.state = "error"; j.error = e.message; });
  if (jobs.size > 200) for (const [k, v] of jobs) { if (jobs.size <= 100) break; if (v.state === "done" || v.state === "error") jobs.delete(k); }
  return { job: j.id };
}

const api = {
  "GET /api/library": async () => JSON.parse(await readFile(path.join(DATA, "library.json"), "utf8").catch((e) => { if (e.code === "ENOENT") return '{"characters":[],"backgrounds":[]}'; throw e; })),
  "PUT /api/library": async (req) => { // characters and pictures kept for every video
    const b = await json(req), url = (u) => /^\/media\/art\/[\w.-]+$/.test(u || ""), text = (s, n) => String(s || "").slice(0, n);
    const lib = { characters: (b.characters || []).slice(0, 300).map((c) => ({ id: idOk(c.id), name: text(c.name, 60), about: text(c.about, 300), ref: url(c.ref) ? c.ref : "", poses: Object.fromEntries(Object.entries(c.poses || {}).filter(([k, u]) => /^\w{2,20}$/.test(k) && url(u))) })), backgrounds: (b.backgrounds || []).slice(0, 200).filter((x) => url(x.url)).map((x) => ({ id: idOk(x.id), name: text(x.name, 60), url: x.url })) };
    await mkdir(DATA, { recursive: true }); const f = path.join(DATA, "library.json"), t = `${f}.${randomUUID().slice(0, 6)}.tmp`; await writeFile(t, JSON.stringify(lib)); await rename(t, f); return lib;
  },
  "POST /api/voice": async (req) => {
    const { items = [], voice, speed } = await json(req);
    const r = await Promise.all(items.slice(0, 120).map((x) => voiceQ(() => speak(ROOT, String(x.text).slice(0, 1200), voice, speed)).then((v) => [x.id, v])));
    return Object.fromEntries(r.filter(([, v]) => v));
  },
  "POST /api/mix": async (req) => mix(ROOT, await json(req)),
  "POST /api/render": async (req) => {
    const b = await json(req); if (!b.project || !Array.isArray(b.project.beats) || !b.project.beats.length) throw fail(400, "ভিডিওতে কিছু নেই।");
    const m = /^\/media\/audio\/([0-9a-f]{40}\.wav)$/.exec(b.audio || "");
    return job((j) => renderQ(async () => { j.state = "run"; j.stage = "শুরু হচ্ছে"; if (j.cancelled) throw new Error("বাতিল করা হয়েছে"); return render({ origin: `http://127.0.0.1:${PORT}`, root: ROOT, job: j, project: b.project, workspace: b.workspace || {}, durs: b.durs || {}, audio: m ? path.join(DATA, "media/audio", m[1]) : null, from: +b.from || 0, to: +b.to || 0, fps: b.fps === 60 ? 60 : 30, scale: b.scale === 0.5 ? 0.5 : 1 }); }));
  },
  "POST /api/cutout": async (req, url) => { // a picture of the character -> transparent PNG, on this computer
    const data = await body(req, 25e6), key = createHash("sha1").update(data).digest("hex"), dir = path.join(DATA, "media/art"); await mkdir(dir, { recursive: true });
    const src = path.join(dir, key + ".src"), out = path.join(dir, `${key}-${url.searchParams.get("keep") ? "k" : "c"}.png`); await writeFile(src, data);
    try {
      if (url.searchParams.get("keep")) await run("ffmpeg", ["-v", "error", "-y", "-i", src, "-frames:v", "1", "-vf", "scale='min(1600,iw)':-2", out]);
      else {
        const px = await run("ffmpeg", ["-v", "error", "-i", src, "-frames:v", "1", "-vf", "scale=64:64,format=rgba", "-f", "rawvideo", "-"]); let clear = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 20) clear++;
        const cut = out + ".cut.png"; // already transparent pictures are only trimmed
        if (clear > px.length / 4 / 12) await run("ffmpeg", ["-v", "error", "-y", "-i", src, "-frames:v", "1", cut]); else await run(path.join(ROOT, "bin/cutout"), [src, cut]);
        await run("ffmpeg", ["-v", "error", "-y", "-i", cut, "-vf", "scale='if(gt(ih,1300),-2,iw)':'min(1300,ih)',format=rgba", out]); await rm(cut, { force: true });
      }
    } catch (e) { throw fail(422, /no subject/.test(e.message) ? "ছবিতে আলাদা করার মতো চরিত্র পাওয়া যায়নি। পুরো শরীরের পরিষ্কার ছবি দাও।" : "ছবিটা পড়া যায়নি: " + e.message); } finally { await rm(src, { force: true }); }
    return { url: "/media/art/" + path.basename(out) };
  },
  "GET /api/works": async () => { const dir = path.join(DATA, "works"); await mkdir(dir, { recursive: true }); const l = await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".json")).map(async (f) => { try { const w = JSON.parse(await readFile(path.join(dir, f), "utf8")); return about(w, (await stat(path.join(dir, f))).mtimeMs); } catch { return null; } })); return l.filter(Boolean).sort((a, b) => b.at - a.at); },
  "GET /api/health": async () => ({ ok: true, voices: Object.keys(VOICES) }),
};
Object.assign(api, gemini({ root: ROOT, json, job, limiter, origin: `http://127.0.0.1:${PORT}` }));
async function handle(req, res) {
  const host = (req.headers.host || "").replace(/:\d+$/, ""); if (!["localhost", "127.0.0.1"].includes(host)) throw fail(403, "local only");
  const url = new URL(req.url, "http://x"), p = decodeURIComponent(url.pathname);
  if (req.method !== "GET" && req.method !== "HEAD") { const o = req.headers.origin; if (o && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) throw fail(403, "other sites cannot use this server"); if (o && +new URL(o).port !== PORT) throw fail(403, "wrong origin"); }
  const h = api[`${req.method} ${p}`]; if (h) return send(res, 200, await h(req, url));
  let m = /^\/api\/job\/([\w-]+)$/.exec(p);
  if (m) { const j = jobs.get(m[1]); if (!j) throw fail(404, "job নেই"); if (req.method === "DELETE") { j.cancelled = true; j.ac.abort(); if (j.cancel) j.cancel(); } return send(res, 200, { state: j.state, stage: j.stage, error: j.error, result: j.result && j.result.file ? { url: j.result.url, dur: j.result.dur } : j.result, frames: j.frames, done: j.done, secs: j.t0 ? (Date.now() - j.t0) / 1000 : 0 }); }
  m = /^\/api\/work\/([\w-]+)$/.exec(p);
  if (m) {
    const f = path.join(DATA, "works", idOk(m[1]) + ".json"); await mkdir(path.dirname(f), { recursive: true });
    if (req.method === "PUT") { const w = await json(req); const t = `${f}.${randomUUID().slice(0, 6)}.tmp`; await writeFile(t, JSON.stringify(w)); await rename(t, f); return send(res, 200, { ok: true }); }
    if (req.method === "DELETE") { await rm(f, { force: true }); return send(res, 200, { ok: true }); }
    return send(res, 200, JSON.parse(await readFile(f, "utf8").catch(() => { throw fail(404, "কাজটা পাওয়া যায়নি"); })));
  }
  if (req.method !== "GET" && req.method !== "HEAD") throw fail(405, "no");
  const base = p.startsWith("/media/") ? path.join(DATA, "media") : PUB, rel = p.startsWith("/media/") ? p.slice(7) : p === "/" ? "index.html" : p.slice(1), file = path.resolve(base, rel);
  if (!file.startsWith(base + path.sep)) throw fail(403, "no");
  const st = await stat(file).catch(() => null); if (!st || !st.isFile()) throw fail(404, "not found");
  const head = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": p.startsWith("/media/") ? "max-age=31536000" : "no-cache", "X-Content-Type-Options": "nosniff" };
  if (url.searchParams.get("name")) head["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(url.searchParams.get("name").slice(0, 120))}`;
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ""); let a = 0, z = st.size - 1, code = 200;
  if (r && (r[1] || r[2])) { if (r[1]) { a = +r[1]; if (r[2]) z = Math.min(z, +r[2]); } else a = Math.max(0, st.size - +r[2]); if (a > z) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); return res.end(); } code = 206; head["Content-Range"] = `bytes ${a}-${z}/${st.size}`; }
  head["Content-Length"] = Math.max(0, z - a + 1); res.writeHead(code, head); if (req.method === "HEAD" || !st.size) return res.end();
  createReadStream(file, { start: a, end: z }).on("error", () => res.destroy()).pipe(res);
}
const server = http.createServer((req, res) => handle(req, res).catch((e) => { if (!Number.isInteger(e.code)) console.error(e); if (!res.headersSent) send(res, Number.isInteger(e.code) ? e.code : 500, { error: e.message }); else res.destroy(); }));
server.requestTimeout = 0;
server.listen(PORT, "127.0.0.1", () => console.log(`TenTen Reel Studio → http://localhost:${PORT}`));
server.on("error", (e) => { console.error(e.code === "EADDRINUSE" ? `Port ${PORT} ব্যস্ত। PORT=4311 npm start দিয়ে চালাও।` : e.message); process.exit(1); });
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { for (const j of jobs.values()) if (j.state === "run" && j.cancel) j.cancel(); process.exit(0); });
