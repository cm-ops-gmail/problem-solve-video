// Paints the scenes of public/js/scenes.js into public/art, so that previews and exports only have to load them.
// Run it again after changing a scene:  node tools/paint-scenes.mjs   (the studio must be running)
import { mkdir, writeFile, rm } from "node:fs/promises"; import path from "node:path"; import { fileURLToPath } from "node:url"; import puppeteer from "puppeteer-core"; import { findChrome } from "../lib/render.js";
const out = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "public/art"), files = new Map();
const b = await puppeteer.launch({ executablePath: findChrome(), headless: "shell" }), p = await b.newPage(), n = {};
await p.exposeFunction("putArt", (id, type, data) => { n[id] = (n[id] || 0) + 1; const f = `${id}-${n[id]}.${type}`; files.set(f, Buffer.from(data, "base64")); return "/art/" + f + "?v=" + Date.now().toString(36); });
await p.evaluateOnNewDocument(() => { window.keepArt = (blob, id) => new Promise((ok) => { const r = new FileReader(); r.onload = () => window.putArt(id, blob.type.includes("jpeg") ? "jpg" : "webp", r.result.split(",")[1]).then(ok); r.readAsDataURL(blob); }); });
await p.goto(`http://localhost:${process.env.PORT || 4310}/render.html`);
const all = await p.evaluate(async () => { const o = {}; for (const { id } of Scenes.list()) o[id] = await Scenes.paint(id); return o; });
await b.close(); await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
for (const [f, d] of files) await writeFile(path.join(out, f), d); await writeFile(path.join(out, "scenes.json"), JSON.stringify(all));
console.log(`${files.size} pictures, ${(Object.values(Object.fromEntries(files)).reduce((s, x) => s + x.length, 0) / 1e6).toFixed(1)} MB`);
