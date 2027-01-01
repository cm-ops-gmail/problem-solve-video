// The website version, as on Vercel: static files and api/voice.py. Works stay in the browser and the MP4 is made there. Needs the real Chrome (H.264).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { g, U, DATA, errs, wait, until, tap, film, probe } from "./cloud-setup.mjs";
import { start, stop } from "./cloud-setup.mjs";

before(start); after(stop);

test("a khata video from topic to MP4, with the Teacher Insights voice", async () => {
  assert.equal(await g.evaluate(() => document.querySelector('#voice [value="piya"]')), null); assert.ok(await g.evaluate(() => !!document.querySelector(".hm-keep")));
  await tap('#home [data-cls="class-8"]'); await g.waitForSelector('[data-sub="Mathematics"]'); await tap('[data-sub="Mathematics"]'); await g.waitForSelector(".chapter-card"); await g.evaluate(() => document.querySelectorAll(".chapter-card")[1].click()); await g.waitForSelector(".topic-card:not(.whole)"); await tap(".topic-card:not(.whole)"); await g.waitForSelector("#pkText");
  await tap('[data-kind="solve"]'); await tap('[data-style="notebook"]'); await g.evaluate(() => { document.getElementById("pkText").value = "১। $\\sqrt{49}$ কত?\nসমাধান:\n$\\sqrt{49} = 7$\nউত্তর: 7"; }); await tap("[data-make]"); await until(() => Studio.cur() && Studio.cur().video && !!Studio.reel);
  const f = await film("khata.mp4"), p = probe(f), v = p.streams.find((s) => s.codec_type === "video"), a = p.streams.find((s) => s.codec_type === "audio"); assert.deepEqual([v.codec_name, v.width, v.height, v.r_frame_rate], ["h264", 1080, 1920, "30/1"]); assert.ok(a && /aac|opus/.test(a.codec_name));
  const total = await g.evaluate(() => Studio.reel.total); assert.ok(Math.abs(+p.format.duration - total) < 0.2); assert.ok(Math.abs(+v.nb_read_frames - total * 30) < 2); const loud = execFileSync("sh", ["-c", `ffmpeg -i "$0" -af volumedetect -vn -f null - 2>&1`, f]).toString(); assert.ok(+/mean_volume: (-?[\d.]+)/.exec(loud)[1] > -32, loud.slice(-300));
  // the frame in the file is the frame in the preview
  const t = await g.evaluate(() => { const i = Studio.reel.items.find((x) => x.beat.kind === "answer"); Studio.show(i.end - 0.1); return i.end - 0.1; }); await wait(200); const el = await g.$("#phone"); await el.screenshot({ path: path.join(DATA, "a.png") }); execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", f, "-frames:v", "1", path.join(DATA, "b.png")]);
  const cmp = execFileSync("sh", ["-c", `ffmpeg -i "$0/a.png" -i "$0/b.png" -filter_complex "[0]crop=iw*.8:ih*.8,scale=432:768,format=rgb24[a];[1]crop=iw*.8:ih*.8,scale=432:768,format=rgb24[b];[a][b]psnr" -f null - 2>&1`, DATA]).toString(); assert.ok(+/average:([\d.]+)/.exec(cmp)[1] > 24, cmp.slice(-200));
});

test("the website's own server part speaks with both offline voices", async () => {
  const n = []; for (const voice of ["apa", "teacher"]) { const r = await fetch(U + "/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "গাছ আমাদের অক্সিজেন দেয়।", voice, speed: 0 }) }), b = Buffer.from(await r.arrayBuffer()), k = b.readUInt32LE(0), wav = b.subarray(4 + k); n.push([r.status, JSON.parse(b.subarray(4, 4 + k).toString()).words.length, (wav.length - 44) / wav.readUInt32LE(28), wav.readUInt32LE(24)]); }
  for (const [s, w, d] of n) { assert.equal(s, 200); assert.equal(w, 4); assert.ok(d > 1 && d < 6, String(d)); } assert.deepEqual(n.map((x) => x[3]), [22050, 24000]);
});

test("works, characters and pictures are still there after a reload", async () => {
  await wait(900); const u = await g.evaluate(async () => { const c = document.createElement("canvas"); c.width = 300; c.height = 500; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 300, 500); x.fillStyle = "#c33"; x.fillRect(100, 60, 100, 380); x.fillStyle = "#fff"; x.fillRect(130, 200, 40, 40); const r = await fetch("/api/cutout", { method: "POST", body: await new Promise((k) => c.toBlob(k)) }); return (await r.json()).url; }); assert.match(u, /^\/media\/art\/[0-9a-f]{40}-c\.png$/);
  await g.goto(U + "/"); await g.waitForSelector("#home .hm-work"); const im = await g.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return [i.width, i.height, x.getImageData(50, 160, 1, 1).data[3], x.getImageData(50, 160, 1, 1).data[1]]; }, u); assert.deepEqual(im, [100, 380, 255, 255]); // cut to the figure; the white inside it stays
  const busy = await g.evaluate(async () => { const c = document.createElement("canvas"); c.width = c.height = 80; const x = c.getContext("2d"); for (let i = 0; i < 6400; i++) { x.fillStyle = `hsl(${(i * 47) % 360} 90% ${20 + (i % 60)}%)`; x.fillRect(i % 80, (i / 80) | 0, 1, 1); } const r = await fetch("/api/cutout", { method: "POST", body: await new Promise((k) => c.toBlob(k)) }); return r.status; }); assert.equal(busy, 422);
  await tap("#home .hm-work [data-open]"); await until(() => Studio.reel && Studio.cur() && !!Studio.cur().video && document.querySelector("#stage .r-h2")); assert.equal(await g.evaluate(() => Studio.work.projects.length), 1);
});

test("no page errors", () => assert.deepEqual(errs, []));
