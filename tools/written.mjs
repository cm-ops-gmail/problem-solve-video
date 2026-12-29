// Turns hand-written story sheets into public/js/written/<class>.js with the real topic names.
// node tools/written.mjs class-7 <folder with "Subject.txt" files>
// a third word names another file for the same class: node tools/written.mjs ssc <folder> ssc-2  (only the subjects in the folder)
// a line: "chapter.topic scene[!] | opening | question | idea | ending | main picture"  (picture: see the head of public/js/props.js; ! = no jokes)
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "fs"; import { join } from "path"; import { fileURLToPath } from "url";
const [cls, dir, as = cls] = process.argv.slice(2), root = fileURLToPath(new URL("..", import.meta.url)), { list } = JSON.parse(readFileSync(join(root, "public/data/topics.json"), "utf8")), SCENES = /^(?:village|river|rain|classroom|lab|city|field|market|night|space|hills|beach|home|office|bank|shop|clinic|complab|stop|station|farm|site)!?$/;
const out = [], miss = [];
for (const [c, sub, chaps] of list) {
  if (c !== cls) continue; if (!readdirSync(dir).includes(sub + ".txt")) { if (as === cls) miss.push(sub); continue; } const got = new Set();
  for (const row of readFileSync(join(dir, sub + ".txt"), "utf8").trim().split("\n")) {
    const f = row.split(" | "), m = /^(\d+)\.(\d+) (\S+)$/.exec(f[0]), chap = m && chaps[m[1] - 1], name = chap && chap[1][m[2] - 1]; if (!name || !SCENES.test(m[3])) throw new Error(sub + ": " + f[0]);
    const key = m[1] + "." + m[2]; if (got.has(key)) throw new Error(sub + " twice: " + key); got.add(key); if (f.length < 6 || f.slice(1).some((x) => !x.trim())) throw new Error(sub + " " + key + ": " + f.length + " parts"); const no = (/[\d০-৯]+/.exec(chap[0]) || [chap[0]])[0].replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)); if (name.includes(" | ")) throw new Error("name " + name);
    out.push([sub, no, name, m[3], ...f.slice(1, 5), f.slice(5).join(" | ")].join(" | "));
  }
  chaps.forEach((x, i) => x[1].forEach((y, j) => got.has(`${i + 1}.${j + 1}`) || miss.push(`${sub} ${i + 1}.${j + 1} ${y}`)));
}
const text = out.join("\n").replace(/[`\\]|\$(?=\{)/g, "\\$&"); mkdirSync(join(root, "public/js/written"), { recursive: true });
writeFileSync(join(root, "public/js/written", as + ".js"), `// One hand-written story per topic of ${cls}. Made by tools/written.mjs.\nTales.written("${cls}", \`\n${text}\n\`);\n`); console.log(cls, out.length, "stories", miss.length ? "missing: " + miss.join("; ") : "all topics covered");
