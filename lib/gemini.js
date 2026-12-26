// The local side of the optional Gemini maker: files, ffmpeg and Chrome. What is asked and what is done with the answers: public/js/core/gemini.js
import http from "node:http";
import https from "node:https";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, readdir, rename, rm, stat, chmod } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { run, dataDir } from "./audio.js";
import { findChrome } from "./render.js";
import { gemini as core } from "../public/js/core/gemini.js";
export * from "../public/js/core/gemini.js";

const there = (f) => stat(f).then((s) => s.size > 0, () => false);
// node's fetch gives up after five minutes, and a clip may take longer
function request(url, { method = "GET", key, body, signal, hops = 3 } = {}) {
  return new Promise((ok, no) => {
    const u = new URL(url), data = body ? Buffer.from(JSON.stringify(body)) : null;
    const q = (u.protocol === "http:" ? http : https).request(u, { method, signal, headers: { ...(key ? { "x-goog-api-key": key } : {}), ...(data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}) } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops) { r.resume(); const to = new URL(r.headers.location, u); return ok(request(to.href, { key: to.host === u.host ? key : "", signal, hops: hops - 1 })); } // the key never goes to another address
      const a = []; let n = 0; r.on("data", (d) => { n += d.length; if (n > 300e6) q.destroy(new Error("too large")); a.push(d); }); r.on("end", () => ok({ status: r.statusCode, body: Buffer.concat(a) })); r.on("error", no);
    });
    q.setTimeout(900000, () => q.destroy(new Error("timeout"))); q.on("error", (e) => no(signal && signal.aborted ? new Error("বাতিল করা হয়েছে") : e)); q.end(data || undefined);
  });
}

function files(root, origin) {
  const DATA = dataDir(root), at = (u) => path.join(DATA, u), keyFile = path.join(DATA, "gemini.json"), test = !!process.env.GEMINI_BASE;
  const write = async (u, t) => { const f = at(u), tmp = `${f}.${randomUUID().slice(0, 6)}.tmp`; await mkdir(path.dirname(f), { recursive: true }); await writeFile(tmp, t); await rename(tmp, f); };
  return {
    base: process.env.GEMINI_BASE || "https://generativelanguage.googleapis.com/v1beta", fast: test, request, log: (x) => { if (!test) console.log(x); }, // tests put a pretend Google here; never the key or the content in the log
    sha: async (...x) => { const h = createHash("sha1"); x.forEach((v) => h.update(v).update("\0")); return h.digest("hex"); },
    getKey: () => readFile(keyFile, "utf8").then((t) => JSON.parse(t).key || "", () => ""), // kept only in this tool's own data folder, readable by this user only
    setKey: async (key) => { if (!key) return rm(keyFile, { force: true }); await mkdir(DATA, { recursive: true }); await writeFile(keyFile, JSON.stringify({ key }), { mode: 0o600 }); await chmod(keyFile, 0o600); },
    read: (u) => readFile(at(u), "utf8").catch(() => null), has: (u) => there(at(u)), write,
    savePicture: async (b64, u) => { const out = at(u), tmp = out + "." + randomUUID().slice(0, 6); await mkdir(path.dirname(out), { recursive: true }); await writeFile(tmp + ".src", Buffer.from(b64, "base64")); try { await run("ffmpeg", ["-v", "error", "-y", "-i", tmp + ".src", "-frames:v", "1", "-vf", "scale='min(2048,iw)':-2", "-q:v", "2", tmp + ".jpg"]); await rename(tmp + ".jpg", out); } finally { await rm(tmp + ".src", { force: true }); } },
    small: async (u) => (u === "mascot" ? await run("ffmpeg", ["-v", "error", "-i", path.join(root, "public/assets/ten-ten-blink.png"), "-vf", "crop=iw/2:ih:0:0,scale=-2:600", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"]) : await run("ffmpeg", ["-v", "error", "-i", at(u), "-vf", "scale='min(1024,iw)':'min(1024,ih)':force_original_aspect_ratio=decrease", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"])).toString("base64"),
    first: async (u) => (await run("ffmpeg", ["-v", "error", "-i", at(u), "-frames:v", "1", "-vf", "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720", "-f", "image2pipe", "-c:v", "mjpeg", "-q:v", "2", "-"])).toString("base64"),
    frames: async (mp4, id) => { // a clip is kept as single frames, so the preview and the export show exactly the same
      const dir = at("/media/clip/" + id), tmp = dir + "." + randomUUID().slice(0, 6); await mkdir(tmp, { recursive: true });
      try { await writeFile(path.join(tmp, "clip.mp4"), mp4); await run("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, "clip.mp4"), "-an", "-vf", "fps=24,scale=1020:867:force_original_aspect_ratio=increase:flags=lanczos,crop=1020:867", "-q:v", "3", path.join(tmp, "%04d.jpg")], "", 120000); const n = (await readdir(tmp)).filter((f) => /^\d{4}\.jpg$/.test(f)).length; if (n) await rename(tmp, dir).catch(async (e) => { if (!(await there(path.join(dir, "0001.jpg")))) throw e; }); return { id, n, fps: 24 }; } finally { await rm(tmp, { recursive: true, force: true }); }
    },
    sheet: async (docs, list, signal) => {
      const chrome = findChrome(), br = await puppeteer.launch({ executablePath: chrome, headless: /headless-shell/.test(chrome) ? "shell" : true, args: ["--hide-scrollbars", "--force-color-profile=srgb"], protocolTimeout: 60000 }), stop = () => br.close().catch(() => {}); if (signal) signal.addEventListener("abort", stop, { once: true });
      try { const p = await br.newPage(); await p.setViewport({ width: 1546, height: Math.ceil(list.length / 3) * 442 }); await p.goto(origin + "/render.html", { waitUntil: "load" }); const faults = await p.evaluate((l) => Drawn.sheet(l), list.map((x, i) => ({ doc: docs[i], hero: x.hero, secs: x.secs }))); return { faults, jpg: Buffer.from(await p.screenshot({ type: "jpeg", quality: 82 })).toString("base64") }; } finally { if (signal) signal.removeEventListener("abort", stop); await stop(); }
    },
  };
}
export const gemini = ({ root, json, job, limiter, origin }) => core({ io: files(root, origin), json, job, limiter });
