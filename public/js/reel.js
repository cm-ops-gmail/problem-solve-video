/* The video itself: a storyboard laid out as HTML and posed for any time t.
 *   const reel = await Reel.create(stageEl, project, workspace, durations)
 *   reel.seek(t); reel.total; reel.items (timing per beat); reel.sounds (for the mixer)
 * The preview and the renderer both use exactly this, so the file looks like the preview. */
(function (root) {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const io = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const back = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const safeUrl = (u) => (/^(data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+|\/(media|assets)\/[\w./-]+)$/.test(u || "") ? u : "");

  // ---------- rich text: Bangla / English with $LaTeX$ ----------
  function math(src) {
    try { return root.katex.renderToString(src, { throwOnError: true, strict: "ignore", trust: (c) => c.command === "\\htmlClass" }); }
    catch (e) { // half a formula: close what is open and drop what KaTeX does not know before giving up
      let s = src.replace(/\\+$/, "").replace(/\\(?:label|tag|ref|nonumber|notag)\b(?:\{[^}]*\})?/g, ""), d = 0, o = ""; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "\\") { o += c + (s[++i] || ""); continue; } if (c === "{") d++; if (c === "}" && --d < 0) { d = 0; continue; } o += c; } s = o + "}".repeat(d);
      const l = (s.match(/\\left(?![a-z])/g) || []).length - (s.match(/\\right(?![a-z])/g) || []).length; if (l) s = s.replace(/\\(?:left|right)(?![a-z])\.?/g, "");
      try { return root.katex.renderToString(s, { throwOnError: true, strict: "ignore" }); } catch { return `<span style="color:#cf2731">${esc(src.replace(/\\[a-zA-Z]+|[{}\\]/g, " "))}</span>`; }
    }
  }
  const pieces = (s) => String(s || "").split(/(\$[^$]+\$)/).filter(Boolean).map((p) => (p.length > 2 && p[0] === "$" && p.endsWith("$") ? { m: p.slice(1, -1) } : { t: p }));
  function rich(s, marks, big) {
    let html = pieces(s).map((p, i) => {
      let txt = p.m !== undefined ? p.m : p.t;
      const hits = (marks || []).filter((k) => k.piece === i);
      if (p.m !== undefined) {
        for (const k of hits) {
          const w = txt.slice(0, k.at) + `\\htmlClass{mk mk-${k.id}}{${k.str}}` + txt.slice(k.at + k.str.length);
          try { root.katex.renderToString(w, { throwOnError: true, strict: "ignore", trust: true }); txt = w; break; } catch (e) { /* a mark that cuts a command in two: skip it */ }
        }
        return math(big ? txt.replace(/\\frac(?![a-zA-Z])/g, "\\dfrac") : txt);
      }
      const k = hits[0];
      return (k ? `${esc(txt.slice(0, k.at))}<span class="mk mk-${k.id}">${esc(k.str)}</span>${esc(txt.slice(k.at + k.str.length))}` : esc(txt)).replace(/\*\*(.+?)\*\*/g, '<b class="hl">$1</b>').replace(/\n/g, "<br>");
    }).join("");
    return html;
  }

  const words = (s) => { let hl = false; return pieces(s).map((p) => (p.m !== undefined ? `<span class="w">${math(p.m)}</span>` : p.t.split(/(\s+)/).map((w) => { if (!/\S/.test(w)) return w.includes("\n") ? "<br>" : w ? " " : ""; const h = w.split("**").map((x, i) => { if (i) hl = !hl; return x ? (hl ? `<b>${esc(x)}</b>` : esc(x)) : ""; }).join(""); return h ? `<span class="w">${h}</span>` : ""; }).join(""))).join(""); };

  // ---------- timing ----------
  const isWrite = (b) => b.kind === "write" || b.kind === "title" || (b.kind === "answer");
  const plainLen = (s) => String(s || "").replace(/\*\*/g, "").replace(/\\[a-zA-Z]+/g, "x").replace(/[{}$\\^_]/g, "").length;
  const estimate = (say) => (say ? 0.5 + plainLen(say) / 13 : 0);
  // a notebook page has no scene to play a story in, so those beats wait until the layout is switched back
  // except the lesson itself (told): on the page those are written lines again
  const beatsOf = (p) => (p.layout === "story" ? p.beats : p.beats.flatMap((b) => { if (b.kind !== "story") return [b]; if (!b.told) return []; const line = { ...b, kind: b.part ? "title" : b.ans ? "answer" : "write", text: b.caption || "", tag: b.note, tone: b.part ? "red" : b.tone }; return b.head && b.chip && !b.part && !b.ans ? [{ id: b.id + "~h", kind: "title", text: b.chip, say: "", tone: "purple" }, line] : [line]; }));
  // how far into the line the voice is: from the voice's own word times when there are any, so a pause is a pause
  function spoken(it, t) {
    const q = it.voiceDur ? (t - it.voiceAt) / it.voiceDur : -1, m = it.marks; if (!m.length || q < 0 || q >= 1) return q;
    let i = -1; while (i + 1 < m.length && m[i + 1][1] <= q) i++; if (i < 0) return 0; const a = m[i], c = i + 1 < m.length ? m[i + 1][0] : 1; return a[0] + (c - a[0]) * 0.999 * clamp((q - a[1]) / Math.max(0.001, a[2] - a[1]));
  }
  // 1 while a word is being said, 0 in the pauses
  // the moment at which each word of a beat is said, in seconds from the start of the video
  function saidAt(it) {
    const flat = String(it.beat.say || "").split(/\s+/).filter(Boolean), sum = flat.reduce((k, w) => k + Math.max(2, w.length + 1), 0), m = it.marks; let at = 0;
    return !it.voiceDur ? [] : flat.map((w) => { const f = at / sum; at += Math.max(2, w.length + 1); let q = f; if (m.length) { let i = m.length - 1; while (i > 0 && m[i][0] > f) i--; const a = m[i], z = i + 1 < m.length ? m[i + 1][0] : 1; q = a[1] + clamp((f - a[0]) / Math.max(0.001, z - a[0])) * (a[2] - a[1]); } return { w, at: it.voiceAt + q * it.voiceDur }; });
  }
  const GRAVE = /বাল্যবিবাহ|গণহত্যা|শহিদ|শহীদ|মৃত্যু|নির্যাতন|সহিংসতা|দুর্ভিক্ষ|এইডস|ধর্ষণ|যৌতুক|আত্মহত্যা|মাদক|হত্যা|পাচার|ক্যান্সার|দাসপ্রথা|দাসত্ব|ভাষা আন্দোলন|মুক্তিযুদ্ধ|বুদ্ধিজীবী/u;
  function voiced(it, t) {
    const ends = clamp((t - it.voiceAt) / 0.2) * clamp((it.voiceAt + it.voiceDur - t) / 0.2); if (!it.marks.length || ends <= 0) return ends;
    const q = (t - it.voiceAt) / it.voiceDur, g = 0.11 / it.voiceDur; let k = 0; for (const [, a, z] of it.marks) k = Math.max(k, clamp(1 - Math.max(a - q, q - z) / g)); return k * ends;
  }
  function timeline(project, durs) {
    let t = 0;
    const items = beatsOf(project).map((b, i) => {
      const v = b.say ? (durs && durs[b.id]) || estimate(b.say) : 0;
      const lead = b.kind === "story" ? 0.35 : 0.2;
      let write = 0;
      if (isWrite(b)) write = clamp(plainLen(b.text) * 0.055, 0.7, v ? Math.max(1.2, v * 0.85) : 4.5);
      const need = { end: 4.6, question: 3.2, story: 2.4, title: 1, answer: 2.4 }[b.kind] || 1.2;
      const dur = Math.max(b.hold > 0 ? +b.hold : 0, need, lead + v + 0.4, lead + write + 0.55, (b.draw && b.draw.length ? 0.6 + b.draw.length * 0.38 : 0));
      const it = { i, beat: b, start: t, end: t + dur, voiceAt: t + lead, voiceDur: v, writeAt: t + lead * 0.6, writeDur: write, marks: (v && durs && durs["w:" + b.id]) || [] };
      t += dur;
      return it;
    });
    return { items, total: t };
  }

  // ---------- small safe formula reader for graphs: "x^2 - 3*x + sin(x)" ----------
  function formula(src) {
    const s = String(src).toLowerCase().replace(/\s+/g, ""); let i = 0;
    const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp };
    const eat = (c) => (s[i] === c ? (i++, true) : false);
    function atom() {
      if (eat("(")) { const e = sum(); if (!eat(")")) throw new Error("bracket"); return e; }
      let m = /^\d*\.?\d+/.exec(s.slice(i)); if (m) { i += m[0].length; const v = +m[0]; return () => v; }
      m = /^[a-z]+/.exec(s.slice(i)); if (!m) throw new Error("formula");
      for (const f of Object.keys(F)) if (m[0].startsWith(f)) { i += f.length; if (s[i] !== "(") throw new Error("formula"); const a = atom(); return (x) => F[f](a(x)); }
      if (m[0].startsWith("pi")) { i += 2; return () => Math.PI; }
      if (m[0][0] === "x") { i++; return (x) => x; }
      if (m[0][0] === "e") { i++; return () => Math.E; }
      throw new Error("formula");
    }
    const pow = () => { const a = atom(); if (eat("^")) { const b = una(); return (x) => Math.pow(a(x), b(x)); } return a; };
    const una = () => { if (eat("-")) { const a = una(); return (x) => -a(x); } eat("+"); return pow(); };
    const mul = () => { let a = una(); for (;;) { const p = a; if (eat("*")) { const b = una(); a = (x) => p(x) * b(x); } else if (eat("/")) { const b = una(); a = (x) => p(x) / b(x); } else if (i < s.length && /[a-z(\d]/.test(s[i])) { const b = pow(); a = (x) => p(x) * b(x); } else return a; } };
    const sum = () => { let a = mul(); for (;;) { const p = a; if (eat("+")) { const b = mul(); a = (x) => p(x) + b(x); } else if (eat("-")) { const b = mul(); a = (x) => p(x) - b(x); } else return a; } };
    const f = sum(); if (i < s.length) throw new Error("formula"); return f;
  }

  // ---------- diagrams: a list of primitives on a 100 × 85 board ----------
  const DARK = { white: "#ffffff", yellow: "#ffd84a", red: "#ff6b6b", blue: "#5cc8ff", green: "#5ee08f", orange: "#ffa630", purple: "#cfa2ff" };
  const PAPER = { white: "#17244d", yellow: "#c98a00", red: "#cf2731", blue: "#1553b0", green: "#187a35", orange: "#d9560b", purple: "#6d28b8" };
  function diagram(host, list, u, theme) {
    const NS = "http://www.w3.org/2000/svg", C = theme === "paper" ? PAPER : DARK, sw = theme === "paper" ? 5 : 7;
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "r-dia"); svg.setAttribute("width", 100 * u); svg.setAttribute("height", 85 * u);
    host.appendChild(svg);
    const N = (v, d = 0) => (Number.isFinite(+v) ? +v : d), jobs = [];
    const el = (n, a, p = svg) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
    const pose = (at, dur, f) => jobs.push((t) => f(clamp((t - at) / dur)));
    const stroke = (d, col, at, o = {}) => {
      const p = el("path", { d, fill: o.fill || "none", stroke: col, "stroke-width": o.w || sw, "stroke-linecap": "round", "stroke-linejoin": "round" });
      const L = Math.max(1, p.getTotalLength());
      if (o.dash) { p.setAttribute("stroke-dasharray", `${sw * 2.4} ${sw * 2.2}`); pose(at, 0.5, (k) => p.setAttribute("opacity", k)); }
      else { p.setAttribute("stroke-dasharray", L); pose(at, o.dur || 0.6, (k) => { p.setAttribute("stroke-dashoffset", (L * (1 - io(k))).toFixed(2)); p.setAttribute("opacity", k > 0 ? 1 : 0); if (o.fill) p.setAttribute("fill-opacity", (0.28 * k).toFixed(2)); }); }
      return p;
    };
    const label = (x, y, text, col, at, push) => { // push: unit vector away from the line it names, so the whole label clears it
      if (!text) return;
      const d = document.createElement("div"); d.className = "r-lab"; d.style.color = col; d.innerHTML = rich(text); host.appendChild(d);
      const gap = push ? Math.abs(push[0]) * d.offsetWidth * 0.5 + Math.abs(push[1]) * d.offsetHeight * 0.5 + (theme === "paper" ? 12 : 16) : 0, hw = d.offsetWidth / 2 + 8;
      d.style.left = clamp(x * u + (push ? push[0] * gap : 0), hw, 100 * u - hw) + "px"; d.style.top = y * u + (push ? push[1] * gap : 0) + "px";
      pose(at, 0.4, (k) => { d.style.opacity = k > 0 ? 1 : 0; d.style.transform = `translate(-50%,-50%) scale(${(k > 0 ? back(k) : 0).toFixed(3)})`; });
    };
    for (const { it, at } of list) {
      const col = C[it.color] || C.white, x = N(it.x) * u, y = N(it.y) * u, x1 = N(it.x1) * u, y1 = N(it.y1) * u, x2 = N(it.x2) * u, y2 = N(it.y2) * u;
      const mid = () => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, s = it.side === "left" ? -1 : 1; return [(x1 + x2) / 2 / u, (y1 + y2) / 2 / u, [(-dy / l) * s, (dx / l) * s]]; }, named = (at) => { const [a, b, n] = mid(); label(a, b, it.label, col, at, n); };
      try {
        if (it.t === "line") { stroke(`M${x1} ${y1}L${x2} ${y2}`, col, at, { dash: it.dash }); if (it.label) named(at + 0.35); }
        else if (it.t === "arrow") {
          const p = stroke(`M${x1} ${y1}L${x2} ${y2}`, col, at, { dash: it.dash, w: sw + 2 }), a = Math.atan2(y2 - y1, x2 - x1), h = 26; void p;
          const tip = el("path", { d: `M${x2 + 6 * Math.cos(a)} ${y2 + 6 * Math.sin(a)}L${x2 - h * Math.cos(a - 0.5)} ${y2 - h * Math.sin(a - 0.5)}L${x2 - h * Math.cos(a + 0.5)} ${y2 - h * Math.sin(a + 0.5)}z`, fill: col });
          pose(at + 0.4, 0.2, (k) => tip.setAttribute("opacity", k)); if (it.label) named(at + 0.4);
        } else if (it.t === "poly" && Array.isArray(it.pts)) stroke("M" + it.pts.map((p) => `${N(p[0]) * u} ${N(p[1]) * u}`).join("L") + (it.open ? "" : "z"), col, at, { dur: 1, fill: it.fill && !it.open ? col : "" });
        else if (it.t === "circle") { const r = Math.max(1, N(it.r, 5) * u); stroke(`M${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}`, col, at, { dur: 0.9, fill: it.fill ? col : "" }); if (it.label) label(N(it.x), N(it.y), it.label, col, at + 0.5); }
        else if (it.t === "angle") {
          const r = N(it.r, 8) * u, a = (N(it.from) * Math.PI) / 180, b = (N(it.to, 45) * Math.PI) / 180, P = (g, q = r) => `${x + q * Math.cos(g)} ${y - q * Math.sin(g)}`; // degrees, counter-clockwise from the right
          stroke(`M${P(a)}A${r} ${r} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 0 : 1} ${P(b)}`, col, at); if (it.label) { const m = (a + b) / 2; label(N(it.x) + (N(it.r, 8) + 5) * Math.cos(m), N(it.y) - (N(it.r, 8) + 5) * Math.sin(m), it.label, col, at + 0.3); }
        } else if (it.t === "point") { const c = el("circle", { cx: x, cy: y, r: sw * 1.7, fill: col }); pose(at, 0.35, (k) => c.setAttribute("r", (sw * 1.7 * (k > 0 ? back(k) : 0)).toFixed(2))); if (it.label) label(N(it.x) + N(it.dx, 0), N(it.y) + N(it.dy, -5), it.label, col, at + 0.15); }
        else if (it.t === "label") label(N(it.x), N(it.y), it.text, col, at);
        else if (it.t === "plot") {
          const bx = N(it.x, 12) * u, by = N(it.y, 8) * u, w = N(it.w, 76) * u, h = N(it.h, 68) * u, X0 = N(it.xmin, -5), X1 = N(it.xmax, 5), Y0 = N(it.ymin, -5), Y1 = N(it.ymax, 5), f = formula(it.expr);
          const sx = (v) => bx + ((v - X0) / (X1 - X0)) * w, sy = (v) => by + h - ((v - Y0) / (Y1 - Y0)) * h, ay = sy(clamp(0, Y0, Y1)), ax = sx(clamp(0, X0, X1));
          if (it.axes !== false) { stroke(`M${bx} ${ay}H${bx + w}`, C.white, at, { w: 4 }); stroke(`M${ax} ${by + h}V${by}`, C.white, at + 0.15, { w: 4 }); label((bx + w + 26) / u, ay / u, "$x$", C.white, at + 0.3); label(ax / u, (by - 30) / u, "$y$", C.white, at + 0.3); }
          let d = "", pen = false; for (let k = 0; k <= 240; k++) { const v = X0 + ((X1 - X0) * k) / 240, q = f(v); if (!Number.isFinite(q) || q < Y0 - 0.02 * (Y1 - Y0) || q > Y1 + 0.02 * (Y1 - Y0)) { pen = false; continue; } d += `${pen ? "L" : "M"}${sx(v).toFixed(1)} ${sy(q).toFixed(1)}`; pen = true; }
          if (d) stroke(d, col, at + 0.4, { dur: 1.3 });
        }
      } catch (e) { console.info("diagram item skipped", it, e.message); }
    }
    return (t) => jobs.forEach((j) => j(t));
  }

  // ---------- the character: one picture bent strip by strip like a paper puppet ----------
  function paint(cv, img, bend, breath) {
    const g = cv.getContext("2d"), w = cv.width, h = cv.height, n = 70, m = w * 0.12, iw = w - 2 * m;
    g.clearRect(0, 0, w, h); g.imageSmoothingQuality = "high";
    if (!img) return;
    const sh = img.naturalHeight / n, dh = h / n;
    for (let i = 0; i < n; i++) {
      const up = 1 - (i + 0.5) / n, belly = Math.exp(-Math.pow((up - 0.58) / 0.2, 2)), ww = iw * (1 + breath * belly), dx = bend * w * up * up;
      g.drawImage(img, 0, i * sh, img.naturalWidth, sh, m + (iw - ww) / 2 + dx, i * dh, ww, dh + 0.8);
    }
  }

  // the sticker outline and the scene's light are painted onto the picture once, not filtered in every frame
  const ready = new Map();
  function sticker(img) {
    if (!img) return null; if (ready.has(img)) return ready.get(img);
    const h = Math.min(1000, img.naturalHeight), w = Math.round((h * img.naturalWidth) / img.naturalHeight), pad = 10, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = w + pad * 2; c.height = h + pad; g.imageSmoothingQuality = "high";
    const m = document.createElement("canvas"); m.width = w; m.height = h; const q = m.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(img, 0, 0, w, h);
    const l = q.createLinearGradient(0, 0, w * 0.5, h); l.addColorStop(0, "rgba(255,244,205,.16)"); l.addColorStop(0.45, "rgba(255,255,255,0)"); l.addColorStop(1, "rgba(18,24,66,.26)"); q.globalCompositeOperation = "source-atop"; q.fillStyle = l; q.fillRect(0, 0, w, h);
    const o = document.createElement("canvas"); o.width = w; o.height = h; const e = o.getContext("2d"); e.drawImage(img, 0, 0, w, h); e.globalCompositeOperation = "source-in"; e.fillStyle = "#fff"; e.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) g.drawImage(o, pad + Math.cos((i / 24) * 6.2832) * 6, pad + Math.min(0, Math.sin((i / 24) * 6.2832) * 6));
    g.drawImage(m, pad, pad); c.naturalWidth = c.width; c.naturalHeight = c.height; ready.set(img, c); return c;
  }
  // what may stand beside the hero on the question screen, and a number out of words
  const THINGS = /^(?:hut|house|building|factory|stall|pot|beaker|glass|book|bulb|battery|plant|gach|nouka|scale|thermo|pcell|acell|tri|quad|graph|bars|flag|minar|smriti|coil|molecule|jama|table|pc|clock|torch|ayna|masjid|stupa|ballot|box|coin|khata|pizza|earthin|seed|chula|basket|ladder|paper|cyl|circle|angle)$/, hashOf = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  let beamUrl = "";
  function beams() { // soft light falling in from the upper left
    if (beamUrl) return beamUrl; const c = document.createElement("canvas"); c.width = 700; c.height = 500; const g = c.getContext("2d"); g.filter = "blur(9px)";
    for (const [x, w, o] of [[40, 60, 0.5], [150, 34, 0.38], [235, 84, 0.46], [390, 40, 0.3], [480, 70, 0.26]]) { const l = g.createLinearGradient(x, 0, x + 260, 470); l.addColorStop(0, `rgba(255,246,205,${o})`); l.addColorStop(1, "rgba(255,246,205,0)"); g.fillStyle = l; g.beginPath(); g.moveTo(x - 60, -20); g.lineTo(x - 60 + w, -20); g.lineTo(x + 230 + w * 1.7, 490); g.lineTo(x + 230, 490); g.fill(); }
    return (beamUrl = c.toDataURL("image/png"));
  }

  const FX = { question: "❓", idea: "💡", sweat: "💦", shock: "❗", love: "❤️", fire: "🔥", clock: "⏰", star: "⭐", think: "💭", ok: "👍", party: "🎉", book: "📖" };
  const CHIP = { red: "#d92632", orange: "#ea6a0c", blue: "#1f66d6", green: "#178a46", purple: "#7026b9", dark: "#122036" };
  // [id, Bangla name, what the picture shows (used in the drawing prompts)]
  const POSES = [
    ["neutral", "স্বাভাবিক", "standing relaxed and facing the viewer, arms loosely at the sides, mouth closed, friendly light smile"],
    ["explain", "বোঝাচ্ছে", "standing in three-quarter view, one open hand held forward at chest height as if explaining, mouth closed, warm look"],
    ["talk", "কথা বলছে", "EXACTLY the same drawing, position and hand as the 'explain' pose, only the mouth is open in the middle of a word"],
    ["point", "দেখাচ্ছে", "standing, one arm stretched out pointing with the index finger to the upper right, looking at the viewer, excited"],
    ["think", "ভাবছে", "one hand on the chin, eyes looking up, eyebrows slightly raised, deep in thought"],
    ["idea", "বুদ্ধি এসেছে", "index finger raised beside the head, eyes wide and bright, open smile, a sudden good idea"],
    ["happy", "খুশি", "big open smile, both hands closed in front of the chest in joy"],
    ["celebrate", "উল্লাস", "jumping with both arms thrown up, laughing, both feet slightly off the ground"],
    ["thumbsup", "থাম্বস আপ", "one arm forward giving a thumbs up, a confident wink"],
    ["wave", "হাত নাড়ছে", "one hand raised high waving hello, cheerful smile"],
    ["shock", "অবাক", "eyes and mouth wide open, both hands on the cheeks, leaning back a little"],
    ["worried", "চিন্তিত", "eyebrows drawn together, one hand scratching the back of the head, a drop of sweat, uneasy mouth"],
    ["sad", "মন খারাপ", "shoulders down, head lowered, sad eyes looking at the ground"],
    ["walk", "হাঁটছে ১", "full side view facing RIGHT, walking, left leg forward and right leg back, arms swinging"],
    ["walk2", "হাঁটছে ২", "full side view facing RIGHT, the next step of the same walk: right leg forward and left leg back, arms swinging the other way"],
    ["run", "দৌড়াচ্ছে", "full side view facing RIGHT, running fast, body leaning forward, one knee high"],
    ["sit", "বসে আছে", "sitting on a simple wooden chair in three-quarter view, hands on the knees, the whole chair visible"],
    ["write", "লিখছে", "standing, holding an open notebook in one hand and writing in it with a pen, eyes on the page"],
    // situations, as in the reference reels
    ["umbrella", "ছাতা হাতে হাঁটছে", "full side view facing RIGHT, walking in the rain, holding an open plain black umbrella over the head with one hand, the other arm swinging, the whole umbrella visible, no rain drawn"],
    ["umbrellarun", "ছাতা হাতে দৌড়", "full side view facing RIGHT, running fast with the body leaning forward, holding an open plain black umbrella tilted forward against the rain, the whole umbrella visible, no rain drawn"],
    ["seat", "চেয়ারে বসে দেখাচ্ছে", "sitting on a red plastic chair in three-quarter view, a navy blue backpack on the back, one arm stretched out pointing forward, excited open mouth, the whole chair and both shoes visible"],
    ["seatthink", "চেয়ারে বসে ভাবছে", "sitting on a red plastic chair in three-quarter view, a navy blue backpack on the back, one hand scratching the head, confused look to the side, the whole chair and both shoes visible"],
    ["faceshock", "মুখ কাছ থেকে: চমকে গেছে", "eyes wide open, eyebrows high, mouth open in shock, head slightly tilted"],
    ["faceworry", "মুখ কাছ থেকে: ঘাবড়ে গেছে", "eyebrows drawn up in the middle, teeth clenched in a nervous grimace, eyes wide and worried, one drop of sweat on the forehead"],
    ["facehappy", "মুখ কাছ থেকে: খুশি", "big laughing open smile, eyes bright and happy, one fist raised beside the face"],
  ];
  // a picture that was not uploaded is replaced by the closest one that was
  const NEAREST = { explain: ["talk", "point"], talk: ["explain", "point"], point: ["explain", "talk"], think: ["worried"], idea: ["point", "happy", "explain"], happy: ["celebrate", "thumbsup", "wave"], celebrate: ["happy", "wave"], thumbsup: ["happy", "explain"], wave: ["happy", "explain"], shock: ["worried"], worried: ["think", "shock", "sad"], sad: ["worried", "think"], walk: ["walk2", "run"], walk2: ["walk", "run"], run: ["walk"], sit: ["write"], write: ["sit", "explain"], umbrella: ["walk", "explain"], umbrellarun: ["umbrella", "run", "walk"], seat: ["sit", "point", "explain"], seatthink: ["seat", "sit", "think"], faceshock: ["shock", "worried"], faceworry: ["worried", "shock"], facehappy: ["happy", "celebrate"] };
  const FACE = { shock: "faceshock", worry: "faceworry", happy: "facehappy", gray: "faceshock" }, SEATED = { neutral: "seat", explain: "seat", talk: "seat", point: "seat", wave: "seat", think: "seatthink", write: "seatthink", worried: "seatthink" }, WET = { neutral: "umbrella", explain: "umbrella", talk: "umbrella", point: "umbrella", walk: "umbrella", write: "umbrella", run: "umbrellarun" };
  const MOVES = [["idle", "দাঁড়িয়ে"], ["talk", "কথা বলছে"], ["enter", "হেঁটে আসে"], ["run", "দৌড়ে আসে"], ["walk", "হাঁটতে থাকে"], ["think", "ভাবে"], ["hop", "লাফায়"], ["shock", "চমকে ওঠে"], ["leave", "চলে যায়"]];

  const cache = new Map();
  const load = (u) => { if (!safeUrl(u)) return Promise.resolve(null); if (!cache.has(u)) cache.set(u, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; })); return cache.get(u); };
  // the soft backdrop is blurred once into a small canvas: a live CSS blur would be redone for every frame
  const soft = new Map();
  async function backdrop(url) {
    if (!soft.has(url)) soft.set(url, (async () => {
      const im = new Image(); im.src = url; await im.decode().catch(() => {}); const c = document.createElement("canvas"), w = (c.width = 216), h = (c.height = 384), g = c.getContext("2d"), a = (im.naturalWidth || 1220) / (im.naturalHeight || 870), hh = h * 1.16;
      g.filter = "blur(9px) brightness(.42) saturate(1.15)"; try { g.drawImage(im, (w - hh * a) / 2, (h - hh) / 2, hh * a, hh); } catch (e) { g.fillStyle = "#123"; g.fillRect(0, 0, w, h); } return c.toDataURL("image/png");
    })());
    return soft.get(url);
  }

  let mascotUrl = "";
  let tenOne = ""; async function tenTen() { if (!tenOne) { const im = await load("/assets/ten-ten-blink.png"); if (!im) return "/assets/10ms-icon-logo-color.svg"; const c = document.createElement("canvas"); c.height = 640; c.width = Math.round((640 * im.naturalWidth) / 2 / im.naturalHeight); c.getContext("2d").drawImage(im, 0, 0, im.naturalWidth / 2, im.naturalHeight, 0, 0, c.width, 640); tenOne = c.toDataURL("image/png"); } return tenOne; }
  async function mascot() { if (mascotUrl) return mascotUrl; const im = await load("/assets/ten-ten-blink.png"); if (!im) return "/assets/ten-ten-blink.png"; const c = document.createElement("canvas"), k = Math.min(1, 520 / im.naturalHeight); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext("2d"), r = c.height / 200; g.imageSmoothingQuality = "high"; g.filter = `drop-shadow(0 0 ${3 * r}px rgba(255,255,255,.95)) drop-shadow(0 ${7 * r}px ${8 * r}px rgba(0,0,0,.24))`; g.drawImage(im, 0, 0, c.width, c.height); return (mascotUrl = c.toDataURL("image/png")); }

  async function create(stage, project, ws, durs) {
    await Promise.all(["700 40px 'Noto Sans Bengali'", "800 40px 'Noto Sans Bengali'", "600 40px 'Noto Sans Bengali'", "700 40px 'Baloo Da 2'"].flatMap((f) => [document.fonts.load(f, "ক"), document.fonts.load(f, "a")])
      .concat(["KaTeX_Main", "KaTeX_Math", "KaTeX_Size1", "KaTeX_Size2", "KaTeX_AMS"].map((f) => document.fonts.load(`${f === "KaTeX_Math" ? "italic " : ""}40px ${f}`))));
    const story = project.layout === "story", tl = timeline(project, durs), items = tl.items, poses = {}, raw = {}, jobs = [], sounds = [];
    const who = ws.character && ws.character.poses ? ws.character : null;
    if (who) await Promise.all(Object.entries(who.poses).map(async ([k, u]) => { const i = await load(u); if (i) { raw[k] = i; poses[k] = sticker(i); } }));
    const mate = {}, mates = (ws.guest && ws.guest.poses) || {}, matePic = (k) => mates[k] || (NEAREST[k] || []).map((n) => mates[n]).find(Boolean) || mates.neutral || Object.values(mates)[0];
    const hasChar = Object.keys(poses).length > 0, has = (k) => (poses[k] ? k : (NEAREST[k] || []).find((n) => poses[n]) || (poses.neutral ? "neutral" : Object.keys(poses)[0])), pose = (k) => poses[has(k)];
    const pics = [project.image, ...project.beats.map((b) => b.img), ...Object.values(project.optionImages || {}), ...(ws.backgrounds || []).map((b) => b.url)].filter(Boolean);
    await Promise.all([...pics.map(load), load("/assets/ten-ten-blink.png"), load("/assets/10ms-full-logo-color.svg")]);

    stage.innerHTML = ""; stage.className = "reel" + (story ? " story" : " paper");
    const mk = (cls, parent = stage, html = "") => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; parent.appendChild(d); return d; };
    const css = (e, o) => { for (const k in o) e.style[k] = typeof o[k] === "number" && !["opacity", "zIndex"].includes(k) ? o[k] + "px" : o[k]; };
    const edit = (e, key) => { e.dataset.edit = key; return e; };
    const show = (e, o) => { if (e._o !== o) { e._o = o; e.style.opacity = o; e.style.visibility = o > 0.003 ? "visible" : "hidden"; } };

    // resolve what is on screen in every beat: a beat keeps the scene, pose and place of the one before unless it says otherwise
    let cur = { scene: (ws.scenes && ws.scenes[0]) || "village", pose: "neutral", x: 50, size: 1, prop: "", guest: "" };
    const pool = new Set([...Object.keys(root.Scenes.all), ...(ws.backgrounds || []).map((b) => b.id)]);
    for (const it of items) {
      const b = it.beat;
      cur = { scene: pool.has(b.scene) || (b.scene && root.Scenes.know(b.scene)) ? b.scene : cur.scene, pose: b.pose || (b.kind === "story" ? "neutral" : cur.pose), x: Number.isFinite(b.x) ? b.x : cur.x, size: Number.isFinite(b.size) ? b.size : cur.size };
      const same = cur.scene === (it.i ? items[it.i - 1].s.scene : cur.scene); cur.prop = b.prop ? (b.prop === "none" ? "" : b.prop) : same && it.i ? items[it.i - 1].s0.prop : ""; cur.guest = b.guest ? (b.guest === "none" ? "" : b.guest) : same && it.i ? items[it.i - 1].s0.guest : "";
      if (b.kind === "story" && !b.face) cur = { ...cur, x: 50 + (cur.x - 50) * 0.9 };
      it.s0 = cur; it.s = cur;
      if (cur.prop === "boat" && (poses.seat || poses.sit) && SEATED[cur.pose]) it.s = { ...cur, pose: SEATED[cur.pose] }; if (cur.prop === "umbrella" && (poses.umbrella || poses.umbrellarun) && WET[cur.pose]) it.s = { ...cur, pose: WET[cur.pose] };
      const burst = story && (b.kind === "question" ? "ask" : b.kind === "answer" && Object.keys(project.options || {}).length ? "win" : "");
      if (burst) { it.burst = burst; const ask = items.find((x) => x.beat.kind === "question"), n = ask && Number.isFinite(ask.beat.look) ? ask.beat.look : Math.floor(hashOf((ask || it).beat.id + (project.title || "")) % root.Looks.names.length); it.look = root.Looks.make([b.id, project.title, burst].join("|"), { n: burst === "ask" ? n : n + 7, tone: burst }); it.s = { ...cur, x: { mid: 50, left: 30, right: 70 }[it.look.at], size: 0.8, pose: b.pose || (burst === "ask" ? "point" : "celebrate") }; }
    }
    // the camera drifts slowly in every beat and glides into the next one: its position and its speed never jump
    let cut = 0;
    items.forEach((it, i) => {
      const p = items[i - 1], b = it.beat, close = b.camera === "close" && !it.burst, dir = i % 2 ? -1 : 1, D = Math.max(1, it.end - it.start);
      it.cam = { z: close ? 1.4 : dir > 0 ? 1.03 : 1.1, dz: (dir * 0.07) / Math.max(4, D), x: close ? 100 + (it.s.x / 100) * 1020 : 610 + (it.s.x - 50) * (b.set ? 1 : 3), y: close ? 430 : 600 }; if (b.set && !close) it.cam.z = dir > 0 ? 1.01 : 1.05;
      it.swapScene = !!p && p.s.scene !== it.s.scene; if (it.swapScene) it.how = ["whip", "iris", "lift", "zoom", "door"][cut++ % 5];
      const px = p ? p.endX : it.s.x; it.fromX = px; it.endX = b.move === "walk" ? it.s.x + 14.7 : it.s.x;
    });
    // everything in a story shot stands where it would really be, at its real size (js/place.js)
    const T0 = project.topic || {}, seed = [T0.cls, T0.sub, T0.ch, T0.topic, project.question || project.title].filter(Boolean).join("|"); // the people of this topic: the same all through this video, others in the next one
    const groundOf = (id) => (root.Scenes.all[id] ? root.Scenes.all[id].ground : 812), inside = (it) => { const b = it.beat, st = b.kind === "story", im = st && hasChar ? pose(it.s.pose) : null; return root.Place.arrange(root.Figures.cast(b.set, seed), it.s.scene, { ground: groundOf(it.s.scene), pic: !st, chip: st && !!b.chip, ...(st ? { hero: it.s.x, tall: !!im, room: im ? Math.round(Math.min(230, (610 * it.s.size * im.naturalWidth) / im.naturalHeight / 2) * 0.95) + 24 : 130 } : {}) }); };
    const grave = GRAVE.test([project.title, project.question, T0.ch, T0.topic].join(" ").normalize("NFC")); // some topics are told quietly: nobody hops there
    const arrive = (it, lt) => (it.beat.kind !== "story" || it.beat.face || it.burst ? 0 : (it.i ? (it.swapScene ? 0.07 * Math.sin(Math.PI * clamp(lt / 1.9)) ** 2 : 0) : 0.13 * (1 - io(lt / 2.2))) * (grave ? 0.5 : 1)); // the camera leans in when a place opens, then lets the whole picture be seen
    const camAt = (it, lt) => { const c = it.cam, z = c.z + c.dz * lt + arrive(it, lt), x = -(z - 1) * c.x, y = -(z - 1) * c.y; return [x, y, z]; };

    // ---------- scene card ----------
    let cold, warm, world, burst, burstT, beam, dust = [], ghostEl, ghostCv, scenes = {}, bgs = {}, charEl, charCv, charSh, inset, insetCv, shots = [], dim, grid, diaHost, backEl, backTick, hullEl, brolly, panels = [], setEl, setAct, mateEl, mateCv, faceEl, faceCv;
    if (story) {
      const bg = mk("r-bg"), top = mk("r-top"); world = mk("r-world", top);
      for (const id of new Set(items.map((x) => x.s.scene))) {
        const own = (ws.backgrounds || []).find((b) => b.id === id), im = document.createElement("img"); im.src = await backdrop(own ? safeUrl(own.url) : "data:image/svg+xml;charset=utf-8," + encodeURIComponent(root.Scenes.svg(id, true))); bg.appendChild(im); bgs[id] = im;
        const layer = mk("r-scene", world, own ? `<img class="own" decoding="sync" src="${esc(safeUrl(own.url))}">` : await root.Scenes.paint(id)); scenes[id] = { el: layer, light: own ? 0.3 : root.Scenes.dark(id) ? 0 : root.Places.base(id) === "rain" ? 0.15 : root.Places.inside(id) ? 0.75 : 0.6, near: own ? "" : root.Scenes.near(id), tick: root.Scenes.animator(layer), ground: own ? 812 : root.Scenes.all[id].ground };
      }
      await Promise.all([...bg.children, ...world.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
      burst = mk("r-burst", world);
      if (items.some((x) => x.burst)) { // the screen of the question and of the answer, with the things of this topic beside the hero
        const pics = []; for (const it of items) for (const a of it.beat.set && it.beat.kind === "story" ? root.Props.parse(it.beat.set) : []) if (pics.length < 2 && !root.Props.WHO[a.name] && a.s > 0 && (/^[a-z]/.test(a.name) ? THINGS.test(a.name) : !/^[%➡⬅⬆⬇↔🚫✅❌❓❗⭐✨🎉💥🔴🟢]/u.test(a.name)) && !pics.some((q) => q.name === a.name)) pics.push(a); await root.Props.ready();
        for (const it of items) if (it.burst) { const el = mk("r-look", burst), L = root.Looks.mount(el, it.look); await L.ready; const spots = { mid: [[292, 690], [928, 690]], left: [[694, 700], [926, 640]], right: [[526, 700], [294, 640]] }[it.look.at]; let art = ""; pics.forEach((a, i) => { const q = root.Place.box(a), k = Math.min(150 / q[2], 150 / q[3]), [x, y] = spots[i]; art += `<g class="rl" data-x="${x}" data-y="${y}"><circle r="110" fill="#fff" stroke="#17244d" stroke-width="9"/><g transform="translate(${(-(q[0] + q[2] / 2) * k).toFixed(1)} ${(-(q[1] + q[3] / 2) * k).toFixed(1)}) scale(${k.toFixed(4)})">${root.Props.draw({ ...a, w: a.w || 200 }).svg}</g></g>`; }); let G = []; if (art) { const h = mk("r-set", el, `<svg viewBox="0 0 1220 870" width="1220" height="870">${art}</svg>`); G = [...h.querySelectorAll(".rl")]; }
          it.lookEl = el; it.lookTick = (t, lt) => { L.tick(t); G.forEach((g, i) => { const k = back(clamp((lt - 0.35 - i * 0.18) / 0.5)); g.setAttribute("transform", `translate(${g.dataset.x} ${(+g.dataset.y + Math.sin(t * 1.6 + i * 2) * 9).toFixed(2)}) rotate(${(Math.sin(t * 1.2 + i * 3) * 4).toFixed(2)}) scale(${Math.max(0.001, k).toFixed(4)})`); }); }; } }
      const uses = (f) => items.some((x) => f(x.s));
      if (root.Props && items.some((it) => it.beat.set)) { // what is drawn for this topic: one layer behind the hero; a set shown in several beats just stays
        setEl = mk("r-set", world); setAct = root.Props.stage(setEl); await root.Props.ready(); let run = null, last = null; for (const it of items) { const b = it.beat, set = b.set ? inside(it) : b.set; it.setText = set; if (it.burst || !b.set || b.demo) { if (!b.face) last = null; run = null; continue; } if (!run || run.set !== set || run.scene !== it.s.scene) { run = { set, scene: it.s.scene, from: it.start, prev: last && last.scene === it.s.scene ? last : null }; } it.set = run; run.end = it.end; (run.words = run.words || []).push(...saidAt(it).map((w) => ({ w: w.w, at: w.at - run.from }))); last = run; } for (const Q of new Set(items.map((x) => x.set).filter(Boolean))) Q.cue = root.Props.cues(Q.set, Q.words); setAct.order([...new Set(items.filter((x) => x.set).map((x) => x.setText))]); }
      if (uses((s) => s.prop === "boat")) { backEl = mk("r-prop back", world, root.Stories.water); backTick = root.Scenes.animator(backEl); }
      if (uses((s) => s.guest)) { mateEl = mk("r-char mate", world); mateCv = document.createElement("canvas"); mateEl.appendChild(mateCv); for (const it of items) if (it.s.guest) { const kind = it.s.prop === "boat" ? "boat" : "shop", key = (it.mate = matePic(it.s.guest) ? it.s.guest : kind + it.s.guest); if (mate[key]) continue; const u = matePic(it.s.guest); if (u && (await load(u))) mate[key] = sticker(await load(u)); else { const i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(root.Stories.person(kind, it.s.guest)); await i.decode(); mate[key] = sticker(i); } } }
      charSh = mk("r-shadow", world); ghostEl = mk("r-char", world); ghostEl.style.pointerEvents = "none"; ghostCv = document.createElement("canvas"); ghostEl.appendChild(ghostCv); charEl = mk("r-char", world); charCv = document.createElement("canvas"); charEl.appendChild(charCv); if (backEl) hullEl = mk("r-prop hull", world, root.Stories.boat); if (uses((s) => s.prop === "umbrella")) brolly = mk("r-prop brolly", hasChar ? world : top, root.Stories.umbrella);
      for (const id in scenes) { const f = root.Scenes.front(id); if (f) { const l = mk("r-scene", world, f); scenes[id].front = l; scenes[id].tickFront = root.Scenes.animator(l); } }
      for (const id in scenes) if (scenes[id].near) { const e = mk("r-near", top); e.style.backgroundImage = `url(${scenes[id].near})`; scenes[id].nearEl = e; }
      for (const id in scenes) { const f = root.Life && root.Life.make(id, { calm: grave }); if (f) { scenes[id].life = mk("r-life", world, f.html); scenes[id].tickLife = f.start(scenes[id].life); } } // birds, leaves, butterflies, fireflies
      beam = mk("r-beam", top); beam.style.backgroundImage = `url(${beams()})`; for (let k = 0, q = 11; k < 18; k++) { const r = () => ((q = (q * 16807) % 2147483647) / 2147483647); r(); const e = mk("r-dust", top), z = 5 + r() * 13; css(e, { width: z, height: z, left: 0, top: 0 }); dust.push({ e, x: r() * 1100, y: r() * 870, v: 8 + r() * 20, p: r() * 6, o: 0.25 + r() * 0.5 }); }
      if (items.some((x) => x.beat.kind === "story" && x.beat.face)) { faceEl = mk("r-face", top); for (const it of items) if (it.beat.kind === "story" && it.beat.face) { const el = mk("r-look", faceEl), L = root.Looks.mount(el, root.Looks.make([it.beat.id, it.beat.face].join("|"), { tone: it.beat.face })); await L.ready; css(el, { left: -100 }); it.faceLook = { el, tick: L.tick }; } if (hasChar) { faceCv = document.createElement("canvas"); faceEl.appendChild(faceCv); } }
      // the picture beside the hero that shows what is being said; it stays while the lines keep the same one
      let run = null; for (const it of items) { const b = it.beat; if (b.kind !== "story" || !b.demo || b.face || it.s.guest) { run = null; continue; } const key = b.demo === "img" ? "img" + b.img : b.demo; if (!run || run.key !== key) { const own = b.demo === "img" ? safeUrl(b.img) : "", d = own ? { html: `<img src="${esc(own)}">`, tick() {} } : root.Demos ? root.Demos.make(b.demo) : null; if (!d) { run = null; continue; } run = { key, from: it.start, tick: d.tick, el: mk("r-demo", top, d.html) }; panels.push(run); } it.demo = run; }
      cold = mk("r-mood cold", top); warm = mk("r-mood warm", top); mk("r-vig", top); burstT = mk("r-bt", top);
      { // one picture may last over several beats: its camera and its clip go on through all of them
        const D = root.Drawn, docs = new Map(); if (D) await Promise.all(items.map(async (x) => { const a = x.beat.shot; if (a && !safeUrl(a.url) && D.safe(a.art) && !docs.has(a.art)) { docs.set(a.art, null); docs.set(a.art, await D.load(a.art)); } })); const seen = (a) => a && (safeUrl(a.url) || docs.get(a.art)); // a painted picture, or a scene drawn by code
        const box = items.some((x) => seen(x.beat.shot)) ? mk("r-shots", top) : null; let run = null; for (const it of items) { const b = it.beat, s = seen(b.shot) && !it.burst && b.kind !== "end" && b.demo !== "img" && !(b.draw && b.draw.length) ? b.shot : null; if (!s) { run = null; continue; } if (!run || run.id !== s.id) { run = { id: s.id, s, from: it.start, el: mk("r-shot", box) }; shots.push(run); } run.end = it.end; it.shot = run; }
        for (const r of shots.filter((q) => !safeUrl(q.s.url))) { const doc = docs.get(r.s.art); r.im = mk("r-drawn", r.el); const tt = hasChar ? null : await tenTen(); const mug = {}; if (hasChar) for (const k of new Set([...String(doc.fg).matchAll(/data-face\s*=\s*["'](\w+)/g)].map((m) => m[1]))) mug[k] = await D.headOf(who.poses, k); r.art = await D.make(mk("abs", r.im), doc, (p, face) => { if (!hasChar) return { src: tt }; if (face) return mug[p] || { src: "" }; const u = (k) => who.poses[k], k = has(p); return (k === "explain" || k === "talk") && poses.explain && poses.talk ? { src: u("explain"), talk: u("talk") } : { src: u(k) }; }); r.bg = document.createElement("img"); r.bg.src = await backdrop(D.still(doc)); r.bg.style.zIndex = 3; bg.appendChild(r.bg); await r.bg.decode().catch(() => {}); }
        for (const r of shots.filter((q) => safeUrl(q.s.url))) { const im = document.createElement("img"); im.src = safeUrl(r.s.url); r.el.appendChild(im); r.im = im; r.bg = document.createElement("img"); r.bg.src = await backdrop(safeUrl(r.s.url)); r.bg.style.zIndex = 3; bg.appendChild(r.bg); await Promise.all([im, r.bg].map((x) => x.decode().catch(() => {}))); const c = r.s.clip; if (c && /^[0-9a-f]{40}$/.test(c.id) && c.n > 0) { r.clip = c; r.cv = document.createElement("canvas"); r.cv.width = 1020; r.cv.height = 867; r.el.appendChild(r.cv); r.at = -1; r.frames = new Map(); } }
      }
      dim = mk("r-dim", top); grid = mk("r-grid", top); diaHost = mk("abs", top); css(diaHost, { left: 0, top: 0, width: 1020, height: 867, pointerEvents: "none" });
      if (hasChar) { inset = mk("r-inset", top); insetCv = document.createElement("canvas"); inset.appendChild(insetCv); }
      jobs.frame = mk("r-frame"); jobs.top = top;
    }

    // ---------- paper ----------
    const G = story ? 74 : 92, FS = story ? 43 : 47, LEFT = story ? 66 : 110, RIGHT = story ? 40 : 40, PW = story ? 996 : 1080, VH = story ? 592 : 1920, OFF = story ? 48 : 56;
    const paper = mk("r-paper " + (story ? "half" : "full")), roll = mk("r-roll", paper);
    const holes = mk("r-holes", roll); css(holes, { top: story ? 14 : 28 }); if (!story) { const m = mk("r-margin", paper); css(m, { left: 0 }); }
    let y = OFF; // y of the current grid line's top
    const rowsOf = (h) => Math.max(1, Math.ceil(h / G - 0.08)), lines = [];
    const qcards = [];
    function questionCard(parent, width, fs, answerKey) {
      const q = mk("r-q", parent), ops = Object.entries(project.options || {}).filter(([l, t]) => t || (project.optionImages || {})[l]);
      const two = ops.length && ops.every(([, t]) => plainLen(t) <= 17);
      q.innerHTML = `${project.badge ? `<div class="no" data-edit="@badge">${rich(project.badge)}</div><br>` : ""}<div class="qt" data-edit="@question">${rich(project.question)}</div>${safeUrl(project.image) ? `<img src="${esc(project.image)}">` : ""}${ops.length ? `<div class="r-ops ${two ? "two" : ""}">${ops.map(([l, t]) => `<div class="r-op" data-l="${esc(l)}"><span class="l">${esc(l)}</span><span data-edit="@option:${esc(l)}">${rich(t)}</span>${safeUrl((project.optionImages || {})[l]) ? `<img src="${esc(project.optionImages[l])}">` : ""}${l === project.answer ? `<i class="ok"></i><i class="tick">✓</i>` : ""}</div>`).join("")}</div>` : ""}`;
      css(q, { width, fontSize: fs, padding: `${Math.round(fs * 0.75)}px ${Math.round(fs * 0.85)}px ${Math.round(fs * 0.7)}px` });
      q.querySelectorAll(".ok,.tick").forEach((e) => { e.style.opacity = 0; }); void answerKey;
      // a formula cannot wrap, so one wider than its place is made smaller
      q.querySelectorAll(".katex").forEach((k) => { const op = k.closest(".r-op"), room = op ? op.clientWidth - fs * 3 : q.querySelector(".qt").clientWidth, w = k.offsetWidth; if (room > 0 && w > room) k.style.fontSize = (1.1 * Math.max(0.5, (room / w) * 0.985)).toFixed(3) + "em"; });
      return q;
    }
    const markAnswer = (q, k) => { if (q._k === k) return; q._k = k; const ok = q.querySelector(".ok"), tk = q.querySelector(".tick"); if (!ok) return; ok.style.opacity = clamp(k * 2); tk.style.opacity = k > 0 ? 1 : 0; tk.style.transform = `scale(${k > 0 ? back(k).toFixed(3) : 0})`; q.querySelectorAll(".r-op").forEach((o) => { if (!o.contains(ok)) o.style.opacity = (1 - 0.55 * k).toFixed(3); }); };

    let pageCard = null;
    if (!story) {
      y += G;
      for (const [f, cls] of [["head1", "r-h1"], ["head2", "r-h2"]]) if (project[f]) { const h = edit(mk(cls, roll, rich(project[f])), "@" + f); css(h, { left: LEFT, top: y, fontSize: FS, lineHeight: G + "px" }); const room = PW - LEFT - (f === "head1" ? 210 : 60), k = room / h.scrollWidth; let n = 1; // the first line leaves the logo its corner
        if (k < 1 && k >= 0.8) h.style.fontSize = FS * k + "px"; else if (k < 0.8) { css(h, { whiteSpace: "normal", width: room }); for (let s = 0.94; s > 0.5; s -= 0.06) { h.style.fontSize = FS * s + "px"; n = Math.round(h.offsetHeight / G); if (n <= 2) break; } } // a long name takes a second line of the page
        y += n * G; }
      pageCard = questionCard(roll, 900, plainLen(project.question) > 260 ? 32 : 38); css(pageCard, { left: 92, top: y + 14, transform: "rotate(-.6deg)" });
      y += (rowsOf(pageCard.offsetHeight + 34) + 1) * G; qcards.push(pageCard);
    }
    const headEnd = y;

    // marks: a beat may light up a part of a line written before it
    const markId = new Map();
    items.forEach((it, i) => {
      const m = String(it.beat.mark || "").replace(/^\$|\$$/g, "").trim(); if (!m) return;
      for (let j = i - 1; j >= 0; j--) {
        const b = items[j].beat; if (!isWrite(b) || b._skip) continue;
        const ps = pieces(b.text), piece = ps.findIndex((p) => (p.m !== undefined ? p.m : p.t).includes(m)); if (piece < 0) continue;
        const s = ps[piece].m !== undefined ? ps[piece].m : ps[piece].t;
        if (!markId.has(j)) markId.set(j, []); markId.get(j).push({ id: i, piece, at: s.indexOf(m), str: m }); break;
      }
    });

    const mcq = Object.keys(project.options || {}).length > 0;
    let pageTop = 0, dia = null, dias = [];
    const newDia = (it) => {
      let host = diaHost, u = 10.2, box = null;
      if (story) { host = mk("abs", diaHost); css(host, { left: 0, top: 0, width: 1020, height: 867 }); }
      else { const rows = Math.ceil((85 * 7.4) / G) + 0; box = mk("abs", roll); css(box, { left: 170, top: y + 10, width: 740, height: 85 * 7.4 }); host = box; u = 7.4; it.block = { y, h: rows * G }; y += rows * G; }
      dia = { host, u, list: [], from: it.start, to: Infinity }; dias.push(dia); return dia;
    };
    for (const it of items) {
      const b = it.beat;
      const asLine = isWrite(b) && !(b.kind === "answer" && mcq && story) && ((b.text || "").trim() || safeUrl(b.img));
      if (b.kind === "title" && story && lines.length) { y = pageTop + Math.max(VH + G, Math.ceil((y - pageTop) / G) * G + VH); pageTop = y - OFF; const h = mk("r-holes", roll); css(h, { top: pageTop + 14 }); }
      else if (b.kind === "title" && !story && lines.length) y += G * 0;
      if (b.draw && b.draw.length) { if (!dia || b.clear) { if (dia) dia.to = it.start; newDia(it); } b.draw.forEach((d, k) => dia.list.push({ it: d, at: it.start + 0.3 + k * 0.34 })); }
      else if (b.clear && dia) { dia.to = it.start; dia = null; }
      if (!asLine) { it.pageTop = pageTop; it.y = y; continue; }
      const tone = b.tone || (b.kind === "title" ? "ink" : b.kind === "answer" ? "green" : "ink"), boxed = b.box || b.kind === "answer";
      const ln = mk(`r-ln t-${/^\w+$/.test(tone) ? tone : "ink"}`, roll), tx = document.createElement("span"); tx.className = "tx"; tx.innerHTML = rich(b.text, markId.get(it.i), true); edit(tx, b.id + ":text"); ln.appendChild(tx);
      const cols = /^\s*\|(.+)\|\s*$/s.exec(b.text || ""); if (cols) { const c = cols[1].split(/\|(?=(?:[^$]*\$[^$]*\$)*[^$]*$)/); tx.innerHTML = c.map((x) => `<span>${rich(x.trim(), null, true)}</span>`).join(""); tx.classList.add("cells"); tx.style.lineHeight = G - 7 + "px"; tx.style.width = PW - LEFT - RIGHT + "px"; tx.style.gridTemplateColumns = `repeat(${c.length},1fr)`; }
      const im = safeUrl(b.img) ? await load(b.img) : null; if (im) { const k = Math.min((PW - LEFT - RIGHT - 30) / im.naturalWidth, (G * (story ? 4.4 : 9)) / im.naturalHeight, 3); tx.insertAdjacentHTML("afterbegin", `<img class="fig" src="${esc(b.img)}" style="width:${Math.round(im.naturalWidth * k)}px;height:${Math.round(im.naturalHeight * k)}px">${b.text ? "<br>" : ""}`); }
      css(ln, { left: LEFT, top: y, width: PW - LEFT - RIGHT, fontSize: b.kind === "title" ? FS * 1.06 : FS, lineHeight: G + "px", fontWeight: b.kind === "title" ? 800 : 700 });
      let w = tx.offsetWidth, h = tx.offsetHeight;
      if (tx.scrollWidth > PW - LEFT - RIGHT + 2) { const k = Math.max(0.55, (PW - LEFT - RIGHT) / tx.scrollWidth); ln.style.fontSize = FS * k + "px"; w = tx.offsetWidth; h = tx.offsetHeight; }
      let rows = rowsOf(h); tx.style.top = Math.round((rows * G - h) / 2) + "px";
      const L = { it, ln, tx, w, h, rows, y, tag: null };
      if (boxed) { const bx = document.createElement("i"); bx.className = "bx"; bx.style.cssText = `left:-20px;right:-20px;top:${Math.min(5, (h - rows * G) / 2 + 5)}px;bottom:${Math.min(5, (h - rows * G) / 2 + 5)}px;border-color:currentColor`; tx.appendChild(bx); L.bx = bx; }
      if (b.tag) {
        const tg = edit(mk("r-tag", roll, rich(b.tag)), b.id + ":tag"); css(tg, { fontSize: FS * 0.62, lineHeight: FS * 1.02 + "px", padding: `2px ${FS * 0.28}px 0` });
        const tw = tg.offsetWidth, below = w + tw + 46 > PW - LEFT - RIGHT + 16;
        css(tg, { left: Math.max(LEFT, PW - tw - 26), top: y + (below ? rows : rows - 1) * G + (G - FS * 1.06) / 2 }); if (below) rows += 1; L.tag = tg;
      }
      y += rows * G; L.bottom = y; it.line = L; it.pageTop = pageTop; it.y = y; lines.push(L);
      if (b.kind === "answer" && !story) y += G;
    }
    css(roll, { height: y + VH, backgroundImage: "linear-gradient(#9cc4e8 3px,transparent 3px)", backgroundSize: `100% ${G}px`, backgroundPosition: `0 ${(OFF + G - (story ? 8 : 12)) % G}px` });
    if (story) items.forEach((it) => { if (it.line === undefined && it.pageTop === undefined) it.pageTop = 0; });
    for (const d of dias) d.tick = diagram(d.host, d.list, d.u, story ? "dark" : "paper");

    // where the paper is scrolled to in each beat
    let sc = 0;
    const low = story ? VH - 26 : hasChar ? 1290 : 1500;
    for (const it of items) {
      const bottom = it.line ? it.line.bottom : it.block ? it.block.y + it.block.h : 0;
      if (story && it.line && it.pageTop > sc) sc = it.pageTop;
      if (bottom - sc > low) sc = Math.ceil((bottom - low + G * (story ? 0 : 3)) / G) * G;
      it.scroll = sc;
    }

    // ---------- overlays ----------
    const LOW = 189, zoomOf = (x) => (x && x.beat.kind === "story" ? (x.shot ? 1.0589 : 1.2) : 1); // in a story beat nothing is below the scene card: it grows to the full width and comes down to the middle
    const caps = [], over = [];
    for (const it of items) {
      const b = it.beat;
      if (story && b.caption && b.kind === "story") { const m = b.told ? null : /^([^:“"]{1,22}):\s*(.+)$/s.exec(b.caption); const c = mk("r-cap", stage, `<div class="in">${m ? `<span class="who">${esc(m[1])}:</span> ${words(m[2])}` : words(b.caption)}</div>`); c.style.top = "1322px"; { const box = c.firstChild; for (let fs = 52; fs > 28 && box.offsetHeight > 470; ) box.style.fontSize = (fs -= 3) + "px"; box.querySelectorAll(".katex").forEach((k) => { if (k.offsetWidth > 850) k.style.fontSize = ((1.1 * 850) / k.offsetWidth).toFixed(3) + "em"; }); } edit(c.firstChild, b.id + ":caption"); let sum = 0; const ws2 = [...c.querySelectorAll(".w")].map((e) => { const from = sum; sum += Math.max(2, e.textContent.length + 1); return { e, from }; }); caps.push({ it, el: c, ws: ws2.map((x) => ({ e: x.e, at: x.from / sum })) }); }
      let chipEnd = 0;
      if (story && b.chip) { const c = edit(mk("r-chip", jobs.top, rich(b.chip)), b.id + ":chip"); c.style.background = CHIP[b.chipColor] || CHIP.red; chipEnd = 84 + c.offsetWidth; const near = (x) => x && x.beat.kind === "story" && x.beat.chip === b.chip; over.push({ it, el: c, type: "chip", kept: near(items[it.i - 1]), stays: near(items[it.i + 1]) }); }
      if (story && b.kind === "story" && b.note) over.push({ it, el: edit(mk("r-stick" + (it.s.x > 50 ? " left" : ""), jobs.top, rich(b.note)), b.id + ":note"), type: "stick" });
      if (story && b.bubble && b.bubble.text && !(it.shot && it.shot.art)) { // a scene drawn by code has its own thought bubble
        const e = mk("r-bub", jobs.top), tx = edit(mk("tx", e, rich(b.bubble.text)), b.id + ":bubble"), th = b.bubble.kind === "thought"; css(tx, { maxWidth: 520, padding: th ? "56px 74px 62px" : "30px 44px 28px", width: "max-content" });
        const w = tx.offsetWidth, h = tx.offsetHeight, left = it.s.x > 50; // the bubble opens towards the empty side
        const im = hasChar ? pose(it.s.pose) : null, side = (im ? Math.min(230, (610 * it.s.size * im.naturalWidth) / im.naturalHeight / 2) * 0.62 : 110 * it.s.size) + 24, cx = (it.s.x / 100) * 1020;
        const bx = it.s.guest ? clamp(cx - w * 0.45, 72, 948 - w) : left ? clamp(cx - side - w, 72, 948 - w) : clamp(cx + side, 72, 948 - w), by = chipEnd + 12 > bx ? 112 : 48, tailX = clamp((it.s.guest ? cx + side * 0.95 : cx + (left ? -side : side) * 0.9) - bx, 70, w - 70);
        let d = "";
        if (th) { const n = Math.max(4, Math.round(w / 105)), m = Math.max(2, Math.round(h / 95)), ix = w * 0.07, iy = h * 0.13, P = []; for (let i = 0; i <= n; i++) P.push([ix + ((w - 2 * ix) * i) / n, iy]); for (let i = 1; i <= m; i++) P.push([w - ix, iy + ((h - 2 * iy) * i) / m]); for (let i = 1; i <= n; i++) P.push([w - ix - ((w - 2 * ix) * i) / n, h - iy]); for (let i = 1; i < m; i++) P.push([ix, h - iy - ((h - 2 * iy) * i) / m]); d = `M${P[0]}` + P.slice(1).concat([P[0]]).map((p, i) => { const a = P[i], r = Math.hypot(p[0] - a[0], p[1] - a[1]) * 0.6; return `A${r} ${r} 0 0 1 ${p[0]} ${p[1]}`; }).join(""); }
        else d = `M28 0H${w - 28}Q${w} 0 ${w} 28V${h - 28}Q${w} ${h} ${w - 28} ${h}H${tailX + 26}L${tailX + (left ? 30 : -30)} ${h + 52}L${tailX - 26} ${h}H28Q0 ${h} 0 ${h - 28}V28Q0 0 28 0z`;
        e.insertAdjacentHTML("afterbegin", `<svg width="${w}" height="${h}"><path d="${d}" fill="#fff" stroke="#17244d" stroke-width="6" stroke-linejoin="round"/>${th ? `<circle cx="${tailX}" cy="${h + 22}" r="17" fill="#fff" stroke="#17244d" stroke-width="5"/><circle cx="${tailX + (left ? 26 : -26)}" cy="${h + 58}" r="10" fill="#fff" stroke="#17244d" stroke-width="4"/>` : ""}</svg>`);
        css(e, { left: bx, top: by, width: w, height: h, transformOrigin: `${tailX}px ${h + 40}px` }); over.push({ it, el: e, type: "bubble" });
      }
      if (story && b.fx && FX[b.fx]) over.push({ it, el: mk("r-fx", jobs.top, FX[b.fx]), type: "fx" });
      if (b.fx === "party" || b.kind === "answer") { const c = mk("abs"); css(c, { left: 0, top: 0 }); let s = 7 + it.i; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const ps = Array.from({ length: 46 }, () => { const p = mk("r-conf", c); p.style.background = ["#e8001d", "#1cab55", "#ffd24a", "#3b82f6", "#a855f7"][Math.floor(r() * 5)]; return { p, a: -Math.PI / 2 + (r() - 0.5) * 2.4, v: 700 + r() * 900, s: r() * 9 - 4.5, x: 540 + (r() - 0.5) * 300 }; }); over.push({ it, el: c, type: "conf", ps }); }
    }
    if (story) for (const it of items) if (it.burst) {
      const b = it.beat, big = it.burst === "ask" ? project.title || "আজকের প্রশ্ন" : b.text || "সঠিক উত্তর!", e = mk("r-big " + it.burst, burstT, rich(big, null, true)); edit(e, it.burst === "ask" ? "@title" : b.id + ":text");
      e.style.color = it.look.ink; e.style.webkitTextStrokeColor = it.look.edge; let fs = 128; do e.style.fontSize = (fs -= 6) + "px"; while (fs > 44 && (e.offsetHeight > 310 || e.scrollWidth > 930)); it.big = e;
    }
    const subs = [];
    let qpop = null;
    if (story && items.some((x) => x.beat.kind === "question" || (x.beat.kind === "answer" && mcq))) {
      let fs = 46; do { if (qpop) qpop.remove(); qpop = questionCard(stage, 960, fs); fs -= 3; } while (qpop.offsetHeight > 770 && fs > 22);
      css(qpop, { left: 60, top: 1040 }); qcards.push(qpop);
    }
    // the narration as short lines under the notebook, lit up word by word
    if (story && ws.subs !== false) for (const it of items) {
      const b = it.beat; if (!b.say || b.kind === "story" || b.kind === "end" || (qpop && (b.kind === "question" || (b.kind === "answer" && mcq)) && qpop.offsetHeight > 590)) continue;
      const list = []; let c = []; const flat = String(b.say).split(/\s+/).filter(Boolean); let n = 0;
      flat.forEach((w, i) => { c.push(w); n += w.length + 1; const nx = flat[i + 1]; if (!nx || n + nx.length > 30 || /[।?!]$/.test(w) || (/,$/.test(w) && n > 16)) { list.push(c); c = []; n = 0; } });
      const sum = flat.reduce((k, w) => k + Math.max(2, w.length + 1), 0); let at0 = 0;
      for (const l of list) { const e = mk("r-sub", stage, l.map((w) => `<span class="w">${esc(w)}</span>`).join(" ")), from = at0 / sum; const ws2 = [...e.children].map((x, i) => { const a = at0 / sum; at0 += Math.max(2, l[i].length + 1); return { e: x, at: a }; }); if (e.scrollWidth > 1000) e.style.fontSize = (52 * 1000) / e.scrollWidth + "px"; subs.push({ it, el: e, from, to: at0 / sum, ws: ws2, last: l === list[list.length - 1] }); }
    }
    const wm = document.createElement("img"); wm.className = "r-wm"; wm.src = story ? "/assets/10ms-full-logo-white-red.svg" : "/assets/10ms-full-logo-black.svg"; stage.appendChild(wm); await wm.decode().catch(() => {});

    const lone = !hasChar; // without a picture character Ten Ten is the story's hero
    const endIt = items.find((x) => x.beat.kind === "end"); let end = null;
    if (endIt) { const b = endIt.beat; end = mk("r-end", stage, `<div class="ti" data-edit="${b.id}:text">${rich(b.text)}</div><div class="tk" data-edit="${b.id}:caption">${rich(b.caption)}</div><div class="bd"><img src="/assets/10ms-full-logo-color.svg"><div class="go">${rich(project.cta || "ঘুরে আসো")}</div><div class="url">${esc(project.site || "10ms.com")}</div></div>`); edit(end.querySelector(".go"), "@cta"); edit(end.querySelector(".url"), "@site"); await end.querySelector("img").decode().catch(() => {}); }
    let pageChar = null, pageCv = null;
    if (!story && hasChar) { pageChar = mk("r-char"); pageCv = document.createElement("canvas"); pageChar.appendChild(pageCv); }
    const tt = mk("r-tt", stage, `<i class="sh"></i><i class="sp"></i>`), sp = tt.lastChild, tsh = tt.firstChild; sp.style.backgroundImage = `url(${await mascot()})`;

    // ---------- Ten Ten's way: one stop per beat ----------
    const paperY = story ? 1012 : 0, paperX = story ? 42 : 0;
    let last = { x: story ? 900 : 860, y: story ? 1700 : 560, s: 130 };
    for (const it of items) {
      const b = it.beat; it.from = last;
      if (it.line) {
        const L = it.line, yy = paperY + L.bottom - it.scroll + (story ? 40 : 66), s = story ? 122 : 134, maxY = story ? 1590 : 1780, xe = clamp(paperX + LEFT + Math.min(L.w, PW - LEFT) + (L.rows > 1 ? -60 : 30), 240, L.tag && !story ? 760 : 940);
        it.a = { x: paperX + LEFT + 70, y: Math.min(maxY, yy), s }; it.b = { x: xe, y: Math.min(maxY, yy), s };
      } else if (b.kind === "end") it.a = it.b = { x: 880, y: 1690, s: 190 };
      else if (story && b.kind === "story") it.a = it.b = lone ? (b.face ? { x: 540, y: 775 + LOW, s: 540, hero: 1 } : { x: 30 + (it.s.x / 100) * 1020, y: (it.s.prop === "boat" ? 742 : 800) + LOW, s: (it.s.prop === "boat" ? 240 : 250) * it.s.size, hero: 1 }) : { x: 958, y: 1010 + LOW, s: 128 };
      else if (it.burst && lone) it.a = it.b = { x: 30 + (it.s.x / 100) * 1020, y: 800, s: it.look.at === "mid" ? 330 : 380, hero: 1 };
      else if (story) it.a = it.b = { x: 962, y: 1036, s: 140 };
      else it.a = it.b = { x: 850, y: Math.min(1700, headEnd - it.scroll + 40), s: 150 };
      if (story && b.kind === "story") { const k = zoomOf(it), g = (p) => ({ ...p, x: 540 + (p.x - 540) * k, y: 563 + LOW + (p.y - 563 - LOW) * k, s: p.s * k }); it.a = it.b = g(it.a); } last = it.b;
    }
    // sounds for the mixer
    items.forEach((it, i) => {
      const b = it.beat, p = items[i - 1];
      if (it.line && it.writeDur) sounds.push({ type: "pencil", at: it.writeAt, dur: it.writeDur });
      if (it.demo && it.demo.from === it.start) sounds.push({ type: "pop", at: it.start + 0.3 });
      if (b.tag && it.line) sounds.push({ type: "pop", at: it.writeAt + it.writeDur });
      if (story && b.kind === "story" && (b.bubble && b.bubble.text)) sounds.push({ type: "pop", at: it.start + 0.4 });
      if (p && story && (p.s.scene !== it.s.scene || (p.beat.kind === "story") !== (b.kind === "story"))) sounds.push({ type: "whoosh", at: it.start });
      if (b.kind === "answer" || b.fx === "party") sounds.push({ type: "ding", at: it.start + 0.5 });
      if (b.kind === "end") sounds.push({ type: "chime", at: it.start + 0.2 });
    });

    let lastIdx = 0;
    const at = (t) => { let i = lastIdx; if (!items[i] || t < items[i].start) i = 0; while (i < items.length - 1 && t >= items[i].end) i++; return (lastIdx = i); };
    const blink = (t) => { const k = t % 3.7; return (k > 2.9 && k < 3.04) || (t % 11 > 8.2 && t % 11 < 8.32); };

    function character(it, prev, t, el, cv, shadow, H, X, groundY, flipW) {
      const b = it.beat, lt = t - it.start, img0 = pose(it.s.pose); let img = img0; if (!img) return;
      const mv = b.move || (b.kind === "story" ? "talk" : "talk");
      const h = H * it.s.size; let w = (h * img.naturalWidth) / img.naturalHeight / 0.76;
      let x = X(it.s.x), dy = 0, rot = 0, sx = 1, sy = 1, bend = Math.sin(t * 1.25) * 0.012, breath = Math.sin(t * 2.3) * 0.014, op = 1;
      const px = prev ? X(it.fromX) : x, D = it.end - it.start, ease = (a, z) => io(lt / a) * io((it.end - t) / z);
      let step = 0, amt = 1; // amt fades a movement in and out, so nothing starts or stops dead
      const glide = (k, T) => { const q = clamp(k); return q < 0.82 ? (q / 0.82) * 0.9 : 0.9 + 0.1 * out((q - 0.82) / 0.18) * 1; void T; };
      if (mv === "enter" || mv === "run") { const T = mv === "run" ? 1.15 : 2, k = lt / T; x = mix(-w * 0.7, x, mv === "run" ? out(k) : glide(k)); step = k < 1 ? (mv === "run" ? 16 : 8.6) : 0; amt = clamp((1 - k) * 5); }
      else if (mv === "leave") { const k = clamp((lt - 0.4) / (D - 0.4)); x = mix(px, 1240 + w, k * k * (1.6 - 0.6 * k)); step = k > 0 && k < 1 ? 9.5 : 0; amt = clamp(k * 8); }
      else if (mv === "walk") { const k = clamp(lt / D); x = mix(prev && Math.abs(px - x) < 400 && prev.s.scene === it.s.scene ? px : x - 150, x + 150, k); step = 8.6; amt = ease(0.3, 0.3); }
      else if (prev && prev.s.scene === it.s.scene && Math.abs(px - x) > 8) { const T = clamp(Math.abs(px - x) / 330, 0.7, 1.5), k = lt / T; x = mix(px, x, io(k)); step = k < 1 ? 9.5 : 0; amt = clamp(Math.min(k, 1 - k) * 6); }
      if (step) { const f = Math.sin(lt * step); dy -= Math.abs(f) * h * 0.026 * amt; rot += (f * 2.2 + (mv === "run" ? 4 : 1.5)) * amt; bend += Math.sin(lt * step + 1) * 0.018 * amt; if (/^umbrella/.test(has(it.s.pose))) { if (mv === "run" && poses.umbrellarun) img = poses.umbrellarun; } else if (poses.walk && mv !== "run") img = poses.walk2 && f < 0 ? poses.walk2 : poses.walk; else if (mv === "run" && (poses.run || poses.walk)) img = poses.run || poses.walk; if (img !== img0) w = (h * img.naturalWidth) / img.naturalHeight / 0.76; }
      if (mv === "think") { const e = ease(0.5, 0.35); rot += Math.sin(t * 0.9) * 1.8 * e; bend += (0.03 + Math.sin(t * 0.8) * 0.016) * e; }
      if (mv === "hop") { const T = 0.62, n = Math.min(4, Math.floor(D / T)), on = lt < n * T, k = (lt / T) % 1, j = on ? Math.sin(k * Math.PI) * Math.pow(0.8, Math.floor(lt / T)) : 0; dy -= j * h * 0.14; const land = on ? Math.exp(-k * 9) + Math.exp(-(1 - k) * 14) : Math.exp(-(lt - n * T) * 9); sy *= 1 + j * 0.03 - 0.055 * land; sx *= 2 - sy; }
      if (mv === "shock") { const k = Math.exp(-lt * 2.8); x += Math.sin(lt * 34) * 9 * k * clamp(lt * 8); dy -= Math.sin(clamp(lt / 0.36) * Math.PI) * h * 0.1; sy *= 1 + 0.05 * k * clamp(lt * 8); }
      const say = voiced(it, t);
      if (say > 0 && !step) { const a = (Math.sin(t * 4.7) * 0.55 + Math.sin(t * 7.3 + 1) * 0.45) * say; rot += a * 0.9; bend += a * 0.014; sy *= 1 + a * 0.008; dy -= Math.abs(a) * 3; const k = has(it.s.pose); if (poses.talk && poses.explain && (k === "explain" || k === "talk")) img = Math.sin(t * 17) + Math.sin(t * 11.3) * 0.8 > 0.1 ? poses.talk : poses.explain; else if (k === "talk" && poses.explain) img = poses.explain; }
      const was = prev && !step ? pose(prev.s.pose) : null, turned = !!was && was !== img0, swap = turned || !prev ? clamp(lt / 0.42) : 1; // a new pose lands with a little squash
      if (swap < 1 && !step) { const q = Math.sin(swap * Math.PI) * (1 - swap); sy *= 1 - 0.09 * q; sx *= 1 + 0.07 * q; }
      const W0 = Math.round(w), H0 = Math.round(h); if (cv.width !== W0 || cv.height !== H0) { cv.width = W0; cv.height = H0; css(el, { width: W0, height: H0 }); }
      paint(cv, img, bend, breath); show(el, op); const g = el === charEl ? ghostEl : null;
      if (g) { const k = turned && prev.s.scene === it.s.scene && !(mv === "enter" || mv === "run") ? 1 - clamp(lt / 0.2) : 0; show(g, k); if (k > 0) { const gw = Math.round((h * was.naturalWidth) / was.naturalHeight / 0.76); if (ghostCv.width !== gw || ghostCv.height !== H0) { ghostCv.width = gw; ghostCv.height = H0; css(g, { width: gw, height: H0 }); } paint(ghostCv, was, bend, breath); g.style.transform = `translate(${(x - gw / 2).toFixed(2)}px,${(groundY - h + dy).toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${(sx * (prev.beat.flip ? -1 : 1)).toFixed(4)},${sy.toFixed(4)})`; } }
      el.style.transform = `translate(${(x - w / 2).toFixed(2)}px,${(groundY - h + dy).toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${(sx * (b.flip ? -1 : 1)).toFixed(4)},${sy.toFixed(4)})`;
      if (shadow) { const k = 1 + dy / (h * 0.5); css(shadow, { left: x - w * 0.3 * k, top: groundY - 13, width: w * 0.6 * k, height: 26 }); show(shadow, 0.9 * clamp(k)); }
      return { x, top: groundY - h + dy, h, w };
    }

    // ---------- painted shots ----------
    const frameOf = (r, t) => { const c = r.clip, len = c.n / c.fps, rate = clamp(len / Math.max(0.5, r.end - r.from), 0.75, 1), i = Math.max(0, Math.floor((t - r.from) * rate * c.fps + 0.001)), m = Math.max(1, c.n - 1), k = i % (2 * m); return Math.min(c.n - 1, k > m ? 2 * m - k : k); }; // a clip shorter than its shot slows a little, then goes back and forth
    function fetchFrame(r, i) { if (i >= r.clip.n) return null; let f = r.frames.get(i); if (!f) { const im = new Image(); f = { im, ok: false }; im.src = `/media/clip/${r.clip.id}/${String(i + 1).padStart(4, "0")}.jpg`; f.wait = im.decode().then(() => { f.ok = true; }, () => {}); r.frames.set(i, f); if (r.frames.size > 80) for (const k of r.frames.keys()) { if (r.frames.size <= 60) break; if (Math.abs(k - i) > 30) r.frames.delete(k); } } return f; }
    const drawFrame = (r, i, f) => { if (r.at !== i && f && f.ok) { r.cv.getContext("2d").drawImage(f.im, 0, 0, 1020, 867); r.at = i; } r.cv.style.visibility = r.at < 0 ? "hidden" : "visible"; };
    const CAM = { in: [1.02, 1.16, 0, 0], out: [1.16, 1.02, 0, 0], left: [1.08, 1.08, 110, -110], right: [1.08, 1.08, -110, 110], still: [1.03, 1.05, 0, 0], shake: [1.08, 1.12, 0, 0] };
    function paintShots(it, prev, t) {
      const now = it.shot, was = prev && prev.shot, lt = t - it.start;
      for (const r of shots) {
        const k = r === now ? (r.from < it.start - 0.001 || !prev ? 1 : clamp(lt / 0.32)) : r === was ? (now ? (lt < 0.34 ? 1 : 0) : 1 - clamp(lt / 0.32)) : 0; show(r.el, k); show(r.bg, k); if (!k) continue; r.el.style.zIndex = r === now ? 1 : 0;
        const c = CAM[r.s.cam] || CAM.in, q = clamp((t - r.from) / Math.max(2, r.end - r.from)), e = mix(q, io(q), 0.5), T = t - r.from, sh = r.s.cam === "shake" ? Math.exp(-T * 2.2) * 13 : 0, punch = 1 + 0.05 * Math.exp(-T * 7);
        if (r.art) { r.im.style.transform = `translate(${(mix(c[2], c[3], e) * 0.3 + Math.sin(T * 41) * sh * 0.5).toFixed(2)}px,${(Math.cos(T * 37) * sh * 0.5).toFixed(2)}px) scale(${(1 + (mix(c[0], c[1], e) - 1) * (c[2] ? 0.9 : 0.4) + 0.02 * Math.exp(-T * 7) + (sh ? 0.02 : 0)).toFixed(5)})`; r.art.tick(T, r === now ? voiced(it, t) : 0); continue; } // code is drawn sharp at any size; the camera stays gentler so nothing at the edge is lost
        r.im.style.transform = `translate(${(mix(c[2], c[3], e) + Math.sin(T * 41) * sh).toFixed(2)}px,${(Math.sin(T * 0.7) * 3 + Math.cos(T * 37) * sh).toFixed(2)}px) scale(${(mix(c[0], c[1], e) * punch).toFixed(5)})`;
        if (r.clip) { const i = frameOf(r, t); drawFrame(r, i, fetchFrame(r, i)); for (let a = 1; a < 16; a++) fetchFrame(r, frameOf(r, t + a / r.clip.fps)); }
      }
      return now;
    }
    // for the export: the same as seek, but it waits until the clip's picture for this moment is there
    async function frame(t) { seek(t); const r = items[reel.index].shot, p = items[reel.index - 1]; for (const x of [r, p && p.shot]) if (x && x.clip) { const i = frameOf(x, clamp(t, 0, tl.total - 0.001)), f = fetchFrame(x, i); await f.wait; drawFrame(x, i, f); } }

    const bob = (t) => Math.sin(t * 1.5) * 6;
    function seek(t) {
      t = clamp(t, 0, tl.total - 0.001);
      const i = at(t), it = items[i], prev = items[i - 1], b = it.beat, lt = t - it.start, inStory = b.kind === "story";
      const trans = io(lt / 0.55);
      // paper
      const scr = mix(prev ? prev.scroll : it.scroll, it.scroll, io(lt / 0.6)); roll.style.transform = `translateY(${-scr.toFixed(2)}px)`;
      const paperOn = (x) => x && (story ? !!x.line || (x.beat.kind !== "story" && x.beat.kind !== "question" && !(x.beat.kind === "answer" && mcq)) : true);
      if (story) { const k = mix(prev ? +!!paperOn(prev) : 0, +!!paperOn(it), out(lt / 0.5)); paper.style.transform = `translateY(${((1 - k) * 130).toFixed(1)}px) rotate(${(-0.5 - (1 - k) * 2).toFixed(2)}deg)`; show(paper, clamp(k * 1.4)); }
      for (const L of lines) {
        const p = L.it.i > i ? 0 : L.it.i < i ? 1 : clamp((t - L.it.writeAt) / L.it.writeDur), tail = L.it.i < i ? 1 : L.it.i > i ? 0 : clamp((t - L.it.writeAt - L.it.writeDur) / 0.35);
        if (L._p !== p) {
          L._p = p; show(L.tx, p > 0 ? 1 : 0);
          if (p >= 1) L.tx.style.clipPath = "none";
          else { const n = Math.max(1, Math.round(L.h / G)), q = p * n, r = Math.floor(q), f = q - r, hh = L.h / n, x = -24 + (L.w + 48) * f; L.tx.style.clipPath = `polygon(-24px -30px,${L.w + 24}px -30px,${L.w + 24}px ${(r * hh).toFixed(1)}px,${x.toFixed(1)}px ${(r * hh).toFixed(1)}px,${x.toFixed(1)}px ${((r + 1) * hh + (r + 1 >= n ? 30 : 0)).toFixed(1)}px,-24px ${((r + 1) * hh + (r + 1 >= n ? 30 : 0)).toFixed(1)}px)`; if (r === 0) L.tx.style.clipPath = `polygon(-24px -30px,${x.toFixed(1)}px -30px,${x.toFixed(1)}px ${(hh + (n === 1 ? 30 : 0)).toFixed(1)}px,-24px ${(hh + (n === 1 ? 30 : 0)).toFixed(1)}px)`; }
        }
        if (L._q !== tail) { L._q = tail; if (L.tag) { show(L.tag, tail > 0 ? 1 : 0); L.tag.style.transform = `scale(${back(tail).toFixed(3)}) rotate(${((1 - tail) * -6).toFixed(2)}deg)`; } if (L.bx) { L.bx.style.opacity = tail; L.bx.style.transform = `scale(${mix(1.12, 1, out(tail)).toFixed(3)})`; } }
      }
      for (const [, ms] of markId) for (const m of ms) { const k = m.id === i ? out((lt - 0.1) / 0.5) : 0; const key = "_m" + m.id; if (seek[key] !== k) { seek[key] = k; stage.querySelectorAll(".mk-" + m.id).forEach((e) => e.style.setProperty("--p", (k * 100).toFixed(1) + "%")); } }
      const ansAt = items.find((x) => x.beat.kind === "answer"), ak = ansAt ? clamp((t - ansAt.start - 0.5) / 0.5) : 0;
      qcards.forEach((q) => markAnswer(q, ak));
      if (pageCard) { const k = back((t - 0.1) / 0.6); pageCard.style.transform = `rotate(${(-0.6 - (1 - k) * 3).toFixed(2)}deg) scale(${mix(0.86, 1, k).toFixed(3)})`; pageCard.style.opacity = clamp(t / 0.3); }
      if (qpop) { const on = (x) => (x && (x.beat.kind === "question" || (x.beat.kind === "answer" && mcq)) ? 1 : 0), k = mix(on(prev), on(it), clamp(lt / 0.4)); show(qpop, clamp(k * 1.5)); qpop.style.transform = `translateY(${((1 - out(k)) * 90).toFixed(1)}px) rotate(${(-0.5 + (1 - k) * 1.5).toFixed(2)}deg)`; }

      // scene
      let ch = null;
      if (story) {
        const lowOf = (x) => (x && x.beat.kind === "story" ? LOW : 0), dy = `translateY(${mix(lowOf(prev || it), lowOf(it), trans).toFixed(1)}px)`, grow = mix(zoomOf(prev || it), zoomOf(it), trans); jobs.top.style.transform = jobs.frame.style.transform = `${dy} scale(${grow.toFixed(4)})`;
        for (const [m, e] of [["tense", cold], ["warm", warm]]) { const on = (x) => +!!(x && x.beat.light === m && !x.burst); show(e, mix(on(prev), on(it), clamp(lt / 0.8)) * (m === "warm" ? 0.85 + 0.15 * Math.sin(t * 1.7) : 1)); }
        const sk = it.swapScene ? clamp(lt / (it.how === "whip" ? 0.6 : 0.75)) : 1, e = io(sk), fx = 100 + (it.s.x / 100) * 1020;
        for (const id in scenes) {
          const S = scenes[id], now = it.s.scene === id, was = sk < 1 && prev.s.scene === id, o = now || was ? 1 : 0; let tf = "", clip = "none", op = o;
          if (sk < 1 && o) { if (it.how === "whip") tf = `translateX(${((now ? 1 - e : -e) * 1220).toFixed(1)}px)`; else if (it.how === "lift") tf = `translateY(${((now ? 1 - e : -e) * 870).toFixed(1)}px)`; else if (now && it.how === "door") clip = `inset(0 ${((1 - e) * 50).toFixed(2)}% 0 ${((1 - e) * 50).toFixed(2)}%)`; else if (now && it.how === "iris") clip = `circle(${(e * 1250).toFixed(1)}px at ${fx}px 480px)`; else if (now) { op = e; tf = `scale(${(1.14 - 0.14 * e).toFixed(4)})`; } }
          if (o && !it.burst) { const bz = 1.03 + 0.014 * Math.sin(t * 0.21 + 1), by = -(S.ground - 478.5) * (bz - 1); tf += ` translate(${(-Math.sin(t * 0.22) * 9).toFixed(2)}px,${by.toFixed(2)}px) scale(${bz.toFixed(5)})`; } // what is far away moves less than what is near
          if (S.life) { const k = it.burst ? 0 : now ? e : was ? 1 - e : 0; show(S.life, k); if (k > 0) S.tickLife(t); }
          show(S.el, op); if (o) { if (S._tf !== tf) S.el.style.transform = S._tf = tf; if (S._c !== clip) S.el.style.clipPath = S._c = clip; S.el.style.zIndex = now ? 2 : 1; S.tick(t); }
          if (S.front) { show(S.front, now ? e : was ? 1 - e : 0); if (o) S.tickFront(t); }
          if (S.nearEl) { const k = now ? e : was ? 1 - e : 0; show(S.nearEl, k * 0.92); S.nearK = k; }
          show(bgs[id], now ? e : was ? 1 : 0); if (o) bgs[id].style.zIndex = now ? 2 : 1;
        }
        const A0 = prev ? camAt(prev, prev.end - prev.start + lt) : null, A1 = camAt(it, lt), ck = A0 ? io(lt / 1.15) : 1, C = A1.map((v, n) => (A0 ? mix(A0[n], v, ck) : v)), pan = Math.sin(t * 0.22) * 34 * (it.burst ? 0.4 : 1);
        world.style.transform = `translate(${clamp(C[0] + pan, -(1220 * C[2] - 1120), 100).toFixed(2)}px,${C[1].toFixed(2)}px) scale(${C[2].toFixed(5)})`;
        for (const id in scenes) if (scenes[id].nearEl && scenes[id].nearK > 0) scenes[id].nearEl.style.transform = `translate(${(C[0] * 0.5 + pan * 1.9).toFixed(2)}px,${((1 - scenes[id].nearK) * 130 + Math.sin(t * 0.8) * 3).toFixed(2)}px) rotate(${(Math.sin(t * 0.7) * 0.35).toFixed(3)}deg)`;
        const bk = (x) => (x && x.burst ? 1 : 0), bq = mix(bk(prev), bk(it), clamp(lt / 0.5)), Lq = (x) => (x ? scenes[x.s.scene].light : 0), lq = mix(Lq(prev || it), Lq(it), e) * (1 - bq);
        show(beam, lq * (0.8 + 0.2 * Math.sin(t * 0.6))); if (lq > 0.01) beam.style.transform = `translateX(${(Math.sin(t * 0.17) * 40).toFixed(1)}px) skewX(${(Math.sin(t * 0.23) * 2).toFixed(2)}deg)`;
        show(burst, bq > 0 ? 1 : 0); if (bq > 0) { const r = io(bq); burst.style.clipPath = r >= 1 ? "none" : `circle(${(r * 900).toFixed(1)}px at 610px 470px)`; const own = it.burst ? it : prev; for (const x of items) if (x.lookEl) show(x.lookEl, x === own ? 1 : 0); own.lookTick(t, own === it ? lt : 9); }
        for (const x of items) if (x.big) { const on = x === it ? clamp((lt - 0.2) / 0.55) : x === prev ? 1 - clamp(lt / 0.25) : 0; show(x.big, on > 0 ? (x === it ? 1 : on) : 0); if (on > 0) x.big.style.transform = `translateX(-50%) scale(${((x === it ? back(on) : 1) * (1 + 0.012 * Math.sin(t * 2.4))).toFixed(4)}) rotate(${(x.look.tilt + Math.sin(t * 1.1) * 0.7).toFixed(3)}deg)`; }
        const D = it.burst ? null : dias.find((d) => t >= d.from && t < d.to), dOn = (x) => (x && !x.burst && x.beat.kind !== "story" && dias.some((d) => x.start >= d.from - 0.001 && x.start < d.to) ? 1 : 0), dk = mix(dOn(prev), dOn(it), trans);
        show(dim, dk); show(grid, dk); for (const d of dust) { const k = 0.5 + 0.5 * Math.sin(t * 0.9 + d.p); show(d.e, d.o * k * (1 - dk) * (1 - bq)); d.e.style.transform = `translate(${(((d.x + t * d.v) % 1100) - 40).toFixed(1)}px,${(d.y + Math.sin(t * 0.5 + d.p) * 34).toFixed(1)}px)`; }
        for (const d of dias) { const o = d === D ? dk : 0; show(d.host, o); if (o > 0) d.tick(t); }
        { // the boat, the companion and the close-up of a face
          const on = (f) => mix(prev ? +!!(f(prev) && !prev.burst) : +!!f(it), +!!(f(it) && !it.burst), clamp(lt / 0.45)) * (1 - dk), fl = on((x) => x.s.prop === "boat"), by = bob(t), tilt = Math.sin(t * 1.1) * 0.7;
          if (backEl) { show(backEl, fl); show(hullEl, fl); if (fl > 0) { backTick(t); hullEl.style.transform = `translateY(${by.toFixed(2)}px) rotate(${tilt.toFixed(3)}deg)`; } }
          if (mateEl) {
            const mo = on((x) => x.s.guest), src = it.s.guest ? it : prev && prev.s.guest ? prev : null; show(mateEl, src ? mo : 0);
            if (src && mo > 0) { const img = mate[src.mate], sea = src.s.prop === "boat", h = sea ? 560 : 590, w = (h * img.naturalWidth) / img.naturalHeight / 0.76, W0 = Math.round(w), H0 = Math.round(h), own = src === it && src.beat.kind === "story" && src.beat.guest === "talk", say = own ? voiced(it, t) : 0, a = Math.sin(t * 5.1) * say; if (mateCv.width !== W0 || mateCv.height !== H0) { mateCv.width = W0; mateCv.height = H0; css(mateEl, { width: W0, height: H0 }); }
              paint(mateCv, img, Math.sin(t * 1.15 + 1) * 0.012 + a * 0.014, Math.sin(t * 2.1 + 2) * 0.012); mateEl.style.transform = `translate(${(100 + 0.24 * 1020 - w / 2).toFixed(2)}px,${((sea ? 786 + by : scenes[src.s.scene].ground) - h - Math.abs(a) * 5).toFixed(2)}px) rotate(${(a * 1.1).toFixed(3)}deg)`; } }
        }
        const shot = paintShots(it, prev, t); void shot;
        for (const p of panels) { // slides to the side the hero has left
          const now = it.demo === p, was = !now && prev && prev.demo === p, first = now && t - p.from < lt + 0.001, k = now ? (first ? clamp((lt - 0.25) / 0.5) : 1) : was ? 1 - clamp(lt / 0.22) : 0; show(p.el, clamp(k * 2.5)); if (!k) continue;
          const side = (x) => (x.s.x > 50 ? 74 : 468), a = now ? side(it) : side(prev), px = now && !first && prev ? mix(side(prev), a, io(lt / 0.9)) : a; p.tick(p.el, t - p.from - 0.3);
          p.el.style.transform = `translate(${px.toFixed(1)}px,${(128 + Math.sin(t * 1.3) * 5).toFixed(1)}px) rotate(${((a < 300 ? -1.4 : 1.4) + (1 - k) * 7).toFixed(2)}deg) scale(${(now ? mix(0.5, 1, back(k)) : mix(0.8, 1, k)).toFixed(4)})`;
        }
        if (setEl) { const R = it.set, o = R ? 1 : prev && prev.set ? 1 - clamp(lt / 0.25) : 0; show(setEl, o * (1 - dk)); if (o > 0) { const Q = R || prev.set, P0 = Q.prev; setAct.show(Q.set, t - Q.from, P0 && P0.set, P0 ? P0.end - P0.from : 0, scenes[Q.scene].ground, { say: voiced(it, t), calm: grave, cue: Q.cue }); } }
        if (faceEl) {
          const f = (x) => (x && x.beat.kind === "story" && x.beat.face) || "", src = f(it) ? it : f(prev) ? prev : null, fo = src === it ? clamp(lt / 0.12) : src ? 1 - clamp(lt / 0.2) : 0; show(faceEl, fo);
          if (fo > 0) {
            const m = f(src), ft = t - src.start, z = mix(1.16, 1, back(ft / 0.4)) + ft * 0.012; for (const x of items) if (x.faceLook) show(x.faceLook.el, x === src ? 1 : 0); src.faceLook.tick(t);
            if (faceCv) { const k = FACE[m] || "faceshock", exact = !!raw[k], img = raw[k] || raw[has(k)], h = exact ? 800 : 1750, w = (h * img.naturalWidth) / img.naturalHeight / 0.76, W0 = Math.round(w), H0 = Math.round(h); if (faceCv.width !== W0 || faceCv.height !== H0) { faceCv.width = W0; faceCv.height = H0; } const sh = m === "happy" ? 0 : Math.sin(ft * 38) * 7 * Math.exp(-ft * 2.4); paint(faceCv, img, Math.sin(t * 1.6) * 0.008, Math.sin(t * 2.3) * 0.008); css(faceCv, { left: 510 - w / 2, top: exact ? 76 : 96 }); faceCv.style.transform = `translate(${sh.toFixed(2)}px,${(Math.sin(t * 2.1) * 4).toFixed(2)}px) scale(${z.toFixed(4)})`; faceCv.style.filter = m === "gray" ? "grayscale(1)" : "none"; } } }
        if (hasChar) {
          const afloat = it.s.prop === "boat" && !it.burst; ch = character(it, prev, t, charEl, charCv, afloat ? null : charSh, afloat ? 520 : 610, (x) => 100 + (x / 100) * 1020, afloat ? 776 + bob(t) : scenes[it.s.scene].ground); if (afloat) show(charSh, 0); else
          show(charSh, 0.9 * (1 - dk)); show(charEl, 1 - dk);
          show(inset, dk); if (dk > 0) { const img = pose(it.s.pose), W0 = 300, H0 = Math.round((W0 * 0.76 * img.naturalHeight) / img.naturalWidth); if (insetCv.width !== W0 || insetCv.height !== H0) { insetCv.width = W0; insetCv.height = H0; } const talk = t > it.voiceAt && t < it.voiceAt + it.voiceDur ? Math.sin(t * 6.1) : 0; paint(insetCv, img, Math.sin(t * 1.25) * 0.012 + talk * 0.01, Math.sin(t * 2.3) * 0.014); css(insetCv, { left: -47, top: 22 + talk * 2.4 }); inset.style.transform = `scale(${mix(0.6, 1, back(dk)).toFixed(3)})`; }
          if (brolly) { const um = it.s.prop === "umbrella" && !it.burst && !/^umbrella/.test(has(it.s.pose)); show(brolly, um ? 1 - dk : 0); if (um) { const k = it.s.size; brolly.style.transform = `translate(${(ch.x - 215).toFixed(2)}px,${(ch.top - 128 * k).toFixed(2)}px) rotate(${(Math.sin(t * 1.4) * 1.5 + 4).toFixed(2)}deg)`; } }
        } else { show(charEl, 0); show(charSh, 0); }
      } else { for (const d of dias) d.tick(t); if (pageChar) { const s0 = it.s; ch = character({ ...it, s: { ...s0, x: 50 }, beat: { ...b, move: b.move === "enter" || b.move === "leave" || b.move === "run" ? "talk" : b.move } }, prev && { ...prev, s: { ...prev.s, x: 50 } }, t, pageChar, pageCv, null, 470, () => 880, 1905); show(pageChar, 1); } }

      for (const c of subs) {
        const q = c.it === it ? spoken(it, t) : -1, on = q >= c.from && (q < c.to || (c.last && t < it.end - 0.12)); show(c.el, on ? 1 : 0); if (!on) continue;
        const k = clamp((q - c.from) * it.voiceDur / 0.22); c.el.style.transform = `translateY(${((1 - k) * 22).toFixed(1)}px) scale(${mix(0.94, 1, k).toFixed(3)})`;
        let now = -1; c.ws.forEach((w, n) => { if (q >= w.at) now = n; }); if (q > 1.02) now = -1; c.ws.forEach((w, n) => { const st = n === now ? "now" : ""; if (w.st !== st) { w.st = st; w.e.className = "w " + st; } });
      }
      // captions, bubbles, effects
      for (const c of caps) { const on = c.it.i === i, k = on ? clamp((lt - 0.15) / 0.3) * clamp((it.end - t) / 0.2) : 0; show(c.el, k); if (k) { c.el.style.transform = `translateY(${((1 - out((lt - 0.15) / 0.35)) * 26).toFixed(1)}px)`; const q = c.it.voiceDur ? spoken(c.it, t) : 2; let cur2 = -1; if (q >= 0 && q < 1) c.ws.forEach((w, n) => { if (q >= w.at) cur2 = n; }); c.ws.forEach((w, n) => { const st = q >= 1 || n < cur2 ? "said" : n === cur2 ? "now" : "next"; if (w.st !== st) { w.st = st; w.e.className = "w " + st; } }); } }
      for (const o of over) {
        const on = o.it.i === i;
        if (o.type === "conf") { const T = lt - 0.5, live = on && T > 0 && T < 3.2; show(o.el, live ? clamp((3.2 - T) / 0.6) * clamp((T - 0.03) / 0.12) : 0); if (live) for (const p of o.ps) p.p.style.transform = `translate(${(p.x + Math.cos(p.a) * p.v * (1 - Math.exp(-1.6 * T)) * 0.62).toFixed(1)}px,${((story ? 900 : 1100) + Math.sin(p.a) * p.v * 0.62 * (1 - Math.exp(-1.6 * T)) + 330 * T * T).toFixed(1)}px) rotate(${(T * p.s * 90).toFixed(0)}deg) scaleY(${Math.cos(T * p.s * 2).toFixed(2)})`; continue; }
        const d = o.type === "bubble" ? 0.4 : o.type === "fx" ? 0.6 : o.type === "stick" ? 0.9 : 0.15, k = on ? (o.kept ? 1 : clamp((lt - d) / 0.38)) : 0; show(o.el, k > 0 ? (o.stays ? 1 : clamp((it.end - t) / 0.15)) : 0); if (!k) continue;
        if (o.type === "fx" && b.face) { css(o.el, { left: 810, top: 70 }); o.el.style.transform = `scale(${back(k).toFixed(3)}) translateY(${(Math.sin(t * 3) * 9).toFixed(1)}px)`; } else if (o.type === "fx") { const hx = ch ? ch.x - 100 : (it.s.x / 100) * 1020, hy = ch ? ch.top : 520; const above = !(b.bubble && b.bubble.text); /* over the head, never on the board beside it */ css(o.el, above ? { left: clamp(hx - 52 + (it.s.x > 50 ? 22 : -22), 70, 846), top: Math.max(108, hy - 88) } : { left: clamp(hx + (it.s.x > 50 ? 70 : -190), 70, 840), top: Math.max(14, hy - 30) }); o.el.style.transform = `scale(${back(k).toFixed(3)}) translateY(${(Math.sin(t * 3) * 9).toFixed(1)}px) rotate(${(Math.sin(t * 2.3) * 8).toFixed(1)}deg)`; }
        else o.el.style.transform = `scale(${back(k).toFixed(3)})${o.type === "stick" ? ` rotate(${(-3 + (1 - k) * -8).toFixed(2)}deg)` : o.type === "bubble" ? ` translateY(${(Math.sin(t * 1.7) * 4).toFixed(1)}px)` : ""}`;
      }

      // Ten Ten
      const A = it.a, B = it.b, wp = it.line ? clamp((t - it.writeAt) / it.writeDur) : 0; let p;
      const lead = Math.max(0.35, it.writeAt - it.start + 0.25), g = io(lt / Math.min(0.7, lead + 0.3)), tgt = { x: mix(A.x, B.x, wp), y: mix(A.y, B.y, wp), s: mix(A.s, B.s, wp) };
      p = { x: mix(it.from.x, tgt.x, g), y: mix(it.from.y, tgt.y, g) - Math.sin(g * Math.PI) * Math.min(120, Math.hypot(tgt.x - it.from.x, tgt.y - it.from.y) * 0.16), s: mix(it.from.s, tgt.s, g) };
      const tk = Math.sin((t - it.voiceAt) * 13) * voiced(it, t); let rot = Math.sin(t * 1.3) * 4 + (wp > 0 && wp < 1 ? Math.sin(t * 11) * 3 : 0), hy = Math.sin(t * 1.9) * 7;
      if (A.hero) { hy -= 14; if (b.move === "hop" || b.move === "shock") hy -= Math.abs(Math.sin(lt * 5)) * 90 * Math.exp(-lt * 0.5); if (b.move === "think") rot -= 9; }
      let puff = 0; if (A.hero && !grave && b.move !== "hop" && b.move !== "shock") { const k = ((t + 0.9) % 3.4) / 0.62; if (k < 1) { hy -= Math.sin(k * Math.PI) * 34; puff = Math.sin(k * 2 * Math.PI) * 0.05; } else if (k < 1.5) puff = -Math.sin((k - 1) * 2 * Math.PI) * 0.07; rot += Math.sin(t * 0.8) * 3; } // a small hop now and then, soft when it lands
      if (b.kind === "answer" || b.fx === "party") hy -= Math.abs(Math.sin(lt * 5.2)) * 46 * Math.exp(-lt * 0.9);
      tt.style.transform = `translate(${(p.x - 100).toFixed(2)}px,${(p.y - 100 - (A.hero ? p.s * 0.38 : 0)).toFixed(2)}px) scale(${(p.s / 200).toFixed(4)})`;
      if (brolly && !hasChar) { const um = A.hero && !it.burst && it.s.prop === "umbrella" && !b.face; show(brolly, um ? 1 : 0); if (um) brolly.style.transform = `translate(${(510 + (p.x - 540) / 1.2 - 260).toFixed(2)}px,${(435 + (p.y - 563 - LOW - p.s * 1.38 - 60 + hy) / 1.2).toFixed(2)}px) rotate(${(Math.sin(t * 1.4) * 1.5 + 3).toFixed(2)}deg)`; }
      tt.style.filter = b.kind === "story" && b.face === "gray" ? "grayscale(1)" : ""; if (A.hero && it.s.prop === "boat") hy += bob(t);
      if (story) show(tt, 1 - mix(prev ? +!!(prev.shot && prev.beat.kind === "story") : +!!(it.shot && inStory), +!!(it.shot && inStory), clamp(lt / 0.3))); // a painted shot has its own people
      sp.style.transform = `translateY(${hy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${(1 + tk * 0.035 - puff).toFixed(4)},${(1 - tk * 0.045 + puff).toFixed(4)})`; sp.style.backgroundPosition = blink(t) ? "100% 0" : "0 0"; tsh.style.transform = `scale(${clamp(1 + hy / 160, 0.5, 1.1).toFixed(3)})`;
      if (end) { const k = b.kind === "end" ? clamp(lt / 0.45) : 0; show(end, k); if (k) { const bd = end.querySelector(".bd"), z = back((lt - 0.25) / 0.55); bd.style.transform = `scale(${(lt > 0.25 ? mix(0.6, 1, z) : 0.6).toFixed(3)})`; bd.style.opacity = clamp((lt - 0.25) / 0.2); end.querySelector(".url").style.transform = `scale(${(1 + 0.025 * Math.sin(t * 4)).toFixed(4)})`; } }
      reel.time = t; reel.index = i;
    }
    const reel = { seek, frame, clips: shots.some((r) => r.clip), total: tl.total, items, sounds, story, hasChar, time: 0, index: 0 };
    seek(0);
    return reel;
  }

  root.Reel = { create, timeline, beatsOf, rich, estimate, POSES, MOVES, FX, isWrite, plainLen, safeUrl, formula };
})(window);
