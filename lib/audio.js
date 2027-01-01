// Narration (the offline Bangla voice of Teacher Insights, Microsoft neural voices through edge-tts, or the Mac's own voice), sound effects, music, and the final mix.
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, stat, rm, rename } from "node:fs/promises";
import path from "node:path";

import { RATE, speakable, wordMarks, trim, mixdown } from "../public/js/core/sound.js";
export { RATE, speakable, wordMarks };
export const dataDir = (root) => process.env.REEL_DATA || path.join(root, "data"); // tests use their own folder
export const VOICES = {
  teacher: { engine: "bn", id: "indic-tiny-tts-bengali-female" },
  apa: { engine: "bn", id: "bangladeshi-bangla-tts-vits-female", bn: "apa" },
  nabanita: { engine: "edge", id: "bn-BD-NabanitaNeural" }, pradeep: { engine: "edge", id: "bn-BD-PradeepNeural" },
  tanishaa: { engine: "edge", id: "bn-IN-TanishaaNeural" }, bashkar: { engine: "edge", id: "bn-IN-BashkarNeural" }, piya: { engine: "mac", id: "Piya" },
};
export function run(cmd, args, input, ms = 60000) {
  return new Promise((ok, no) => {
    const c = spawn(cmd, args), o = []; let e = "";
    const t = setTimeout(() => { c.kill("SIGKILL"); no(new Error(`${path.basename(cmd)} timed out`)); }, ms);
    c.stdout.on("data", (d) => o.push(d)); c.stderr.on("data", (d) => (e += d));
    c.on("error", (x) => { clearTimeout(t); no(x); });
    c.on("close", (code) => { clearTimeout(t); code === 0 ? ok(Buffer.concat(o)) : no(new Error(`${path.basename(cmd)}: ${e.trim().split("\n").pop() || code}`)); });
    c.stdin.on("error", () => {}); c.stdin.end(input || "");
  });
}
// lib/bn.py stays open while there is something to say: loading the voice takes longer than speaking a line
const bn = { child: null, jobs: new Map(), n: 0, idle: 0 };
function bnStart(root) {
  if (bn.child) return bn.child;
  const c = spawn(path.join(root, ".venv/bin/python"), [path.join(root, "lib/bn.py")]); let buf = "", err = ""; bn.child = c;
  c.stdout.setEncoding("utf8"); c.stdout.on("data", (d) => { buf += d; const l = buf.split("\n"); buf = l.pop(); for (const x of l) { let r; try { r = JSON.parse(x); } catch { continue; } const j = bn.jobs.get(r.id); if (j) r.error ? j.no(new Error(r.error)) : j.ok(r.words); } });
  c.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
  const gone = (e) => { if (bn.child === c) bn.child = null; for (const j of [...bn.jobs.values()]) if (j.c === c) j.no(e instanceof Error ? e : new Error(err.trim().split("\n").pop() || "voice stopped")); };
  c.on("error", gone); c.on("close", gone); c.stdin.on("error", () => {}); c.unref(); for (const s of [c.stdin, c.stdout, c.stderr]) s.unref();
  return c;
}
function bnSay(root, text, speed, out, voice) {
  return new Promise((ok, no) => {
    clearTimeout(bn.idle); const c = bnStart(root), id = ++bn.n;
    const end = (f) => (x) => { clearTimeout(t); bn.jobs.delete(id); if (!bn.jobs.size) { bn.idle = setTimeout(() => bn.child && bn.child.stdin.end(), 300000); bn.idle.unref(); } f(x); };
    const t = setTimeout(() => { c.kill("SIGKILL"); }, 120000);
    bn.jobs.set(id, { c, ok: end(ok), no: end(no) }); c.stdin.write(JSON.stringify({ id, text, speed, out, voice }) + "\n");
  });
}
const exists = (f) => stat(f).then((s) => s.size > 0, () => false);
const samples = (b) => new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1)));
const pending = new Map();
export async function speak(root, text, voice, speed = 0) {
  const v = VOICES[voice] || VOICES.teacher, said = speakable(text), r = Math.max(-30, Math.min(40, Math.round(+speed || 0)));
  if (!/[\p{L}\p{N}]/u.test(said)) return null;
  const dir = path.join(dataDir(root), "voice"), key = createHash("sha1").update([v.id, r, said, "w"].join("|")).digest("hex"), pcm = path.join(dir, key + ".pcm");
  if (!(await exists(pcm))) {
    if (!pending.has(key)) pending.set(key, (async () => {
      await mkdir(dir, { recursive: true });
      const id = path.join(dir, `${key}-${randomUUID().slice(0, 6)}`), txt = id + ".txt", raw = id + ({ mac: ".aiff", bn: ".wav" }[v.engine] || ".mp3");
      let words = [];
      try {
        await writeFile(txt, said);
        if (v.engine === "mac") await run("say", ["-v", v.id, "-r", String(Math.round(170 * (1 + r / 100))), "-f", txt, "-o", raw]);
        else if (v.engine === "bn") for (let a = 0; ; a++) {
          try { words = await bnSay(root, said, 1 + r / 100, raw, v.bn); break; }
          catch (e) { if (a) throw new Error(`এই কণ্ঠ চালু হয়নি (${e.message})। অন্য একটা কণ্ঠ বেছে নাও।`); }
        }
        else for (let a = 0; ; a++) {
          try { words = JSON.parse(await run(path.join(root, ".venv/bin/python"), [path.join(root, "lib/say.py"), txt, v.id, `${r >= 0 ? "+" : ""}${r}%`, raw], "", 40000)); if (await exists(raw)) break; throw new Error("no audio"); }
          catch (e) { if (a >= 2) throw new Error(`অনলাইন কণ্ঠ থেকে সাড়া মেলেনি (${e.message})। ইন্টারনেট দেখো, অথবা “টিচার ইনসাইটস” কণ্ঠ বেছে নাও, ওটা ইন্টারনেট ছাড়াই চলে।`); await new Promise((s) => setTimeout(s, 700 * (a + 1))); }
        }
        await run("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af", "loudnorm=I=-17:TP=-2:LRA=7", "-ar", String(RATE), "-ac", "1", "-f", "s16le", id + ".pcm"]);
        const cut = trim(samples(await readFile(id + ".pcm"))); await writeFile(id + ".pcm", new Uint8Array(cut.pcm.buffer, cut.pcm.byteOffset, cut.pcm.byteLength)); await writeFile(path.join(dir, key + ".json"), JSON.stringify(wordMarks(said, words, cut.lead, cut.pcm.length / RATE)));
        await rename(id + ".pcm", pcm);
      } finally { await Promise.all([txt, raw].map((f) => rm(f, { force: true }))); pending.delete(key); }
    })());
    await pending.get(key);
  }
  return { key, dur: (await stat(pcm)).size / 2 / RATE, marks: await readFile(path.join(dir, key + ".json"), "utf8").then(JSON.parse, () => []) };
}

export async function mix(root, { voices = [], ...o }) {
  const found = []; for (const v of voices) if (/^[0-9a-f]{40}$/.test(v.key)) found.push({ at: v.at, pcm: samples(await readFile(path.join(dataDir(root), "voice", v.key + ".pcm"))) });
  const { wav, dur } = mixdown({ ...o, voices: found }), name = createHash("sha1").update(wav).digest("hex") + ".wav", dir = path.join(dataDir(root), "media", "audio");
  await mkdir(dir, { recursive: true }); await writeFile(path.join(dir, name), wav); return { url: "/media/audio/" + name, dur };
}
