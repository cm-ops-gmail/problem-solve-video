// The website version of the optional Gemini maker, against a pretend Google.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { g, DATA, errs, until, tap, film } from "./cloud-setup.mjs";
import { start, stop } from "./cloud-setup.mjs";

before(start); after(stop);

test("Gemini is asked from the browser with the person's own key, and the drawn scenes reach the MP4", async () => {
  await tap("#home [data-new]"); await tap("#picker [data-skip]"); await g.evaluate(() => { document.getElementById("paste").value = "১। $\\sqrt{49}$ কত?\nসমাধান:\n$\\sqrt{49} = 7$\nউত্তর: 7"; document.getElementById("readPaste").click(); }); await until(() => Studio.cur() && Studio.cur().video && !!Studio.reel);
  await tap("#filmBtn"); await until(() => !!document.getElementById("gKey")); await g.evaluate(() => { document.getElementById("gKey").value = "AIzaTESTTESTTESTTESTTEST-1234"; document.querySelector('[data-g="save"]').click(); }); await until(() => !!document.querySelector('[data-g="go"]')); await tap('[data-g="go"]');
  await until(() => Studio.reel && Studio.reel.items.filter((x) => x.shot && x.shot.art).length > 1 && !document.querySelector("#filmBox .pb"), 60000); const l = await g.evaluate(() => asked.filter((x) => x.q).map((x) => ({ heads: Object.keys(x.h).sort().join(), img: Array.isArray(x.q.input) ? x.q.input[0].data.length : 0 }))); assert.ok(l.every((x) => x.heads === "Content-Type,x-goog-api-key")); assert.ok(l.some((x) => x.img > 5000), "the drawn sheet was sent for the check");
  await g.evaluate(() => { Studio.work.settings.voice = "none"; const v = Studio.cur().video; v.beats = v.beats.filter((x) => /story|question/.test(x.kind)).slice(0, 2); }); const f = await film("drawn.mp4"); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", f, "-vf", "fps=1,scale=240:-1,tile=8x3", "-frames:v", "1", path.join(DATA, "drawn.png")]); assert.ok(readFileSync(f).length > 100000);
  // the ball of the first scene has moved by the same amount as in the preview
  const s = await g.evaluate(() => { const i = Studio.reel.items.find((x) => x.shot && x.shot.art); return i.shot.from; }), red = (t) => { const w = 270, h = 480, d = execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", f, "-frames:v", "1", "-vf", `scale=${w}:${h},format=rgb24`, "-f", "rawvideo", "-"]); let n = 0, x = 0; for (let y = 60; y < h * 0.6; y++) for (let c = 0; c < w; c++) { const i = (y * w + c) * 3; if (d[i] > 190 && d[i + 1] < 50 && d[i + 2] < 50) { n++; x += c; } } return n > 20 ? x / n : -1; }; const p = red(s + 1), q = red(s + 2); assert.ok(p > 0 && q > p + 20, `${p} ${q}`);
});

test("no page errors", () => assert.deepEqual(errs, []));
