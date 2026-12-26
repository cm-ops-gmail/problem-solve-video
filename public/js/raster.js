/* Photographs the player inside the browser: the page as it stands -> an SVG picture -> a canvas.
 * Everything it needs (fonts, pictures, styles) is packed into the picture, because such a picture may not load anything itself.
 * const cam = await Raster.camera(win, el, w, h);  await cam.shoot(ctx) */
(function (root) {
  "use strict";
  const data = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  const files = new Map(), SVG = "http://www.w3.org/2000/svg", XL = "http://www.w3.org/1999/xlink", PNG0 = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  const pack = (u) => { if (!u || u.startsWith("data:")) return Promise.resolve(u); if (!files.has(u)) files.set(u, fetch(u).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return r.blob(); }).then(data).catch((e) => { files.delete(u); console.warn(e); return PNG0; })); return files.get(u); };
  async function packed(css, base) { const l = [...new Set([...css.matchAll(/url\(\s*(["']?)(?!data:|#)([^"')]+)\1\s*\)/g)].map((m) => m[2]))], m = new Map(await Promise.all(l.map(async (u) => [u, await pack(new URL(u, base).href)]))); return css.replace(/url\(\s*(["']?)(?!data:|#)([^"')]+)\1\s*\)/g, (_, q, u) => `url("${m.get(u)}")`); }
  // the styles of the page; of the fonts only the files that were really used
  async function styles(win) {
    const used = new Set([...win.document.fonts].filter((f) => f.status === "loaded").map((f) => [f.family.replace(/["']/g, ""), f.weight, f.style, f.unicodeRange].join("|").toLowerCase())), faces = [], rules = [];
    for (const s of win.document.styleSheets) for (const r of s.cssRules) { const base = s.href || win.location.href;
      if (r.type === 5) { const g = (k) => r.style.getPropertyValue(k).replace(/["']/g, "").trim(), rg = g("unicode-range"), hit = [...used].some((u) => { const [f, w, st, ur] = u.split("|"); return f === g("font-family").toLowerCase() && w === (g("font-weight") || "400").replace("normal", "400").replace("bold", "700") && st === (g("font-style") || "normal") && (!rg || ur.replace(/\s/g, "") === rg.toLowerCase().replace(/\s/g, "")); }); if (hit) { const src = r.style.getPropertyValue("src"), w2 = /url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/.exec(src); faces.push(await packed(w2 ? r.cssText.replace(/src:[^;]*;/, `src: url("${w2[1]}") format("woff2");`) : r.cssText, base)); } }
      else if (!/^\.katex/.test(r.selectorText || "") || win.document.querySelector(r.selectorText)) rules.push(await packed(r.cssText, base)); } // formulas never change: styles of signs that do not occur are left out
    const names = faces.map((f) => { const g = (k) => ((new RegExp(k + ":\\s*([^;]+);").exec(f) || [])[1] || "").replace(/"/g, "'"), r = /U\+0*([0-9a-f]+)/i.exec(g("unicode-range")); return [g("font-family"), g("font-weight") || "400", g("font-style") || "normal", r && parseInt(r[1], 16) > 0x900 ? "ক" : "A"]; });
    return { faces: faces.join("\n"), rules: rules.join("\n"), names, words: faces.filter((f) => /Baloo|Noto Sans/.test(f.slice(0, 120))).join("\n") };
  }
  // big parts that never change (fonts, pictures) stand in the text as a short word and are put in, already encoded, at the very end
  const E = encodeURIComponent, parts = [], known = new Map(); // deep: the part lies in a picture inside the picture, so it is encoded twice
  const token = (v, deep) => { const k = (deep ? 1 : 0) + v; if (!known.has(k)) { known.set(k, `Qz${parts.length}zQ`); parts.push(deep ? E(E(v)) : E(v)); } return known.get(k); }, fill = (t) => t.replace(/Qz(\d+)zQ/g, (_, i) => parts[i]);
  const clock = (v) => { const m = /^\s*(-?[\d.]+)(ms|s)?\s*$/.exec(v || "0s"); return m ? +m[1] / (m[2] === "ms" ? 1000 : 1) : 0; }, xs = new XMLSerializer();
  async function camera(win, el, w, h) {
    const css = await styles(win), head = `<svg xmlns="${SVG}" width="${w}" height="${h + 30}" viewBox="0 0 ${w} ${h + 30}">${css.names.map(([f, wt, st, ch], i) => `<text x="${4 + i * 30}" y="${h + 25}" font-size="24" fill="#000" font-family="${f}" font-weight="${wt}" font-style="${st}">${ch}</text>`).join("")}<foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;width:${w}px;height:${h}px;overflow:hidden"><style>${(css.faces + css.rules).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</style>`, tail = E(`</div></foreignObject></svg>`), front = "data:image/svg+xml;charset=utf-8," + E(head);
    const img = new Image(), strip = document.createElement("canvas"), n = css.names.length; strip.width = Math.max(1, n * 30 + 4); strip.height = 30; const sg = strip.getContext("2d", { willReadFrequently: true }); let last = ""; const inert = document.implementation.createHTMLDocument(""); // a copy in here loads and runs nothing
    // a drawn scene lives in its own document, so its names and styles meet nobody else's; its movements start "that long ago"
    async function scene(sr) {
      const box = inert.createElement("div"); box.style.cssText = "all:initial;display:block;position:absolute;left:0;top:0;width:1020px;height:867px;overflow:hidden";
      for (const s of sr.childNodes) { if (s.localName === "div" && s.shadowRoot) box.append(...(await scene(s.shadowRoot)).childNodes); if (s.localName !== "svg") continue;
        const t = s.getCurrentTime(), c = inert.importNode(s, true); c.setAttribute("xmlns", SVG); c.setAttribute("width", 1020); c.setAttribute("height", 867);
        for (const a of c.querySelectorAll("animate,animateTransform,animateMotion,set")) { a.setAttribute("begin", (clock(a.getAttribute("begin")) - t).toFixed(4) + "s"); if (a.hasAttribute("end")) a.setAttribute("end", (clock(a.getAttribute("end")) - t).toFixed(4) + "s"); }
        const A = [...s.querySelectorAll("*")], B = [...c.querySelectorAll("*")];
        for (const an of sr.getAnimations()) { const i = A.indexOf(an.effect && an.effect.target); if (i < 0 || !an.animationName) continue; const cs = win.getComputedStyle(A[i]), n = cs.animationName.split(",").map((x) => x.trim()), dl = cs.animationDelay.split(",").map(clock); B[i].style.animationDelay = n.map((_, k) => (dl[k % dl.length] - t).toFixed(4) + "s").join(","); B[i].style.animationPlayState = "paused"; }
        for (const i of c.querySelectorAll("image")) { const u = i.getAttribute("href") || i.getAttributeNS(XL, "href"); if (u) i.setAttribute("href", token(await pack(new URL(u, win.location.href).href), 1)); }
        const st = inert.createElementNS(SVG, "style"); st.textContent = (c.querySelector("text") ? token(css.words, 1) : "") + "text{font-family:'Baloo Da 2','Noto Sans Bengali',sans-serif}[data-mouth]{transform-box:fill-box;transform-origin:center}"; c.prepend(st);
        const im = inert.createElement("img"); im.style.cssText = "all:initial;display:block;position:absolute;left:0;top:0;width:1020px;height:867px"; im.setAttribute("src", "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xs.serializeToString(c))); box.append(im); }
      return box;
    }
    async function copy(n) { // what cannot be seen is left out: the picture stays small
      if (n.nodeType === 3) return inert.createTextNode(n.data); if (n.nodeType !== 1 || /^(script|style)$/.test(n.localName)) return null;
      const st = n.style; if (st && (st.display === "none" || st.opacity === "0" || st.visibility === "hidden" && !n.querySelector('[style*="visible"]'))) { if (st.display === "none" || /absolute/.test(win.getComputedStyle(n).position)) return null; }
      const c = inert.importNode(n, false); c.removeAttribute("contenteditable"); if (n.shadowRoot) { c.append(await scene(n.shadowRoot)); return c; }
      if (n.localName === "canvas") { const im = inert.createElement("img"); im.className = n.className; im.style.cssText = st.cssText; im.setAttribute("src", n.toDataURL()); return im; }
      if (n.localName === "img") c.setAttribute("src", token(await pack(n.currentSrc || n.src))); else if (n.localName === "image") { const u = n.getAttribute("href") || n.getAttributeNS(XL, "href"); if (u && u[0] !== "#") { c.removeAttributeNS(XL, "href"); c.setAttribute("href", token(await pack(new URL(u, win.location.href).href))); } }
      const s = c.getAttribute("style"); if (s && /url\((?!["']?(data:|#))/.test(s)) c.setAttribute("style", await packed(s, win.location.href));
      for (const k of n.childNodes) { const x = await copy(k); if (x) c.append(x); } return c;
    }
    // a letter of every font stands below the picture: while one is missing, that font is not ready yet
    async function inked() { for (let a = 0; n && a < 60; a++) { sg.clearRect(0, 0, strip.width, 30); sg.drawImage(img, 0, h, strip.width, 30, 0, 0, strip.width, 30); const d = sg.getImageData(0, 0, strip.width, 30).data; let miss = 0; for (let k = 0; k < n; k++) { let ink = 0; for (let y = 0; y < 30 && !ink; y++) for (let x = 4 + k * 30; x < 30 + k * 30; x++) if (d[(y * strip.width + x) * 4 + 3] > 60) { ink = 1; break; } if (!ink) miss++; } if (!miss) return; await new Promise((ok) => setTimeout(ok, 40)); img.src = img.src; await img.decode(); } throw new Error("ফন্ট তৈরি হয়নি। পেজটা রিফ্রেশ করে আবার চেষ্টা করো।"); }
    async function shoot(ctx) { // returns false when nothing has changed since the last picture
      const t = xs.serializeToString(await copy(el)); if (t === last) return false; last = t;
      img.src = front + fill(E(t)) + tail; await img.decode(); await inked(); ctx.drawImage(img, 0, 0, w, h, 0, 0, w, h); return true;
    }
    return { shoot, get size() { return head.length + last.length; } };
  }
  root.Raster = { camera, pack };
})(window);
