// The website version, as on Vercel: static files and api/voice.py. Works stay in the browser and the MP4 is made there. Needs the real Chrome (H.264).
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

export const PORT = 44000 + (process.pid % 1000), U = `http://localhost:${PORT}`, dir = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DATA = mkdtempSync(path.join(os.tmpdir(), "reel-cloud-")), wait = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((f) => f && existsSync(f)); let srv, b; export let g;
export const until = async (f, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(100)) if (await g.evaluate(f)) return; assert.fail("timed out: " + f); }, tap = async (q) => { await g.waitForSelector(q, { timeout: 20000 }); await g.evaluate((q) => document.querySelector(q).click(), q); };
export const file = (u) => g.evaluate(async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }, u).then((s) => Buffer.from(s, "base64"));
export const film = async (name) => { await tap("#download"); await until(() => { const r = Studio.renders.at(-1); return r && (r.url || r.error); }, 90000); const r = await g.evaluate(() => ({ url: Studio.renders.at(-1).url, error: Studio.renders.at(-1).error })); assert.ok(r.url, r.error); const f = path.join(DATA, name); writeFileSync(f, await file(r.url)); return f; };
export const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", f]));

export async function start() {
  srv = spawn(path.join(dir, ".venv/bin/python"), ["tools/vercel-like.py", PORT], { cwd: dir, stdio: "ignore" }); for (let i = 0; i < 80 && !(await fetch(U).then(() => 1, () => 0)); i++) await wait(100);
  b = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--autoplay-policy=no-user-gesture-required"] }); g = await b.newPage(); g.on("pageerror", (e) => errs.push(e.message)); await g.setViewport({ width: 1500, height: 980 });
  await g.evaluateOnNewDocument(() => { // a pretend Google
    const real = window.fetch; window.asked = []; const svg = (a, n = 24) => `<svg ${a}>${Array.from({ length: n }, (_, i) => `<rect x="${i * 40}" y="${600 + i}" width="60" height="50" fill="hsl(${i * 15} 60% 50%)"/>`).join("")}<circle id="ball" cx="100" cy="300" r="60" fill="#d11"><animate attributeName="cx" from="100" to="900" dur="4s" fill="freeze"/></circle><text x="300" y="200" font-size="60">নদী</text></svg>`;
    const shot = (when, step) => ({ when, step, place: "river", hero: true, others: [], pose: "point", shows: "a river", picture: "the hero at a river", motion: "water", camera: "in", key: false, caption: when === "step" ? "" : "নদীটা কত বড়?", say: when === "step" ? "" : "নদীটা কত বড়?", thought: "", chip: "", scene: "river", move: "talk", face: "none", set: "🌳@60" });
    window.fetch = (u, o) => { u = String(u); if (!u.startsWith("https://generativelanguage")) return real(u, o); const q = o.body ? JSON.parse(o.body) : null; window.asked.push({ u, h: o.headers, q }); const give = (t) => new Response(JSON.stringify({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: t }] }] }));
      if (o.headers["x-goog-api-key"] !== "AIzaTESTTESTTESTTESTTEST-1234") return Promise.resolve(new Response(JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: "API key not valid." } }), { status: 400 })); if (!q) return Promise.resolve(new Response("{}"));
      if (q.response_format) return Promise.resolve(give(JSON.stringify({ subject: "a river", title: "নদী", cast: [], places: [{ id: "river", look: "a river" }], shots: [shot("open", 0), shot("step", 1), shot("end", 0)] }))); const t = typeof q.input === "string" ? q.input : q.input.at(-1).text;
      if (/The sheet shows/.test(t)) return Promise.resolve(give("OK")); if (/^PLACES, each/m.test(t)) return Promise.resolve(give(svg('data-place="river" viewBox="0 0 1600 867"', 40))); return Promise.resolve(give([...t.matchAll(/^SCENE (\d+)/gm)].map((m) => svg(`data-shot="${m[1]}" data-place="river" data-view="100 0 1000" viewBox="0 0 1020 867"`)).join("\n"))); };
  });
  await g.goto(U + "/?cloud"); await until(() => !!window.Studio && !!document.querySelector("#home [data-new]") && !!navigator.serviceWorker.controller);
}
export async function stop() { if (b) { b.process().once("exit", () => {}); await b.close(); } srv.kill(); }
