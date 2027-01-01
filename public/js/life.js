/* What lives in the air of an open place: birds that cross the sky, falling leaves, butterflies, fireflies, a shooting star.
 * Life.make(sceneId, {calm}) -> { html, start(el) -> tick(t) } or null. A pure function of time, behind the people and the things. */
(function (root) {
  "use strict";
  const { sin, cos, abs, PI, floor } = Math, TAU = 2 * PI, K = "#1c1413";
  const set = (l) => new Set(l.split(" "));
  const SKY = set("village farm site city stop station market field hills river beach sansad ruins desert greece minar rally fort oldcity forest mangrove sea tea garden pond harbor ship airport fair teastall school roof park football bridge"), LEAF = set("village farm field garden forest park school pond teastall mangrove tea fort ruins minar"), WING = set("village farm field garden park tea pond school"), GLOW = set("night roofnight camp"), DARK = set("night roofnight camp");
  const LEAVES = [["#e8a13a", "#b5651d"], ["#7fb03a", "#4f7a22"], ["#d9662c", "#9c3f16"], ["#a9c24a", "#6b8a22"]], WINGS = ["#f2b134", "#e8604c", "#5b8fd0", "#f4f1e6", "#b06ac9"];
  function make(id, { calm = false } = {}) {
    const P = root.Places, base = P ? P.base(id) : String(id).split(/[~@]/)[0], hour = (/~([a-z]+)/.exec(id) || [])[1] || ""; if (P && P.inside(id)) return null;
    let q = 2166136261; for (const c of String(id)) q = Math.imul(q ^ c.codePointAt(0), 16777619) >>> 0; const r = () => { q = (Math.imul(q ^ (q >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return ((q ^ (q >>> 13)) >>> 0) / 4294967296; }; r();
    const dark = DARK.has(base), list = [], many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    if (SKY.has(base)) many(hour === "dusk" ? 7 : 5, (i) => list.push({ k: "bird", x: -i * 62 - (i % 2) * 24, y: 105 + r() * 30 + (i % 3) * 26, s: 0.7 + r() * 0.35, p: r() * TAU, v: 1 }));
    if (LEAF.has(base)) many(calm ? 3 : 6, () => list.push({ k: "leaf", x: r() * 1220, y: r() * 760, v: 42 + r() * 30, p: r() * TAU, c: LEAVES[floor(r() * 4)], s: 0.8 + r() * 0.6 }));
    if (WING.has(base) && hour !== "dusk") many(2, (i) => list.push({ k: "fly", x: 300 + i * 420 + r() * 160, y: 560 + r() * 110, p: r() * TAU, c: WINGS[floor(r() * 5)], s: 0.8 + r() * 0.3 }));
    if (GLOW.has(base) || (hour === "dusk" && LEAF.has(base))) many(dark ? 12 : 8, () => list.push({ k: "glow", x: 60 + r() * 1100, y: 430 + r() * 320, p: r() * TAU, s: 3 + r() * 2.5 }));
    if (dark && base !== "camp" && !calm) list.push({ k: "star", x: 250 + r() * 500, y: 60 + r() * 90 });
    if (!list.length) return null; const dir = r() < 0.5 ? 1 : -1, wait = r() * 6, ink = hour === "dusk" ? "#2a1a2c" : "#33414f";
    const html = `<svg viewBox="0 0 1220 870" width="1220" height="870">` + list.map((e) => `<g data-life="${e.k}">` + (e.k === "bird" ? `<path d="" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".78"/>` : e.k === "leaf" ? `<path d="M0-13C10-8 11 5 0 14-11 5-10-8 0-13z" fill="${e.c[0]}" stroke="${e.c[1]}" stroke-width="2"/><path d="M0-10V18" stroke="${e.c[1]}" stroke-width="2"/>` : e.k === "fly" ? `<g><path d="M0 0C6-26 34-28 32-8 30 4 14 8 0 4zM0 4C12 6 24 14 17 24 8 30 1 16 0 4z" fill="${e.c}" stroke="${K}" stroke-width="2.5"/></g><g><path d="M0 0C-6-26-34-28-32-8-30 4-14 8 0 4zM0 4C-12 6-24 14-17 24-8 30-1 16 0 4z" fill="${e.c}" stroke="${K}" stroke-width="2.5"/></g><path d="M0-9V16" stroke="${K}" stroke-width="5" stroke-linecap="round"/>` : e.k === "glow" ? `<circle r="${(e.s * 3.4).toFixed(1)}" fill="#e9ff8a" opacity=".28"/><circle r="${e.s.toFixed(1)}" fill="#f6ffc2"/>` : `<path d="M0 0L-120-44" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle r="5" fill="#fff"/>`) + "</g>").join("") + "</svg>";
    return { html, start(host) {
      const G = [...host.querySelectorAll("[data-life]")], parts = G.map((g) => [...g.children]);
      return (t) => list.forEach((e, i) => {
        const g = G[i]; let tf = "", o = 1;
        if (e.k === "bird") { const go = ((t + wait) % 15) * 128 - 60, x = dir > 0 ? go + e.x : 1220 - go - e.x, on = x > -60 && x < 1280; g.style.display = on ? "" : "none"; if (!on) return; const u = sin(t * 8.5 + e.p) * 11; parts[i][0].setAttribute("d", `M-23 ${(-u).toFixed(1)}Q-11 ${(-6 - u * 0.5).toFixed(1)} 0 0Q11 ${(-6 - u * 0.5).toFixed(1)} 23 ${(-u).toFixed(1)}`); tf = `translate(${x.toFixed(1)} ${(e.y + sin(t * 1.1 + e.p) * 10).toFixed(1)}) scale(${e.s.toFixed(2)})`; }
        else if (e.k === "leaf") { const k = (e.y + t * e.v) % 860, x = (((e.x + t * 16 * dir + sin(t * 1.3 + e.p) * 42) % 1300) + 1300) % 1300 - 40; o = Math.min(1, k / 80, (860 - k) / 90); tf = `translate(${x.toFixed(1)} ${k.toFixed(1)}) rotate(${(sin(t * 1.3 + e.p) * 65 + t * 24).toFixed(1)}) scale(${(e.s * (0.35 + 0.65 * abs(cos(t * 1.7 + e.p)))).toFixed(3)} ${e.s.toFixed(2)})`; }
        else if (e.k === "fly") { const x = e.x + sin(t * 0.43 + e.p) * 190 + sin(t * 1.3) * 30, y = e.y + sin(t * 0.9 + e.p) * 55 + sin(t * 3.1) * 9, w = 0.25 + 0.75 * abs(sin(t * 9 + e.p)); parts[i][0].setAttribute("transform", `scale(${w.toFixed(3)} 1)`); parts[i][1].setAttribute("transform", `scale(${w.toFixed(3)} 1)`); tf = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(cos(t * 0.43 + e.p) * 22).toFixed(1)}) scale(${e.s.toFixed(2)})`; }
        else if (e.k === "glow") { o = 0.15 + 0.85 * Math.max(0, sin(t * 1.5 + e.p)) ** 2; tf = `translate(${(e.x + sin(t * 0.5 + e.p) * 46).toFixed(1)} ${(e.y + sin(t * 0.73 + e.p * 2) * 30).toFixed(1)})`; }
        else { const k = ((t + wait) % 9) / 0.9; o = k < 1 ? sin(k * PI) : 0; tf = `translate(${(e.x + k * 420).toFixed(1)} ${(e.y + k * 154).toFixed(1)})`; }
        g.setAttribute("transform", tf); g.setAttribute("opacity", o.toFixed(3));
      });
    } };
  }
  root.Life = { make };
})(typeof window !== "undefined" ? window : globalThis);
