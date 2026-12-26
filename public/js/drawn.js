/* Scenes that arrive as SVG code. The code is treated as untrusted: only drawing elements stay, nothing can run or load from outside.
 * A scene is {bg, view, fg, cast}: the place, the part of it that is seen, what happens in front of it, and the people drawn once for the whole film.
 * The hero is never in the code, only a marked spot (<image data-hero="pose">); the character's own picture is put there on this computer.
 * tick(t) sets every movement to one exact moment, so the preview and the export show the same frame. */
(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", W = 1020, H = 867, FONT = "'Baloo Da 2','Noto Sans Bengali',sans-serif";
  const TAGS = new Set("svg g defs path rect circle ellipse line polyline polygon text tspan textPath linearGradient radialGradient stop clipPath mask pattern use symbol marker filter feGaussianBlur feOffset feMerge feMergeNode feFlood feComposite feColorMatrix feBlend feDropShadow feMorphology feComponentTransfer feFuncR feFuncG feFuncB feFuncA animate animateTransform animateMotion mpath set image style".split(" "));
  const BAD = /\\|@import|@font-face|image-set|javascript:|expression\s*\(|\b(?:src|image|cross-fade|element)\s*\(/i, OUT = /url\(\s*["']?\s*(?!["'\s#])/i, SHAPE = "path,rect,circle,ellipse,line,polyline,polygon,text,use";
  const el = (n, o = {}) => { const e = document.createElementNS(NS, n); for (const k in o) e.setAttribute(k, o[k]); return e; };

  function clean(code, box) {
    if (typeof code !== "string" || code.length > 400000) return null;
    const svg = new DOMParser().parseFromString(code, "text/html").querySelector("svg"); if (!svg) return null; // the forgiving parser: a small slip does not lose the scene
    const all = [...svg.querySelectorAll("*")]; if (all.length > 4000) return null;
    for (const e of [svg, ...all]) {
      const n = e.localName; if (e !== svg && (e.namespaceURI !== NS || !TAGS.has(n) || (n === "image" && !e.hasAttribute("data-hero") && !e.hasAttribute("data-face")))) { e.remove(); continue; }
      if (n === "style" && (BAD.test(e.textContent) || OUT.test(e.textContent))) { e.remove(); continue; }
      if (/^(animate|set)/.test(n) && /href|^on/i.test(e.getAttribute("attributeName") || "")) { e.remove(); continue; }
      for (const a of [...e.attributes]) { const v = a.value; if (/^on/i.test(a.name) || (/href$/i.test(a.name) && (n === "image" || !/^#/.test(v.trim()))) || BAD.test(v) || OUT.test(v)) e.removeAttribute(a.name); }
      if (/^(animate|set)/.test(n)) for (const k of ["begin", "end"]) if (e.hasAttribute(k) && !/^\s*-?[\d.]+(ms|s)?\s*$/.test(e.getAttribute(k))) k === "begin" ? e.setAttribute(k, "0s") : e.removeAttribute(k); // only fixed times can be rewound
    }
    if (!/^\s*-?[\d.]+[\s,]+-?[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+\s*$/.test(svg.getAttribute("viewBox") || "")) svg.setAttribute("viewBox", box); svg.removeAttribute("style"); return svg;
  }
  // the same person may stand in a scene twice: every copy gets its own names
  function rename(svg, pre) {
    const ids = new Set([...svg.querySelectorAll("[id]")].map((e) => e.id)); svg.querySelectorAll("style").forEach((e) => e.remove());
    for (const e of svg.querySelectorAll("*")) for (const a of [...e.attributes]) { let v = a.value; if (a.name === "id") v = pre + v; else if (/href$/i.test(a.name) && ids.has(v.slice(1))) v = "#" + pre + v.slice(1); else v = v.replace(/url\(\s*["']?#([^"')]+)["']?\s*\)/g, (m, i) => (ids.has(i) ? `url(#${pre}${i})` : m)); if (v !== a.value) e.setAttribute(a.name, v); } return svg;
  }
  const num = (e, k, d) => { const v = parseFloat(e.getAttribute(k)); return Number.isFinite(v) ? v : d; };
  const files = new Map(), safe = (u) => (/^\/media\/draw\/[0-9a-f]{40}\.json$/.test(u || "") ? u : "");
  const load = (u) => { if (!safe(u)) return Promise.resolve(null); if (!files.has(u)) files.set(u, fetch(u).then((r) => (r.ok ? r.json() : null)).then((d) => (d && clean(d.fg, `0 0 ${W} ${H}`) ? d : null)).catch(() => { files.delete(u); return null; })); return files.get(u); };

  // hero(pose) -> {src, talk}; without it a grey figure stands there
  async function make(host, doc, hero) {
    const sr = host.attachShadow({ mode: "open" }), wait = []; sr.innerHTML = `<style>:host{position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden!important}svg{position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden}text{font-family:${FONT}}[data-mouth]{transform-box:fill-box;transform-origin:center}</style>`;
    const bg = doc.bg ? clean(doc.bg, "0 0 1600 867") : null, fg = clean(doc.fg, `0 0 ${W} ${H}`), mouths = [], men = [];
    if (bg) { const v = (doc.view || []).map(Number), w = Math.max(260, Math.min(1600, v[2] || 1020)), h = (w * H) / W, x = Math.max(0, Math.min(1600 - w, v[0] || 0)), y = Math.max(0, Math.min(867 - Math.min(867, h), v[1] || 0)); bg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`); bg.setAttribute("preserveAspectRatio", "xMidYMid slice"); const b = document.createElement("div"); b.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px`; const s2 = b.attachShadow({ mode: "open" }); s2.innerHTML = `<style>svg{position:absolute;left:0;top:0;width:${W}px;height:${H}px}text{font-family:${FONT}}</style>`; s2.appendChild(bg); sr.appendChild(b); sr._bg = s2; }
    fg.setAttribute("preserveAspectRatio", "xMidYMid slice"); let n = 0;
    for (const g of fg.querySelectorAll("[data-cast]")) { const c = (doc.cast || {})[g.getAttribute("data-cast")], who = c ? clean(c, "0 0 300 600") : null; if (!who) continue; rename(who, `c${n++}-`); const h = Math.max(40, Math.min(1400, num(g, "data-h", 480))), k = h / 600, w = el("g", { transform: `translate(${num(g, "data-x", 700)} ${num(g, "data-y", 820)}) scale(${(g.getAttribute("data-flip") ? -k : k).toFixed(4)} ${k.toFixed(4)}) translate(-150 -590)` }); w.append(...who.childNodes); g.prepend(w); if (g.getAttribute("data-talk")) mouths.push(...w.querySelectorAll("[data-mouth]")); }
    for (const spot of [...fg.querySelectorAll("image[data-hero],image[data-face]")]) {
      const x = num(spot, "x", 100), y = num(spot, "y", 260), w = num(spot, "width", 320), h = num(spot, "height", 560), face = spot.hasAttribute("data-face"), p = hero ? hero(spot.getAttribute(face ? "data-face" : "data-hero") || "neutral", face) : null, g = el("g", { "data-man": 1 }); spot.before(g);
      if (p) for (const src of [p.src, p.talk].filter(Boolean)) { const i = el("image", { x, y, width: w, height: h, preserveAspectRatio: "xMidYMax meet", href: src }); if (src !== p.src) i.style.visibility = "hidden"; g.appendChild(i); if (i.decode) wait.push(i.decode().catch(() => {})); }
      else if (face) g.innerHTML = `<g fill="#8d95a3" stroke="#4b5362" stroke-width="4" transform="translate(${x + w / 2} ${y + h}) scale(${h / 200})"><path d="M0 0C-50-4-66-60-70-110C-70-172-40-196 0-196S70-172 70-110C66-60 50-4 0 0Z"/><path d="M-30-90h16M14-90h16M-18-40q18 12 36 0" fill="none"/></g>`;
      else g.innerHTML = `<g fill="#8d95a3" stroke="#4b5362" stroke-width="6" transform="translate(${x + w / 2} ${y + h}) scale(${h / 600})"><path d="M-70 0L-58-230Q-110-250-96-400Q-88-455 0-455T96-400Q110-250 58-230L70 0H18L0-190L-18 0Z"/><circle cy="-525" r="68"/></g>`;
      for (const c of [...spot.childNodes]) g.appendChild(c); if (spot.getAttribute("transform")) g.setAttribute("transform", spot.getAttribute("transform")); spot.remove(); const inner = el("g"); inner.append(...[...g.childNodes].filter((c) => !/^(animate|set)/.test(c.localName))); g.appendChild(inner); men.push({ face, g: inner, cx: x + w / 2, by: y + h, im: inner.querySelectorAll("image") });
    }
    sr.appendChild(fg); await Promise.all(wait); const svgs = [bg, fg].filter(Boolean); let css = null;
    const collect = () => { css = [sr, sr._bg].filter(Boolean).flatMap((r) => r.getAnimations()); css.forEach((a) => a.pause()); svgs.forEach((s) => s.pauseAnimations()); };
    function tick(t, say = 0) {
      if (!host.isConnected) return; if (!css) collect(); const T = Math.max(0, t); for (const s of svgs) s.setCurrentTime(T); for (const a of css) a.currentTime = T * 1000;
      const open = Math.sin(T * 17) + Math.sin(T * 11.3) * 0.8 > 0.1; for (const m of mouths) m.style.transform = say > 0 ? `scaleY(${(0.45 + Math.abs(Math.sin(T * 13)) * 1.1).toFixed(3)})` : "";
      for (const m of men) { if (m.face) { m.g.setAttribute("transform", `rotate(${((Math.sin(T * 1.6) + (Math.sin(T * 4.7) * 1.7 + Math.sin(T * 7.3 + 1)) * say) * 0.8).toFixed(3)} ${m.cx} ${m.by})`); if (m.im.length > 1) { const k = say > 0 && open; m.im[0].style.visibility = k ? "hidden" : ""; m.im[1].style.visibility = k ? "" : "hidden"; } continue; } const r = Math.sin(T * 1.6) * 0.5 + (Math.sin(T * 4.7) * 0.6 + Math.sin(T * 7.3 + 1) * 0.4) * say, s = 1 + Math.sin(T * 2.1) * 0.004; m.g.setAttribute("transform", `rotate(${r.toFixed(3)} ${m.cx} ${m.by}) translate(0 ${(m.by * (1 - s)).toFixed(3)}) scale(1 ${s.toFixed(5)})`); if (m.im.length > 1) { const k = say > 0 && open; m.im[0].style.visibility = k ? "hidden" : ""; m.im[1].style.visibility = k ? "" : "hidden"; } }
    }
    return { tick, sr, fg, bg };
  }
  // ---------- the hero's head, cut on this computer from the saved pictures ----------
  const FACES = { neutral: ["neutral", "explain"], happy: ["happy", "wave", "thumbsup"], sad: ["sad"], shock: ["shock"], side: ["walk", "walk2"], sidehappy: ["run"] };
  const facesOf = (poses) => Object.keys(FACES).filter((k) => FACES[k].some((p) => poses[p]) || (k === "neutral" && Object.keys(poses).length)), heads = new Map();
  function scan(im) { // the picture at a fixed size, with the widths of what stands in the middle column of each row
    const h = 900, w = Math.max(1, Math.round((h * im.naturalWidth) / im.naturalHeight)), c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), a = d.data;
    for (let n = 0; n < 9; n++) { const off = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (a[i + 3] < 30 || Math.min(a[i], a[i + 1], a[i + 2]) < 150) continue; if (!x || !y || x === w - 1 || y === h - 1 || a[i - 1] < 30 || a[i + 7] < 30 || a[i - w * 4 + 3] < 30 || a[i + w * 4 + 3] < 30) off.push(i + 3); } if (!off.length) break; for (const i of off) a[i] = 0; } // the white sticker edge
    g.putImageData(d, 0, 0); let top = 0; const full = (y) => { let l = -1, r = -1; for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 120) { if (l < 0) l = x; r = x; } return [l, r]; }; while (top < h && full(top)[0] < 0) top++; return { c, a, w, h, top };
  }
  // the head's own rows: from the hair down, always the piece that lies under the piece above it
  function rows(s) {
    const l = []; let mid = -1; for (let y = s.top; y < s.h * 0.62; y++) { const runs = []; let from = -1; for (let x = 0; x <= s.w; x++) { const on = x < s.w && s.a[(y * s.w + x) * 4 + 3] > 120; if (on && from < 0) from = x; if (!on && from >= 0) { runs.push([from, x - 1]); from = -1; } } if (!runs.length) { l.push(l[l.length - 1] || [0, 0]); continue; } const r = mid < 0 ? runs.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] : runs.sort((p, q) => Math.max(0, p[0] - mid, mid - p[1]) - Math.max(0, q[0] - mid, mid - q[1]))[0]; mid = mid < 0 ? (r[0] + r[1]) / 2 : mid * 0.97 + ((r[0] + r[1]) / 2) * 0.03; l.push(r); } return l;
  }
  function neck(s) { const l = rows(s), W1 = l.map((r) => r[1] - r[0]), n = s.h - s.top; let peak = 0, wide = 0; for (let i = 0; i < n * 0.3 && i < W1.length; i++) if (W1[i] > wide) { wide = W1[i]; peak = i; } let at = -1, low = 1e9; for (let i = peak + Math.round(n * 0.05); i < Math.min(W1.length, n * 0.42); i++) { if (W1[i] < low) { low = W1[i]; at = i; } else if (at > 0 && W1[i] > low * 1.5 && i - at > 6) break; } return { l, wide, at: low < wide * 0.86 ? at : -1 }; }
  // below the narrowest row only the skin of the jaw goes on, until the collar begins
  function jaw(s, n, high, most) {
    const skin = (x, y) => { const i = (y * s.w + x) * 4, a = s.a; return a[i + 3] > 120 && a[i] > 78 && a[i] - a[i + 2] > 22 && a[i] >= a[i + 1]; }, l = n.l.slice(0, high); let y = s.top + high - 1, L = 1e9, Q = -1; const [p, q] = l[l.length - 1];
    for (let k = 0; k < 6; k++) for (let x = p; x <= q; x++) if (skin(x, y - k)) { L = Math.min(L, x); Q = Math.max(Q, x); } if (Q < 0) return l;
    for (y++; l.length < most && y < s.h; y++) { let a = 1e9, b = -1, c = 0; for (let x = Math.max(0, L - 2); x <= Math.min(s.w - 1, Q + 2); x++) if (skin(x, y)) { a = Math.min(a, x); b = Math.max(b, x); c++; } if (c < 14 || c < (b - a) * 0.3) break; L = a; Q = b; l.push([Math.max(0, L - 4), Math.min(s.w - 1, Q + 4)]); } return l;
  }
  function cut(s, n, neckAt, hands) { // the head alone, its chin in the middle of the lower edge of a square
    n = { ...n, l: hands ? n.l.slice(0, neckAt) : jaw(s, n, neckAt, Math.round(neckAt * 1.35)) }; const high = n.l.length, l = n.l, x0 = Math.min(...l.map((r) => r[0])), x1 = Math.max(...l.map((r) => r[1])), end = n.l[Math.max(0, neckAt - 8)], cx = (end[0] + end[1]) / 2, c = document.createElement("canvas"), Z = 460, k = Math.min(Z / high, (Z / 2 - 4) / Math.max(cx - x0, x1 - cx)); c.width = c.height = Z; const g = c.getContext("2d");
    g.save(); g.translate(Z / 2, Z); g.scale(k, k); g.translate(-cx, -(s.top + high)); g.drawImage(s.c, 0, 0); g.restore();
    const d = g.getImageData(0, 0, Z, Z), a = d.data; for (let i = 0; i < high; i++) { const y = Math.round(Z - (high - i) * k), L = Math.floor(Z / 2 + (n.l[i][0] - cx) * k) - 1, Q = Math.ceil(Z / 2 + (n.l[i][1] - cx) * k) + 1; for (let yy = Math.max(0, y); yy < Math.min(Z, y + Math.ceil(k)); yy++) for (let x = 0; x < Z; x++) if (x < L || x > Q) a[(yy * Z + x) * 4 + 3] = 0; }
    g.putImageData(d, 0, 0); g.globalCompositeOperation = "destination-in"; g.beginPath(); g.roundRect(0, -Z, Z, Z * 2, Z * 0.2); g.fill(); return c.toDataURL("image/png");
  }
  const pic = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
  async function headOf(poses, face) {
    const first = FACES.neutral.map((p) => poses[p]).find(Boolean) || Object.values(poses)[0], u = (FACES[face] || FACES.neutral).map((p) => poses[p]).find(Boolean) || first, talk = face === "neutral" && poses.talk && poses.explain && poses.talk !== poses.explain ? poses.talk : "", key = u + "|" + talk; if (!u) return null;
    if (!heads.has(key)) heads.set(key, (async () => { const one = async (url, x) => { const im = await pic(url); if (!im) return ""; const s = scan(im), n = neck(s); let high = x === "shock" ? -1 : n.at; if (high < 0) { const b = await pic(first), t = b && scan(b), m = t && neck(t); high = m && m.at > 0 ? Math.round((m.at * n.wide) / m.wide) : Math.round((s.h - s.top) * 0.27); if (x === "shock" && m && m.at > 0) high = Math.round(m.at * Math.min(1.25, (n.l.slice(0, Math.round(m.at * 0.5)).reduce((p, r) => Math.max(p, r[1] - r[0]), 0)) / m.l.slice(0, Math.round(m.at * 0.5)).reduce((p, r) => Math.max(p, r[1] - r[0]), 1))); } return cut(s, n, Math.max(40, high), x === "shock"); }; const src = await one(u, face); return src ? { src, talk: talk ? await one(talk, "neutral") : "" } : null; })());
    return heads.get(key);
  }
  // the colours of the saved clothes in words, so that the drawn body fits; the picture itself stays here
  async function lookOf(poses) {
    const im = await pic(poses.neutral || Object.values(poses)[0] || ""); if (!im) return ""; const s = scan(im), n = neck(s), chin = s.top + (n.at > 0 ? n.at : Math.round((s.h - s.top) * 0.27)), L = s.h - chin, mid = (n.l[Math.max(0, chin - s.top - 6)] || [0, s.w]).reduce((a, b) => a + b) / 2;
    const mean = (y0, y1, dx) => { const b = []; for (let y = Math.round(y0); y < y1; y += 2) for (let x = Math.round(mid - dx); x < mid + dx; x += 2) { const i = (y * s.w + x) * 4; if (x >= 0 && x < s.w && s.a[i + 3] > 200) b.push([s.a[i], s.a[i + 1], s.a[i + 2]]); } if (!b.length) return ""; b.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]); return "#" + b[Math.floor(b.length * 0.6)].map((v) => v.toString(16).padStart(2, "0")).join(""); };
    const h = chin - s.top, o = { skin: mean(chin - h * 0.34, chin - h * 0.12, h * 0.16), "upper clothing": mean(chin + L * 0.14, chin + L * 0.4, h * 0.3), "lower clothing": mean(chin + L * 0.56, chin + L * 0.8, h * 0.45), shoes: mean(s.h - L * 0.05, s.h - 6, h * 0.6) }; return Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(", ");
  }
  // a still of the place, for the soft colours around the picture
  const still = (doc) => { const s = clean(doc.bg || doc.fg, doc.bg ? "0 0 1600 867" : `0 0 ${W} ${H}`); s.setAttribute("xmlns", NS); s.setAttribute("width", 1020); s.setAttribute("height", 867); s.setAttribute("preserveAspectRatio", "xMidYMid slice"); return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(s)); };

  // what is measurably wrong with a scene at this moment; k: how much the page is scaled
  function faults(m, want, k = 1) {
    const l = [], box = m.sr.host.getBoundingClientRect(), at = (e) => { const r = e.getBoundingClientRect(); return { x: (r.left - box.left) / k, y: (r.top - box.top) / k, r: (r.right - box.left) / k, b: (r.bottom - box.top) / k, w: r.width / k, h: r.height / k }; };
    const n = m.fg.querySelectorAll(SHAPE).length + (m.bg ? m.bg.querySelectorAll(SHAPE).length : 0); if (n < 14) l.push(`almost empty: only ${n} shapes`);
    const men = [...m.fg.querySelectorAll("[data-man]")]; if (want.hero && !men.length) l.push("the hero is missing: add the hero's image spot");
    for (const g of men) { const r = at(g), cx = (r.x + r.r) / 2; if (r.w && (cx < 60 || cx > W - 60 || r.y > H - 120 || r.b < 120)) l.push("the hero is outside the frame"); }
    const T = [...m.fg.querySelectorAll("text")].filter((e) => e.textContent.trim()).map((e) => ({ s: e.textContent.trim().slice(0, 40), ...at(e) })).filter((r) => r.w); for (const r of T) { if (r.x < 14 || r.r > W - 14 || r.y < 6 || r.b > H - 6) l.push(`the text "${r.s}" is cut off at the edge`); if (r.h < 24) l.push(`the text "${r.s}" is too small to read`); }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j], ox = Math.min(a.r, b.r) - Math.max(a.x, b.x), oy = Math.min(a.b, b.b) - Math.max(a.y, b.y); if (ox > 12 && oy > 0.45 * Math.min(a.h, b.h) && a.s !== b.s) l.push(`the texts "${a.s}" and "${b.s}" overlap`); }
    return l.slice(0, 6);
  }
  // all scenes on one sheet, numbered, with a grey figure as the hero: [{doc, hero, secs}] -> faults of each
  async function sheet(list) {
    document.body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,510px);gap:8px;background:#fff;width:1546px;padding:0">${list.map((x, i) => `<div style="position:relative;width:510px;height:434px;overflow:hidden;background:#fff"><div data-n="${i}" style="position:absolute;width:${W}px;height:${H}px;transform:scale(.5);transform-origin:0 0"></div><b style="position:absolute;right:6px;bottom:6px;font:700 30px sans-serif;background:#ff0;color:#000;padding:2px 12px">${i + 1}</b></div>`).join("")}</div>`;
    await Promise.all(["700 40px 'Baloo Da 2'", "700 40px 'Noto Sans Bengali'"].map((f) => document.fonts.load(f, "কখ").catch(() => {}))); const r = [];
    for (const [i, x] of list.entries()) { try { if (!x.doc || !clean(x.doc.fg, "")) { r.push(["it was not drawn, or the code is broken"]); continue; } const host = document.querySelector(`[data-n="${i}"]`).appendChild(document.createElement("div")), m = await make(host, x.doc, null); m.tick((x.secs || 4) * 0.6); r.push(faults(m, x, 0.5)); } catch (e) { r.push(["the code is broken: " + e.message]); } }
    return r;
  }
  root.Drawn = { facesOf, headOf, lookOf, clean, make, load, safe, still, faults, sheet };
})(typeof window !== "undefined" ? window : globalThis);
