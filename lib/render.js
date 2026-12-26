// Photographs the HTML video frame by frame in headless Chrome and lets ffmpeg make the MP4.
import { spawn } from "node:child_process";
import { readdirSync, existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { run, dataDir } from "./audio.js";

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const pw = path.join(os.homedir(), "Library/Caches/ms-playwright");
  if (existsSync(pw)) for (const d of readdirSync(pw).filter((x) => x.startsWith("chromium_headless_shell-")).sort().reverse())
    for (const s of ["chrome-headless-shell-mac-arm64", "chrome-headless-shell-mac-x64"]) { const f = path.join(pw, d, s, "chrome-headless-shell"); if (existsSync(f)) return f; }
  for (const f of ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/usr/bin/google-chrome", "/usr/bin/chromium"]) if (existsSync(f)) return f;
  throw new Error("Chrome পাওয়া যায়নি। Google Chrome ইনস্টল করো।");
}

export async function render({ origin, root, job, project, workspace, durs, audio, fps = 30, scale = 1, from = 0, to = 0 }) {
  const chrome = findChrome(), tmp = path.join(dataDir(root), "tmp", job.id), outDir = path.join(dataDir(root), "media", "video");
  await mkdir(tmp, { recursive: true }); await mkdir(outDir, { recursive: true });
  const browsers = [], procs = [];
  job.cancel = () => { job.cancelled = true; browsers.forEach((b) => b.close().catch(() => {})); procs.forEach((p) => p.kill("SIGKILL")); };
  const open = async () => {
    const b = await puppeteer.launch({ executablePath: chrome, headless: /headless-shell/.test(chrome) ? "shell" : true, args: ["--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--font-render-hinting=none", "--disable-background-timer-throttling", ...(process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] : [])], protocolTimeout: 60000 });
    browsers.push(b); const p = await b.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.setViewport({ width: 1080, height: 1920, deviceScaleFactor: scale }); await p.goto(origin + "/render.html", { waitUntil: "load" });
    const total = await p.evaluate((a, b2, c) => window.start(a, b2, c), project, workspace, durs); if (errs.length) throw new Error(errs[0]);
    return { p, total, clips: await p.evaluate(() => reel.clips), cdp: await p.createCDPSession() };
  };
  try {
    const first = await open(), total = first.total, F0 = Math.round(from * fps), F1 = Math.round((to > 0 ? Math.min(to, total) : total) * fps), frames = Math.max(1, F1 - F0);
    const cores = os.cpus().length, n = Math.min(frames < 90 ? 1 : 4, Math.max(1, Math.floor(cores / 2)), Math.max(1, Math.floor(os.totalmem() / 2.5e9)));
    job.frames = frames; job.done = 0; job.stage = "ছবি আঁকছি"; job.t0 = Date.now();
    const parts = Array.from({ length: n }, (_, k) => [F0 + Math.floor((frames * k) / n), F0 + Math.floor((frames * (k + 1)) / n)]);
    const files = await Promise.all(parts.map(async ([a, b], k) => {
      const { cdp } = k ? await open() : first, file = path.join(tmp, `${k}.mp4`);
      const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-threads", "2", "-g", String(fps * 2), "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", file]);
      procs.push(ff); let err = ""; ff.stderr.on("data", (d) => (err += d)); ff.stdin.on("error", () => {});
      const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (c) => (c === 0 ? ok(file) : no(new Error("ffmpeg: " + err.slice(-300))))); }); done.catch(() => {});
      for (let i = a; i < b; i++) {
        if (job.cancelled) throw new Error("বাতিল করা হয়েছে");
        const r = await cdp.send("Runtime.evaluate", { expression: `reel.${first.clips ? "frame" : "seek"}(${(i / fps).toFixed(5)})`, awaitPromise: first.clips }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "seek failed");
        const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 93, optimizeForSpeed: true });
        if (!ff.stdin.write(Buffer.from(data, "base64"))) await Promise.race([new Promise((s) => ff.stdin.once("drain", s)), done]);
        job.done++;
      }
      ff.stdin.end(); return done;
    }));
    job.stage = "শব্দ জুড়ছি"; await Promise.all(browsers.map((b) => b.close().catch(() => {})));
    await writeFile(path.join(tmp, "list.txt"), files.map((f) => `file '${path.basename(f)}'`).join("\n"));
    const out = path.join(outDir, job.id + ".mp4"), len = frames / fps;
    const args = ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt")]; if (audio) args.push("-ss", String(F0 / fps), "-i", audio);
    args.push("-map", "0:v", ...(audio ? ["-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-ar", "48000"] : []), "-c:v", "copy", "-t", len.toFixed(3), "-movflags", "+faststart", out);
    await run("ffmpeg", args, "", 180000);
    return { file: out, url: `/media/video/${job.id}.mp4`, dur: len };
  } finally { await Promise.all(browsers.map((b) => b.close().catch(() => {}))); procs.forEach((p) => p.exitCode === null && p.kill("SIGKILL")); await rm(tmp, { recursive: true, force: true }); }
}
