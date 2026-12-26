// Turns the short story sheets (chapter.topic numbers) into public/js/drawn/<class>.js with the real topic names.
// node tools/drawn.mjs class-6 <folder with "Subject.txt" files>
import { readFileSync, writeFileSync, readdirSync } from "fs"; import { join } from "path";
const [cls, dir] = process.argv.slice(2), root = new URL("..", import.meta.url).pathname.replace(/%20/g, " "), { list } = JSON.parse(readFileSync(join(root, "public/data/topics.json"), "utf8"));
const out = []; let n = 0, miss = [];
for (const [c, sub, chaps] of list) {
  if (c !== cls) continue; const f = readdirSync(dir).find((x) => x === sub + ".txt"), got = new Set(); if (!f) { miss.push(sub); continue; }
  for (const part of readFileSync(join(dir, f), "utf8").trim().split(/\n(?=# )/)) { const [h, ...rows] = part.trim().split("\n"), [, ch, t, scene] = /^# (\d+)\.(\d+) (\S+)$/.exec(h), chap = chaps[ch - 1], name = chap && chap[1][t - 1]; if (!name) throw new Error(sub + " " + h); if (rows.length !== 4) throw new Error(sub + " " + h + ": " + rows.length + " shots"); const no = (/[\d০-৯]+/.exec(chap[0]) || [chap[0]])[0].replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)); got.add(ch + "." + t); out.push(`# ${sub} | ${no} | ${scene} | ${name}\n${rows.join("\n")}`); n++; }
  chaps.forEach((x, i) => x[1].forEach((y, j) => got.has(`${i + 1}.${j + 1}`) || miss.push(`${sub} ${i + 1}.${j + 1} ${y}`)));
}
const text = out.join("\n"); if (/[`\\]|\$\{/.test(text)) throw new Error("bad character");
writeFileSync(join(root, "public/js/drawn", cls + ".js"), `// One drawn story per topic of ${cls}. See the head of js/props.js for how a shot is written.\nTales.drawn("${cls}", \`\n${text}\n\`);\n`); console.log(cls, n, "stories", miss.length ? "missing: " + miss.join("; ") : "all topics covered");
