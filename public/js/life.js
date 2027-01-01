/* What lives in a place while the story is told: birds, falling leaves, butterflies, fireflies, a shooting star; rickshaws and buses on the road,
 * a boat on the water, people who pass at the back, snow, fish and bubbles, a far flash of lightning, a cat in the house.
 * Life.make(sceneId, {calm}) -> { html, start(el) -> tick(t) } or null. A pure function of time, behind the people and the things. */
(function (root) {
  "use strict";
  const { sin, cos, abs, PI, floor } = Math, TAU = 2 * PI, K = "#1c1413";
  const set = (l) => new Set(l.split(" "));
  const SKY = set("village farm site city stop station market field hills river beach sansad ruins desert greece minar rally fort oldcity forest mangrove sea tea garden pond harbor ship airport fair teastall school roof park football bridge"), LEAF = set("village farm field garden forest park school pond teastall mangrove tea fort ruins minar"), WING = set("village farm field garden park tea pond school"), GLOW = set("night roofnight camp"), DARK = set("night roofnight camp");
  const LEAVES = [["#e8a13a", "#b5651d"], ["#7fb03a", "#4f7a22"], ["#d9662c", "#9c3f16"], ["#a9c24a", "#6b8a22"]], WINGS = ["#f2b134", "#e8604c", "#5b8fd0", "#f4f1e6", "#b06ac9"];
  const PASS = { village: "chasi chhatri dada", farm: "chasi jele", market: "ma baba chhatri bhai apa", fair: "ma khoka bon bondhu baba", park: "bhai apa dada meye", school: "chhatro chhatri chhatri chhatro", garden: "meye dadi", tea: "chasi ma", oldcity: "baba huzur ma", sansad: "apa baba", minar: "apa chhatro", mall: "apa bhai ma", football: "kheloar kheloar" }, HOME = set("home living bedroom kitchen nursery"), M = 1.65, CARS = { bus: [2.9, 300], car: [1.5, 150], cng: [1.75, 175], cycle: [1.1, 150] };
  function make(id, { calm = false } = {}) {
    const P = root.Places, base = P ? P.base(id) : String(id).split(/[~@]/)[0], hour = (/~([a-z]+)/.exec(id) || [])[1] || ""; const within = P && P.inside(id), zone = P ? P.zone(id) : {}, kind = base.replace(/2$/, "");
    let q = 2166136261; for (const c of String(id)) q = Math.imul(q ^ c.codePointAt(0), 16777619) >>> 0; const r = () => { q = (Math.imul(q ^ (q >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return ((q ^ (q >>> 13)) >>> 0) / 4294967296; }; r();
    const dark = DARK.has(base), list = [], many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    const shelf = []; // drawn people and vehicles, far enough back to leave the front to the story
    if (root.Props && root.Figures && P) {
      const F = root.Figures, names = PASS[kind], y = within ? 690 : Math.max(648, (zone.back || 0) + 34), z = within ? P.kin(y) * 0.9 : P.k(y);
      if (names && !calm && !zone.road) { const l = names.split(" "); many(2, (i) => shelf.push({ k: "pass", who: F.vary(l.splice(floor(r() * l.length), 1)[0], id + i), x: r() * 1500, y: y + i * 9, s: z * (1 + i * 0.02), v: (34 + r() * 16) * (i ? -1 : 1) })); }
      if (zone.road && !calm && base !== "rally") { const l = Object.keys(CARS); for (let i = 0; i < 2; i++) { const n = l.splice(floor(r() * l.length), 1)[0], [m, h] = CARS[n], yy = zone.road + 10 + i * 26; shelf.push({ k: "car", name: n, x: 300 + i * 1500 + r() * 500, y: yy, s: (m * 303 * P.k(yy)) / h, v: (150 + r() * 70) * (i && n !== "bus" ? -1 : 1) }); } }
      if (zone.water) shelf.push({ k: "boat", x: r() * 1500, y: zone.water, s: (1.3 * 303 * P.k(zone.water)) / 120, v: 24 * (r() < 0.5 ? -1 : 1) });
      if (HOME.has(kind) && !calm && r() < 0.55) shelf.push({ k: "cat", x: 200 + r() * 1800, y: 712, s: 0.62, v: -46 });
      for (const e of shelf) { const art = e.k === "pass" ? F.shade(F.draw(e.who, "")) : e.k === "cat" ? `<text y="-8" font-size="110" text-anchor="middle">🐈</text>` : root.Props.draw({ name: e.k === "boat" ? "nouka" : e.name, mood: "", label: "" }).svg; e.art = `<g>${art}</g>`; }
    }
    if (base === "snow") many(26, () => list.push({ k: "flake", x: r() * 1220, y: r() * 870, v: 50 + r() * 45, p: r() * TAU, s: 3 + r() * 5 }));
    if (base === "sea") { many(4, (i) => list.push({ k: "fish", x: r() * 1400, y: 190 + i * 120 + r() * 50, v: (40 + r() * 45) * (i % 2 ? 1 : -1), p: r() * TAU, s: 0.5 + r() * 0.4, c: ["🐟", "🐠", "🐡"][floor(r() * 3)] })); many(12, () => list.push({ k: "bub", x: r() * 1220, y: r() * 870, v: 55 + r() * 50, p: r() * TAU, s: 5 + r() * 9 })); }
    if (base === "storm" && !calm) list.push({ k: "flash" }); if (base === "space") list.push({ k: "star", x: 250 + r() * 500, y: 90 + r() * 120 });
    if (!within && SKY.has(base)) many(hour === "dusk" ? 7 : 5, (i) => list.push({ k: "bird", x: -i * 62 - (i % 2) * 24, y: 105 + r() * 30 + (i % 3) * 26, s: 0.7 + r() * 0.35, p: r() * TAU, v: 1 }));
    if (LEAF.has(base)) many(calm ? 3 : 6, () => list.push({ k: "leaf", x: r() * 1220, y: r() * 760, v: 42 + r() * 30, p: r() * TAU, c: LEAVES[floor(r() * 4)], s: 0.8 + r() * 0.6 }));
    if (WING.has(base) && hour !== "dusk") many(2, (i) => list.push({ k: "fly", x: 300 + i * 420 + r() * 160, y: 560 + r() * 110, p: r() * TAU, c: WINGS[floor(r() * 5)], s: 0.8 + r() * 0.3 }));
    if (GLOW.has(base) || (hour === "dusk" && LEAF.has(base))) many(dark ? 12 : 8, () => list.push({ k: "glow", x: 60 + r() * 1100, y: 430 + r() * 320, p: r() * TAU, s: 3 + r() * 2.5 }));
    if (dark && base !== "camp" && !calm) list.push({ k: "star", x: 250 + r() * 500, y: 60 + r() * 90 });
    if (!list.length && !shelf.length) return null; const dir = r() < 0.5 ? 1 : -1, wait = r() * 6, ink = hour === "dusk" ? "#2a1a2c" : "#33414f";
    const html = `<svg viewBox="0 0 1220 870" width="1220" height="870">` + shelf.map((e) => `<g data-far="${e.k}">${e.art}</g>`).join("") + list.map((e) => `<g data-life="${e.k}">` + (e.k === "bird" ? `<path d="" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".78"/>` : e.k === "leaf" ? `<path d="M0-13C10-8 11 5 0 14-11 5-10-8 0-13z" fill="${e.c[0]}" stroke="${e.c[1]}" stroke-width="2"/><path d="M0-10V18" stroke="${e.c[1]}" stroke-width="2"/>` : e.k === "fly" ? `<g><path d="M0 0C6-26 34-28 32-8 30 4 14 8 0 4zM0 4C12 6 24 14 17 24 8 30 1 16 0 4z" fill="${e.c}" stroke="${K}" stroke-width="2.5"/></g><g><path d="M0 0C-6-26-34-28-32-8-30 4-14 8 0 4zM0 4C-12 6-24 14-17 24-8 30-1 16 0 4z" fill="${e.c}" stroke="${K}" stroke-width="2.5"/></g><path d="M0-9V16" stroke="${K}" stroke-width="5" stroke-linecap="round"/>` : e.k === "glow" ? `<circle r="${(e.s * 3.4).toFixed(1)}" fill="#e9ff8a" opacity=".28"/><circle r="${e.s.toFixed(1)}" fill="#f6ffc2"/>` : e.k === "flake" ? `<circle r="${e.s.toFixed(1)}" fill="#fff" opacity=".9"/>` : e.k === "bub" ? `<circle r="${e.s.toFixed(1)}" fill="#dff6ff" fill-opacity=".25" stroke="#fff" stroke-width="2.5" stroke-opacity=".8"/>` : e.k === "fish" ? `<text font-size="110" text-anchor="middle">${e.c}</text>` : e.k === "flash" ? `<rect width="1220" height="870" fill="#e6efff"/>` : `<path d="M0 0L-120-44" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle r="5" fill="#fff"/>`) + "</g>").join("") + "</svg>";
    return { html, start(host) {
      const G = [...host.querySelectorAll("[data-life]")], parts = G.map((g) => [...g.children]), B = [...host.querySelectorAll("[data-far]")], men = B.map((g, i) => (shelf[i].k === "pass" ? root.Figures.rig(g, shelf[i].who, "", "pass" + i) : null)), wheel = (v, n) => ((v % n) + n) % n;
      const far = (t) => shelf.forEach((e, i) => {
        const g = B[i], span = e.k === "car" ? 3400 : e.k === "cat" ? 2600 : 1560, x = wheel(e.x + t * e.v, span) - 170, on = x < 1390; g.style.display = on ? "" : "none"; if (!on) return; const flip = e.v < 0 && e.k !== "cat" && e.k !== "pass" ? -1 : 1, y = e.y + (e.k === "car" ? abs(sin(t * 13)) * -1.6 : e.k === "boat" ? sin(t * 1.5) * 3 : e.k === "cat" ? -abs(sin(t * 7)) * 3 : 0);
        g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(e.k === "boat" ? sin(t * 1.2) * 1.8 : 0).toFixed(2)}) scale(${(e.s * flip).toFixed(4)} ${e.s.toFixed(4)})`); if (men[i]) men[i](t, { walk: 0.8, ph: x / (27 * e.s), dir: Math.sign(e.v) });
      });
      return (t) => { far(t); list.forEach((e, i) => {
        const g = G[i]; let tf = "", o = 1;
        if (e.k === "bird") { const go = ((t + wait) % 15) * 128 - 60, x = dir > 0 ? go + e.x : 1220 - go - e.x, on = x > -60 && x < 1280; g.style.display = on ? "" : "none"; if (!on) return; const u = sin(t * 8.5 + e.p) * 11; parts[i][0].setAttribute("d", `M-23 ${(-u).toFixed(1)}Q-11 ${(-6 - u * 0.5).toFixed(1)} 0 0Q11 ${(-6 - u * 0.5).toFixed(1)} 23 ${(-u).toFixed(1)}`); tf = `translate(${x.toFixed(1)} ${(e.y + sin(t * 1.1 + e.p) * 10).toFixed(1)}) scale(${e.s.toFixed(2)})`; }
        else if (e.k === "leaf") { const k = (e.y + t * e.v) % 860, x = (((e.x + t * 16 * dir + sin(t * 1.3 + e.p) * 42) % 1300) + 1300) % 1300 - 40; o = Math.min(1, k / 80, (860 - k) / 90); tf = `translate(${x.toFixed(1)} ${k.toFixed(1)}) rotate(${(sin(t * 1.3 + e.p) * 65 + t * 24).toFixed(1)}) scale(${(e.s * (0.35 + 0.65 * abs(cos(t * 1.7 + e.p)))).toFixed(3)} ${e.s.toFixed(2)})`; }
        else if (e.k === "fly") { const x = e.x + sin(t * 0.43 + e.p) * 190 + sin(t * 1.3) * 30, y = e.y + sin(t * 0.9 + e.p) * 55 + sin(t * 3.1) * 9, w = 0.25 + 0.75 * abs(sin(t * 9 + e.p)); parts[i][0].setAttribute("transform", `scale(${w.toFixed(3)} 1)`); parts[i][1].setAttribute("transform", `scale(${w.toFixed(3)} 1)`); tf = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(cos(t * 0.43 + e.p) * 22).toFixed(1)}) scale(${e.s.toFixed(2)})`; }
        else if (e.k === "flake" || e.k === "bub") { const d = e.k === "flake" ? 1 : -1, y = wheel(e.y + d * t * e.v, 910) - 20; tf = `translate(${(e.x + sin(t * 1.1 + e.p) * 26).toFixed(1)} ${y.toFixed(1)})`; }
        else if (e.k === "fish") { const x = wheel(e.x + t * e.v, 1460) - 120; tf = `translate(${x.toFixed(1)} ${(e.y + sin(t * 1.2 + e.p) * 16).toFixed(1)}) rotate(${(sin(t * 3 + e.p) * 4).toFixed(1)}) scale(${(e.v > 0 ? -e.s : e.s).toFixed(2)} ${e.s.toFixed(2)})`; }
        else if (e.k === "flash") { const k = ((t + wait) % 7.5) / 0.9; o = k < 1 ? 0.28 * sin(k * PI) : 0; }
        else if (e.k === "glow") { o = 0.15 + 0.85 * Math.max(0, sin(t * 1.5 + e.p)) ** 2; tf = `translate(${(e.x + sin(t * 0.5 + e.p) * 46).toFixed(1)} ${(e.y + sin(t * 0.73 + e.p * 2) * 30).toFixed(1)})`; }
        else { const k = ((t + wait) % 9) / 0.9; o = k < 1 ? sin(k * PI) : 0; tf = `translate(${(e.x + k * 420).toFixed(1)} ${(e.y + k * 154).toFixed(1)})`; }
        g.setAttribute("transform", tf); g.setAttribute("opacity", o.toFixed(3));
      }); };
    } };
  }
  root.Life = { make };
})(typeof window !== "undefined" ? window : globalThis);
