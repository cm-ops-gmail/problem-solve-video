/* School maths, done with plain code: pasted formulas are kept, typed ones are set properly,
 * and each step of a solution is worked out so the video can say what happened in it.
 *   fromHtml(html)      what Word or a web page puts on the clipboard -> text with $…$ formulas
 *   inline(line)        maths typed as plain text (১/৬৪, √৬৪, x²) -> $…$
 *   mend(problem)       puts back fractions and roots that a plain copy lost, only where the numbers prove it
 *   same(a, b)          are two formulas equal? true, false, or null when it cannot tell
 *   why(a, b)           what was done between a and b
 *   move(l1, r1, l2, r2) what was done to both sides of an equation */
(function (root) {
  "use strict";
  const BN = "০১২৩৪৫৬৭৮৯", latin = (s) => String(s).replace(/[০-৯]/g, (c) => BN.indexOf(c)), bangla = (s) => String(s).replace(/\d/g, (c) => BN[c]);
  const FN = "sin|cos|tan|sec|cosec|csc|cot|log|ln";

  // ---------- clipboard ----------
  const SYM = { "×": "\\times ", "÷": "\\div ", "±": "\\pm ", "·": "\\cdot ", "⋅": "\\cdot ", "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ", "≈": "\\approx ", "°": "^{\\circ}", "∘": "\\circ ", "−": "-", "–": "-", "θ": "\\theta ", "π": "\\pi ", "α": "\\alpha ", "β": "\\beta ", "γ": "\\gamma ", "Δ": "\\Delta ", "λ": "\\lambda ", "μ": "\\mu ", "ω": "\\omega ", "ρ": "\\rho ", "φ": "\\phi ", "σ": "\\sigma ", "∞": "\\infty ", "∴": "\\therefore ", "∵": "\\because ", "⇒": "\\Rightarrow ", "→": "\\to ", "∠": "\\angle ", "△": "\\triangle ", "%": "\\%", "∈": "\\in ", "∪": "\\cup ", "∩": "\\cap ", "∑": "\\sum ", "∫": "\\int ", "{": "\\{", "}": "\\}", "\u2061": "", "\u2062": "", "\u2063": "" };
  const sym = (s) => { const t = s.replace(/\s+/g, " "); return new RegExp(`^(?:${FN}|lim|max|min)$`).test(t.trim()) ? "\\" + t.trim() + " " : /[\u0980-\u09e5]/.test(t) ? `\\text{${t}}` : [...t].map((c) => (c in SYM ? SYM[c] : c)).join(""); };
  const tagOf = (e) => (e.nodeType === 1 ? e.nodeName.toLowerCase() : ""), kids = (e) => [...e.childNodes];
  const one = (s) => (/^(?:[^\\{}^_]|\\[a-zA-Z]+\s*|\\frac\{.*\}|\\sqrt\{.*\})$/.test(s.trim()) && !/^\\frac/.test(s.trim()) ? s.trim() : `{${s}}`);
  const CASE = Object.fromEntries("oMath oMathPara r t f fPr type num den rad radPr degHide deg e sSup sSub sSubSup sPre sup sub d dPr begChr endChr sepChr nary naryPr chr limLoc subHide supHide func fName acc accPr bar barPr pos borderBox box groupChr groupChrPr limLow limUpp lim m mr mPr eqArr phant phantPr show rPr sty nor ctrlPr sSupPr sSubPr sSubSupPr sPrePr funcPr eqArrPr boxPr borderBoxPr limLowPr limUppPr oMathParaPr jc".split(" ").map((x) => [x.toLowerCase(), x]));
  function word(e) { // the clipboard's HTML spelling of an equation -> the equation as a Word file holds it
    if (!root.MCQParser || !root.MCQParser.tex) return ""; const NS = "http://schemas.openxmlformats.org/officeDocument/2006/math", doc = document.implementation.createDocument(NS, "m:oMath", null);
    const copy = (from, to) => { for (const c of from.childNodes) { if (c.nodeType === 3) { const t = c.data.replace(/[\r\n]+/g, " "); if (!t.trim() && to.localName !== "r") continue; if (to.localName === "r" || t.trim()) { const r = to.localName === "r" ? to : to.appendChild(doc.createElementNS(NS, "m:r")), x = doc.createElementNS(NS, "m:t"); x.textContent = t; r.appendChild(x); } } else if (c.nodeType === 1) { const n = c.nodeName.toLowerCase(); if (!n.startsWith("m:")) { copy(c, to); continue; } const k = CASE[n.slice(2)]; if (!k) { copy(c, to); continue; } if (k === "r" && to.localName === "r") { copy(c, to); continue; } const x = doc.createElementNS(NS, "m:" + k); if (c.hasAttribute("m:val")) x.setAttributeNS(NS, "m:val", c.getAttribute("m:val")); to.appendChild(x); copy(c, x); } } };
    copy(e, doc.documentElement); return root.MCQParser.tex(doc.documentElement, false);
  }
  function omml(e) { // the formulas inside Word's own HTML
    if (e.nodeType === 3) return sym(e.data.replace(/[\r\n]+/g, " ").replace(/^\s+$/, "")); if (e.nodeType !== 1) return "";
    const t = tagOf(e).replace(/^m:/, ""), all = (n) => kids(n).map(omml).join(""), kid = (n) => { const find = (x) => { for (const c of x.children) { const u = tagOf(c); if (u === "m:" + n) return c; if (!u.startsWith("m:")) { const f = find(c); if (f) return f; } } return null; }; return find(e); };
    const part = (n) => { const k = kid(n); return k ? all(k).trim() : ""; }, prop = (p, n) => { const a = kid(p), b = a && a.getElementsByTagName("m:" + n)[0]; return b ? b.getAttribute("m:val") ?? "" : null; };
    if (/pr$/.test(t) && tagOf(e).startsWith("m:")) return "";
    if (t === "f") return prop("fpr", "type") === "lin" ? `${part("num")}/${part("den")}` : `\\frac{${part("num")}}{${part("den")}}`;
    if (t === "rad") { const d = part("deg"); return d ? `\\sqrt[${d}]{${part("e")}}` : `\\sqrt{${part("e")}}`; }
    if (t === "ssup") return `${one(part("e"))}^{${part("sup")}}`; if (t === "ssub") return `${one(part("e"))}_{${part("sub")}}`; if (t === "ssubsup") return `${one(part("e"))}_{${part("sub")}}^{${part("sup")}}`;
    if (t === "d") { const b = prop("dpr", "begchr") ?? "(", c = prop("dpr", "endchr") ?? ")", dl = (x) => (x === "" ? "." : /[{}]/.test(x) ? "\\" + x : x); return `\\left${dl(b)}${[...e.getElementsByTagName("m:e")].filter((x) => { let p = x.parentElement; while (p && !tagOf(p).startsWith("m:")) p = p.parentElement; return p === e; }).map(all).join(",")}\\right${dl(c)}`; }
    if (t === "func") return `${part("fname")} ${part("e")}`; if (t === "bar") return `\\overline{${part("e")}}`;
    if (t === "nary") { const c = prop("narypr", "chr"); return `${c === null ? "\\int " : sym(c)}${part("sub") ? `_{${part("sub")}}` : ""}${part("sup") ? `^{${part("sup")}}` : ""}${part("e")}`; }
    return all(e);
  }
  function mathml(e) {
    if (e.nodeType === 3) return e.data.trim() ? sym(e.data.trim()) : ""; if (e.nodeType !== 1) return "";
    const note = tagOf(e) === "math" && e.querySelector('annotation[encoding*="tex" i]'); if (note) return note.textContent.replace(/^\s*\{\\displaystyle([\s\S]*)\}\s*$/, "$1").trim();
    const t = tagOf(e).replace(/^.*:/, ""), k = [...e.children].map(mathml), all = kids(e).map(mathml).join("");
    return t === "mfrac" ? `\\frac{${k[0]}}{${k[1]}}` : t === "msqrt" ? `\\sqrt{${all}}` : t === "mroot" ? `\\sqrt[${k[1]}]{${k[0]}}` : t === "msup" ? `${one(k[0])}^{${k[1]}}` : t === "msub" ? `${one(k[0])}_{${k[1]}}` : t === "msubsup" ? `${one(k[0])}_{${k[1]}}^{${k[2]}}` : t === "mover" ? `\\overset{${k[1]}}{${k[0]}}` : t === "munder" ? `\\underset{${k[1]}}{${k[0]}}` : t === "mtable" ? `\\begin{matrix}${k.join("\\\\ ")}\\end{matrix}` : t === "mtr" ? k.join(" & ") : t === "mmultiscripts" ? `{}_{${k[2] || ""}}^{${k[3] || ""}}${one(k[0] || "")}` : t === "munderover" ? `${k[0]}_{${k[1]}}^{${k[2]}}` : t === "mfenced" ? `\\left(${k.join(",")}\\right)` : t === "mtext" ? `\\text{${e.textContent}}` : /^annotation/.test(t) ? "" : all;
  }
  function fromHtml(html) {
    const src = String(html || "").replace(/<!--\[if gte msEquation \d+\]>([\s\S]*?)<!\[endif\]-->/gi, "$1").replace(/<!\[if !msEquation\]>[\s\S]*?<!\[endif\]>/gi, "").replace(/<(m:[\w]+)([^<>]*?)\/>/gi, "<$1$2></$1>");
    const doc = new DOMParser().parseFromString(src, "text/html"); let lost = 0, found = 0; const set = (t) => { t = t.replace(/\s+/g, " ").trim(); if (!t) return ""; found++; return `$${t}$`; };
    const walk = (e, pre) => {
      if (e.nodeType === 3) return pre ? e.data : e.data.replace(/\s+/g, " "); if (e.nodeType !== 1) return ""; const t = tagOf(e), c = e.classList;
      if (/^(style|script|head|title|button|o:p|xml)$/.test(t)) return t === "o:p" ? e.textContent.replace(/\s+/g, " ") : "";
      if (t === "m:omath") { let x = ""; try { x = word(e); } catch (err) { console.warn(err); } return set(x || omml(e)); } if (t === "math") return set(mathml(e));
      if (c.contains("katex") || t === "mjx-container" || c.contains("mwe-math-element")) { const m = e.querySelector("math"); if (m) return set(mathml(m)); }
      if (t === "img") { const a = (e.getAttribute("alt") || "").trim(); if (/\\[a-z]+|\^|_/.test(a)) return set(a.replace(/^\{\\displaystyle([\s\S]*)\}$/, "$1")); const w = +e.getAttribute("width") || 0, h = +e.getAttribute("height") || 0; if (h && h < 90 && w < 500) lost++; return ""; }
      if (t === "br") return "\n"; const s = kids(e).map((x) => walk(x, pre || t === "pre")).join("");
      if ((t === "sup" || t === "sub") && s.trim() && !/[\u0980-\u09e5]/.test(s)) return `\u0001${t === "sup" ? "^" : "_"}{${s.trim()}}\u0002`;
      if (t === "tr") { const c = [...e.children].map((x) => walk(x).replace(/\s+/g, " ").trim()); return c.filter(Boolean).length > 1 && c.length < 6 && c.join("").length < 420 ? `\n| ${c.map((x) => x || " ").join(" | ")} |\n` : `\n${c.join(" ").trim()}\n`; }
      if (t === "li") return `\n${/^[•০-৯\d(]/.test(s.trim()) ? "" : "• "}${s.trim()}\n`;
      return /^(p|div|li|h\d|tr|section|article|blockquote|ul|ol|table)$/.test(t) ? `\n${s.trim()}\n` : t === "td" || t === "th" ? s.trim() + " " : s;
    };
    // x<sup>2</sup>: the letter or number before it belongs to the formula
    const text = walk(doc.body).replace(/([A-Za-z০-৯\d)\]]*)((?:\u0001[^\u0002]*\u0002)+)/g, (_, b, p) => { found++; return `$${b || "{}"}${p.replace(/[\u0001\u0002]/g, "")}$`; });
    return { text: text.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").trim(), found, lost };
  }

  // ---------- typed maths ----------
  const SUP = { "⁰": 0, "¹": 1, "²": 2, "³": 3, "⁴": 4, "⁵": 5, "⁶": 6, "⁷": 7, "⁸": 8, "⁹": 9, "⁻": "-", "⁺": "+", "ⁿ": "n" };
  const bare = (s) => (/^\([^()]*\)$/.test(s) ? s.slice(1, -1) : s);
  function totex(s) {
    if (/\\[a-z]/i.test(s)) return s; let i = 0, out = []; const n = s.length;
    const atom = () => {
      let m; const r = s.slice(i); let a;
      if ((m = /^[\d০-৯]+(?:,[\d০-৯]{2,3})*(?:\.[\d০-৯]+)?/.exec(r))) { i += m[0].length; a = m[0].replace(/,/g, "{,}"); }
      else if ((m = new RegExp(`^(?:${FN})(?![a-z])`).exec(r))) { i += m[0].length; a = (m[0] === "cosec" ? "\\operatorname{cosec}" : "\\" + m[0]) + " "; }
      else if ((m = /^[√∛]\s*/.exec(r))) { i += m[0].length; const b = atom(); if (b === null) return "\\surd "; return `\\sqrt${m[0][0] === "∛" ? "[3]" : ""}{${bare(b)}}`; }
      else if (r[0] === "(") { let d = 0, j = i; for (; j < n; j++) { if (s[j] === "(") d++; if (s[j] === ")" && !--d) break; } if (j >= n) return null; const x = totex(s.slice(i + 1, j)); i = j + 1; a = `(${x})`; }
      else if (/^[A-Za-zα-ωΔ]/.test(r)) { i++; a = SYM[r[0]] || r[0]; } else return null;
      for (;;) {
        const q = s.slice(i); if ((m = /^[⁰¹²³⁴-⁹⁻⁺ⁿ]+/.exec(q))) { i += m[0].length; a += `^{${[...m[0]].map((c) => SUP[c]).join("")}}`; }
        else if (q[0] === "^" || q[0] === "_") { const k = q[0]; i++; if (s[i] === "{") { const j = s.indexOf("}", i); if (j < 0) return a; a += k + s.slice(i, j + 1); i = j + 1; } else { const neg = s[i] === "-" ? (i++, "-") : "", b = atom(); if (b === null) return a; a += `${k}{${neg}${bare(b)}}`; } }
        else if (q[0] === "°") { i++; a += "^{\\circ}"; } else return a;
      }
    };
    while (i < n) {
      const at = i, a = atom();
      if (a !== null) { const p = out[out.length - 1]; if (p && p.a && p.end === at) { p.t += a; p.end = i; } else out.push({ a: 1, t: a, end: i, slash: 0 }); continue; }
      i = at; const c = s[i++];
      if (c === "/" && out.length && out[out.length - 1].a) { while (s[i] === " ") i++; const st = i, b = atom(); if (b !== null) { const p = out[out.length - 1]; p.t = `\\frac{${bare(p.t)}}{${bare(b)}}`; p.end = i; continue; } i = st; }
      if (c !== " " || !(out.length && !out[out.length - 1].a)) out.push({ t: c === "*" ? "\\times " : SYM[c] || c });
      while (c === " " && s[i] === " ") i++; if (out.length > 1 && /[/]/.test(s[i] || "") && c === " ") out.pop();
    }
    return out.map((x) => x.t).join("").replace(/\s+/g, " ").trim();
  }
  const RUN = /[0-9০-৯A-Za-zα-ωΔ√∛⁰¹²³⁴-⁹⁻⁺ⁿ+\-−–×÷*^=<>≤≥≠≈%°(){}_.,/ ]+/g, STOP = /^(?:is|if|of|to|in|at|or|by|we|so|be|an|as|it|on|no|do|km|cm|mm|kg|ms|gm|Hz|kW|pH)$/;
  const OPER = /[=√∛⁰¹²³⁴-⁹ⁿ^×÷≤≥≠≈]|[\d০-৯a-z)]\s*[+*<>]\s*[\d০-৯a-z(]|[\d০-৯)]\s*\/\s*[\d০-৯(]|\b[a-z]\/[a-z\d]\b|[a-z)]\s+[-−–]\s+[\d০-৯a-z(]/i, UNIT = /^\s*[\d০-৯.,]*\s*(?:m|km|cm|N|J|C|W|g|V|mol|kg)\s*\/\s*(?:s|h|m|C|kg|L|A)[²2³]?\s*$/;
  function typst(s) {
    const args = (at) => { let d = 0, a = [""], i = at; for (; i < s.length; i++) { const c = s[i]; if (/[([{]/.test(c)) { if (d++) a[a.length - 1] += c; } else if (/[)\]}]/.test(c)) { if (!--d) break; a[a.length - 1] += c; } else if (c === "," && d === 1) a.push(""); else a[a.length - 1] += c; } return [a.map((x) => x.trim()), i + 1]; };
    let m; while ((m = /(?<![\\a-zA-Z])(frac|sqrt|root|vec|arrow|hat|overline|upright|bold|binom|abs)\(/.exec(s))) { const [a, end] = args(m.index + m[1].length), g = a.map(typst), t = { frac: `\\frac{${g[0]}}{${g[1] || ""}}`, sqrt: `\\sqrt{${g[0]}}`, root: `\\sqrt[${g[0]}]{${g[1] || ""}}`, vec: `\\begin{pmatrix}${g.join("\\\\ ")}\\end{pmatrix}`, arrow: `\\vec{${g[0]}}`, hat: `\\hat{${g[0]}}`, overline: `\\overline{${g[0]}}`, upright: `\\mathrm{${g[0]}}`, bold: `\\mathbf{${g[0]}}`, binom: `\\binom{${g[0]}}{${g[1] || ""}}`, abs: `\\left|${g[0]}\\right|` }[m[1]]; s = s.slice(0, m.index) + t + s.slice(end); }
    return s.replace(/([\^_])\(([^()]*)\)/g, "$1{$2}").replace(/"([^"]*)"/g, "\\text{$1}").replace(/(?<![\\a-zA-Z])(times|div|theta|alpha|beta|gamma|delta|lambda|omega|rho|phi|sigma|sin|cos|tan|sec|cot|log|ln|pi|mu|therefore|because|triangle|angle)(?![a-zA-Z])/g, "\\$1 ").replace(/(?<![\\a-zA-Z])dot(?:\.op|\.c)?(?![a-zA-Z])/g, "\\cdot ").replace(/(?<![\\a-zA-Z])approx(?![a-zA-Z])/g, "\\approx ").replace(/(?<![\\a-zA-Z])plus\.minus/g, "\\pm ").replace(/<=(?!>)/g, "\\le ").replace(/>=/g, "\\ge ").replace(/!=/g, "\\ne ").replace(/=>/g, "\\Rightarrow ").replace(/->/g, "\\to ");
  }
  const TYPST = /(?<![\\a-zA-Z])(?:frac|sqrt|root|vec|arrow|overline|upright|binom)\(|(?<![\\a-zA-Z{])(?:times|theta|alpha|beta|div|pi|therefore)(?![a-zA-Z}])/;
  // units after a number stay upright and out of the formula: 5 m/s², 50 N, 10 kg/m³
  const U1 = "(?:kg|km|cm|mm|mol|min|Pa|Hz|kJ|kW|m|g|s|h|N|J|W|V|A|C|K|L|T)", UP = "(?:[²³]|\\^\\{?[23]\\}?|(?<=[ms])[23](?!\\d))?", UM = "(?:⁻[¹²³]|\\^\\{?[-−–][123]\\}?)", TAIL = "(?=\\s*(?:[,।;)]|\\.(?!\\d)|$)|\\s+[\\u0980-\\u09e5])";
  const UNITS = new RegExp(`(?<=[\\d০-৯])\\s*((?:${U1}\\s?)?${U1}${UP}\\s?/\\s?${U1}${UP}(?:\\s?${U1}${UP})?|(?:${U1}\\s?){1,2}${UM})${TAIL}|(?<=[\\d০-৯])\\s+(${U1}[²³]?)${TAIL}`, "g"), upright = (u) => u.replace(/\s*\/\s*/g, "/").replace(/\^\{?[-−–]([123])\}?/g, (_, d) => "⁻" + "¹²³"[d - 1]).replace(/\^\{?([23])\}?/g, (_, d) => "¹²³"[d - 1]).replace(/([ms])([23])$/, (_, a, d) => a + "¹²³"[d - 1]);
  function inline(line) {
    const kept = []; line = String(line || "").split(/(\$[^$]+\$)/).map((p) => (p[0] === "$" && p.length > 2 ? p : p.replace(UNITS, (all, a, b) => b && new RegExp(`[\\d০-৯]\\s*${b}\\s*[-+−–×*/=]`).test(p) ? all : ` ${String.fromCharCode(0xe100 + kept.push(upright(a || b)) - 1)}`))).join("");
    return formulas(line).replace(/ ?([\ue100-\ue1ff])/g, (_, c) => " " + kept[c.charCodeAt(0) - 0xe100]);
  }
  function formulas(line) {
    line = String(line || "").replace(/([\^_])\{([^{}]*)\}\1\{([^{}]*)\}/g, "$1{$2$3}").replace(/\$([^$]+)\$/g, (all, x) => (TYPST.test(x) && !/\\(?:frac|sqrt)/.test(x) ? `$${typst(x.trim())}$` : all)).replace(/(?<=^|[^\w$^{}])(\d{0,2}[A-Z]?[a-z]?\d*)\$(?=[a-zA-Z]\w*[\^_])/g, (all, x, at, s) => ((s.slice(0, at).match(/\$/g) || []).length % 2 || !x ? all : "$" + x));
    let l = String(line || "").replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g, (_, a, b) => `$${(a || b).trim()}$`).replace(/\$\$([^$]+)\$\$/g, "$$$1$$");
    if (!l.includes("$") && /\\(?:frac|sqrt|times|sin|cos|tan|theta)/.test(l) && !/[\u0980-\u09e5]/.test(l)) l = `$${l.trim()}$`;
    l = l.split(/(\$[^$]+\$)/).map((p) => (p[0] === "$" && p.length > 2 ? p : /[=√^]/.test(p) ? p : chem(p))).join("").split(/(\$[^$]+\$)/).map((p) => (p[0] === "$" && p.length > 2 ? p : p.replace(RUN, (run) => run.split(/((?:,\s+)|[A-Za-z]{3,}|\b[A-Za-z]{2}\b)/).reduce((o, w) => { // words end a formula, function names do not
      const word = /^[A-Za-z]{2,}$/.test(w) && !new RegExp(`^(?:${FN})$`).test(w) && (w.length > 2 || STOP.test(w)); const q = o[o.length - 1]; if (word && w.length < 5 && /[=+\-×*]\s*$/.test(q.m || "") && !/[a-z]{3}/.test(run.replace(w, ""))) { q.m += w; return o; } if (word || /^,\s+$/.test(w)) o.push({ w }, { m: "" }); else q.m += w; return o; }, [{ m: "" }]).map((x) => (x.w !== undefined ? x.w : one1(x.m))).join("")))).join("");
    return join(l.split(/(\$[^$]+\$)/).filter(Boolean)).replace(/\\(?:text|mathrm)\{([\d০-৯.,×÷+\-=() ]+)\}/g, (_, x) => x.replace(/×/g, "\\times ").replace(/÷/g, "\\div "));
  }
  // "$a$ = $b$" is one formula, not two
  function join(p) {
    const isM = (x) => x && x[0] === "$" && x.length > 2, o = [];
    for (let i = 0; i < p.length; i++) {
      const q = o[o.length - 1], x = p[i], op = !isM(x) && /^\s*([=+×÷<>≈]|[-−–](?=\s))?\s*$/.exec(x);
      if (op && isM(q) && isM(p[i + 1])) { const a = q.slice(0, -1), b = p[i + 1].slice(1); if (op[1] || /[=+≈]\s*$/.test(a) || /^\s*[=+≈]/.test(b)) { o[o.length - 1] = a + (op[1] ? " " + (SYM[op[1]] || op[1]) + " " : " ") + b; i++; continue; } }
      const lead = !isM(x) && isM(p[i + 1]) && /^([\s\S]*?)([=≈])\s*$/.exec(x); if (lead && !/^\$\s*[=≈]/.test(p[i + 1])) { o.push(lead[1]); p[i + 1] = "$" + (SYM[lead[2]] || lead[2]) + p[i + 1].slice(1); if (!lead[1]) o.pop(); if (!lead[1].trim() && isM(q)) { o.length = o.indexOf(q) + 1; o[o.length - 1] = q.slice(0, -1) + " " + p[i + 1].slice(1); i++; } continue; }
      if (isM(x) && isM(q)) { o[o.length - 1] = q.slice(0, -1) + " " + x.slice(1); continue; } o.push(x);
    }
    return o.join("");
  }
  // chemistry typed flat: H2O, Fe2+, SO4²⁻
  const EL = "H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Kr|Ag|Sn|I|Xe|Ba|Pt|Au|Hg|Pb|U", CHEM = new RegExp(`(?<![A-Za-z\\d$\\\\{_^])(\\d{0,2})((?:(?:${EL})\\d{0,2}|\\((?:(?:${EL})\\d{0,2})+\\)\\d{0,2}){1,7})(\\d?[+](?![\\s]*[\\d(]))?(?![A-Za-z\\d(])`, "g"), PAIR = /^(?:H2|N2|O2|O3|F2|Cl2|Br2|I2|P4|S8)$/;
  const chem = (t) => t.replace(CHEM, (all, co, f, ch) => { const parts = f.match(/[A-Z][a-z]?/g).length; if (!(/\d/.test(f) && (parts > 1 || PAIR.test(f))) && !(ch && !/\d$/.test(f.slice(0, -1)) )) return all; let q = ch || "", g = f; if (ch === "+" && parts === 1 && /\d$/.test(f)) { q = f.match(/\d$/)[0] + "+"; g = f.replace(/\d$/, ""); } return `$${co}\\mathrm{${g.replace(/(\d+)/g, "_{$1}")}}${q ? `^{${q}}` : ""}$`; });
  function one1(run) {
    if (!OPER.test(run) || UNIT.test(run) || /[\d০-৯]+\/[\d০-৯]+\/[\d০-৯]+/.test(run)) return run;
    let a = 0, b = run.length; const num = /^\s*(?:\(?[a-z\d০-৯]{1,2}[).]\s+)(?=\S)/i.exec(run); if (num) a = num[0].length;
    for (let go = 1; go; ) { go = 0; while (a < b && /[\s,.]/.test(run[a])) a++; while (b > a && /[\s,.]/.test(run[b - 1])) b--; const x = run.slice(a, b), d = (x.match(/\(/g) || []).length - (x.match(/\)/g) || []).length; if (d > 0 && x.endsWith("(")) { b--; go = 1; } else if (d < 0 && x.startsWith(")")) { a++; go = 1; } else if (d < 0 && x.endsWith(")")) { b--; go = 1; } else if (d) return run; }
    const x = run.slice(a, b); if (!OPER.test(x) && !/^[=≈]/.test(x)) return run; if (/^[=+\-−–]+$/.test(x)) return run; return `${run.slice(0, a)}$${totex(x)}$${run.slice(b)}`;
  }

  // ---------- reading a formula ----------
  const GREEK = /^\\(theta|alpha|beta|gamma|delta|lambda|mu|omega|rho|phi|sigma|Delta)(?![a-zA-Z])/;
  function parse(tex) {
    const s = String(tex || ""); let i = 0;
    const skip = () => { let m; while ((m = /^(?:\s+|~|\\(?:quad|qquad|left|right|displaystyle|limits|big|Big|,|;|!|:| )(?![a-zA-Z]))/.exec(s.slice(i)))) i += m[0].length; };
    const eat = (re) => { skip(); const m = re.exec(s.slice(i)); if (m) i += m[0].length; return m; }, need = (re) => eat(re) || (() => { throw 0; })();
    const node = (o, a) => ({ ...o, src: s.slice(a, i).trim() }), start = () => { skip(); return i; };
    function group() { need(/^\{/); const a = i, e = expr(); need(/^\}/); return { ...e, src: s.slice(a, i - 1).trim() }; }
    function expr() { const a = start(), t = []; let sg = 1; const f = eat(/^[+\-−]/); if (f && f[0] !== "+") sg = -1; t.push([sg, term()]); for (let m; (m = eat(/^[+\-−]/)); ) t.push([m[0] === "+" ? 1 : -1, term()]); return t.length === 1 && sg === 1 ? t[0][1] : node({ k: "add", t }, a); }
    function term() { const a = start(); let l = null; const f = [factor()]; for (;;) { if (eat(/^(?:\\times|\\cdot|×|⋅|·|\*)/)) f.push(factor()); else if (eat(/^(?:\\div|÷|\/)/)) { const x = f.length === 1 ? f[0] : node({ k: "mul", f: [...f] }, a), y = factor(); f.length = 0; f.push(node({ k: "div", a: x, b: y, line: 1 }, a)); } else { skip(); if (/^[\d০-৯]/.test(s.slice(i)) && f[f.length - 1].k === "num" && !f[f.length - 1].unit) throw 0; if (/^(?:[\d০-৯A-Za-z(π]|\\(?:frac|dfrac|tfrac|sqrt|pi|sin|cos|tan|sec|cot|csc|log|ln|operatorname|text|mathrm|theta|alpha|beta|gamma|delta|lambda|mu|omega|rho|phi|sigma|Delta))/.test(s.slice(i))) { const p = f[f.length - 1], x = factor(); // 2\frac{5}{18}: a mixed number, not a product
          if (p.k === "num" && !p.unit && !p.pi && Number.isInteger(p.v) && x.k === "div" && !x.line && isNum(x.a) && isNum(x.b) && x.a.v < x.b.v) f[f.length - 1] = node({ k: "mix", w: p, a: x.a, b: x.b }, a); else f.push(x); } else break; } } l = f.length === 1 ? f[0] : node({ k: "mul", f }, a); return l; }
    function factor() {
      const a = start(); if (eat(/^[-−]/)) return node({ k: "add", t: [[-1, factor()]] }, a); let m, b;
      if ((m = eat(/^[\d০-৯]+(?:(?:\{,\}|,)[\d০-৯]{2,3})*(?:\.[\d০-৯]+)?/))) b = node({ k: "num", v: +latin(m[0]).replace(/[{},]/g, "") }, a);
      else if (eat(/^\\[dt]?frac/)) { const x = group(), y = group(); b = node({ k: "div", a: x, b: y }, a); }
      else if (eat(/^\\sqrt/)) { let n = 2; if ((m = eat(/^\[\s*([\d০-৯]+)\s*\]/))) n = +latin(m[1]); b = node({ k: "root", n, x: s[i] === "{" || eat(/^(?=\{)/) ? group() : factor() }, a); }
      else if (eat(/^\(/)) { const e = expr(); need(/^\)/); b = node({ ...e, par: 1 }, a); } else if (eat(/^\[/)) { const e = expr(); need(/^\]/); b = node({ ...e, par: 1 }, a); } else if (eat(/^\{/)) { const e = expr(); need(/^\}/); b = node({ ...e }, a); }
      else if ((m = eat(/^\\(?:text|mathrm)\{([^{}]*)\}/))) b = node({ k: "num", v: 1, unit: 1 }, a);
      else if (eat(/^(?:\\pi(?![a-z])|π)/)) b = node({ k: "num", v: Math.PI, pi: 1 }, a);
      else if ((m = eat(/^\\(?:operatorname\{(cosec)\}|(sin|cos|tan|sec|csc|cot|log|ln)(?![a-z]))/))) { let e = null, base = null; if (eat(/^_/)) base = s[i] === "{" ? group() : factor(); if (eat(/^\^/)) e = s[i] === "{" ? group() : factor(); b = { k: "fn", f: m[1] || m[2], x: factor(), base }; b = node(b, a); if (e) b = node({ k: "pow", b, e }, a); return b; }
      else if ((m = eat(GREEK)) || (m = eat(/^[A-Za-z]/))) { let n = m[0]; if ((m = eat(/^_(?:\{([^{}]*)\}|([\da-z০-৯]))/i))) n += "_" + (m[1] || m[2]); b = node({ k: "var", n }, a); } else throw 0;
      for (;;) { if (eat(/^\^\s*\{?\s*\\circ\s*\}?/) || eat(/^°/)) b = node({ k: "deg", x: b }, a); else if (eat(/^\^/)) { const e = s[i] === "{" ? group() : (() => { const q = i, m = need(/^(?:[\d০-৯]|[a-z])/); return node(/[a-z]/.test(m[0]) ? { k: "var", n: m[0] } : { k: "num", v: +latin(m[0]) }, q); })(); b = node({ k: "pow", b, e }, a); } else if (eat(/^(?:\\%|%)/)) b = node({ k: "pct", x: b }, a); else return b; }
    }
    try { const e = expr(); skip(); return i >= s.length ? e : null; } catch { return null; }
  }
  function val(e, env) {
    switch (e.k) {
      case "num": return e.v; case "mix": return e.w.v + e.a.v / e.b.v; case "var": return env[e.n]; case "add": return e.t.reduce((s, [g, x]) => s + g * val(x, env), 0); case "mul": return e.f.reduce((p, x) => p * val(x, env), 1); case "div": return val(e.a, env) / val(e.b, env);
      case "root": { const x = val(e.x, env); return e.n % 2 && x < 0 ? -Math.pow(-x, 1 / e.n) : Math.pow(x, 1 / e.n); } case "pow": return Math.pow(val(e.b, env), val(e.e, env)); case "pct": return val(e.x, env) / 100; case "deg": return (val(e.x, env) * Math.PI) / 180;
      case "fn": { const x = val(e.x, env); return { sin: Math.sin(x), cos: Math.cos(x), tan: Math.tan(x), sec: 1 / Math.cos(x), csc: 1 / Math.sin(x), cosec: 1 / Math.sin(x), cot: 1 / Math.tan(x), ln: Math.log(x), log: Math.log(x) / Math.log(e.base ? val(e.base, env) : 10) }[e.f]; }
    } return NaN;
  }
  function vars(e, o = new Set()) { if (!e || typeof e !== "object") return o; if (e.k === "var") o.add(e.n); for (const k of ["a", "b", "x", "e", "base"]) if (e[k] && typeof e[k] === "object") vars(e[k], o); (e.f && typeof e.f !== "string" ? e.f : []).forEach((x) => vars(x, o)); (e.t || []).forEach(([, x]) => vars(x, o)); return o; }
  const envs = (names) => [0.731, 1.173, 0.417].map((s, j) => Object.fromEntries([...names].sort().map((n, i) => [n, s + 0.137 * (i + 1) * (j + 1) + (i % 3) * 0.219])));
  const near = (a, b, t = 1e-9) => Math.abs(a - b) <= t * Math.max(1e-9, Math.abs(a), Math.abs(b));
  function same(A, B) {
    const a = typeof A === "string" ? parse(A) : A, b = typeof B === "string" ? parse(B) : B; if (!a || !b) return null; const v = vars(a); vars(b, v); let seen = 0;
    for (const e of envs(v)) { const x = val(a, e), y = val(b, e); if (!isFinite(x) || !isFinite(y)) continue; seen++; if (!near(x, y)) { const rough = !v.size && /[.π]|\\pi/.test(a.src + b.src) && near(x, y, 0.012); if (!rough) return false; } } return seen ? true : null;
  }
  const number = (t) => { const e = parse(t); if (!e || vars(e).size) return null; const x = val(e, {}); return isFinite(x) ? x : null; };

  // ---------- what a step does ----------
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), isNum = (e) => e && e.k === "num" && !e.pi && !e.unit, isFrac = (e) => e && e.k === "div" && isNum(e.a) && isNum(e.b), clean = (s) => s.replace(/^\((.*)\)$/, (m, x) => (/^[^()]*$/.test(x) ? x : m));
  const eqSrc = (a, b) => a.replace(/\s|\\left|\\right/g, "") === b.replace(/\s|\\left|\\right/g, "");
  function why(A, B) {
    const a = parse(A), b = parse(B); if (!a || !b || eqSrc(A, B)) return null; const ok = same(a, b), va = vars(a), vb = vars(b), f = /[০-৯]/.test(A + B) ? bangla : String, $ = (t) => `$${t}$`;
    if (!ok) { if (ok === false && va.size && [...vb].every((x) => va.has(x)) && vb.size < va.size) return { kind: "put", tag: "মান বসাই", say: "এখানে জানা মানগুলো বসালাম।" }; return ok === false && !va.size && !vb.size ? { kind: "bad" } : null; }
    const rough = !va.size && !near(val(a, {}), val(b, {})), nums = (l) => l.every((x) => isNum(x) || (x.k === "add" && x.t.length === 1 && isNum(x.t[0][1])));
    if (rough) return { kind: "calc", tag: "প্রায় মান", say: "হিসাব করে প্রায় মানটা নিলাম।" };
    const mixed = (x) => x.k === "mix" || (x.k === "root" && x.x.k === "mix"); if (mixed(a) && !mixed(b)) return { kind: "mix", tag: "অপ্রকৃত ভগ্নাংশ", say: "মিশ্র ভগ্নাংশকে আগে অপ্রকৃত ভগ্নাংশ করে নিলাম।" }; if (b.k === "mix") return { kind: "mix", tag: "মিশ্র ভগ্নাংশ", say: "অপ্রকৃত ভগ্নাংশকে মিশ্র ভগ্নাংশে লিখলাম।" };
    if (a.k === "root") {
      const w = a.n === 3 ? "ঘনমূল" : "বর্গমূল", rep = (m) => Array(a.n).fill(m);
      if (isNum(a.x) && isNum(b)) return { kind: "root", tag: $(`${rep(b.src).join("\\times ")}=${a.x.src}`), say: `কারণ, ${rep(b.src).join(" গুণ ")} সমান $${a.x.src}$। তাই $${a.x.src}$ এর ${w} $${b.src}$।` };
      if (a.x.k === "div") { const sp = `\\frac{\\sqrt${a.n > 2 ? `[${f(a.n)}]` : ""}{${a.x.a.src}}}{\\sqrt${a.n > 2 ? `[${f(a.n)}]` : ""}{${a.x.b.src}}}`; if (b.k === "div" && b.a.k === "root") return { kind: "split", tag: `লব ও হরের আলাদা ${w}`, say: `ভগ্নাংশের ${w} করতে লব আর হরের ${w} আলাদা করে নিই।` }; if (isFrac(b)) return { kind: "root", mid: [{ tex: sp, tag: `লব ও হরের আলাদা ${w}`, say: `ভগ্নাংশের ${w} করতে লব আর হরের ${w} আলাদা করে নিই।` }], tag: $(`${rep(b.b.src).join("\\times ")}=${a.x.b.src}`), say: `ওপরে $${a.x.a.src}$ এর ${w} $${b.a.src}$, আর নিচে $${a.x.b.src}$ এর ${w} $${b.b.src}$।` }; }
      if (b.k === "mul" && b.f.some((x) => x.k === "root")) return { kind: "root", tag: `${w} ভাঙি`, say: `যে অংশটা পূর্ণবর্গ, সেটাকে রুটের বাইরে আনলাম।` }; if (/\^/.test(b.src) || b.k === "root") return { kind: "root", tag: "ভেতরটা সাজাই", say: "রুটের ভেতরের অংশটা সাজিয়ে লিখলাম।" };
      return { kind: "root", tag: `${w} করি`, say: `${w} করলে এটাই পাই।` };
    }
    if (a.k === "div" && b.k === "div" && a.a.k === "root" && isFrac(b) && isNum(a.a.x) && a.b.k === "root" && isNum(a.b.x)) { const n = a.b.n, w = n === 3 ? "ঘনমূল" : "বর্গমূল"; return { kind: "root", tag: $(`${Array(n).fill(b.b.src).join("\\times ")}=${a.b.x.src}`), say: `ওপরে $${a.a.x.src}$ এর ${w} $${b.a.src}$, আর নিচে $${a.b.x.src}$ এর ${w} $${b.b.src}$।` }; }
    if (isFrac(a) && isFrac(b)) { const k = a.a.v / b.a.v; return k > 1 && Number.isInteger(k) ? { kind: "cut", tag: $(`\\div ${f(k)}`), say: `ওপরে আর নিচে ${f(k)} দিয়ে ভাগ করে ছোট করলাম।` } : k < 1 ? { kind: "cut", tag: `$\\times ${f(+(1 / k).toFixed(4))}$`, say: `ওপরে আর নিচে ${f(+(1 / k).toFixed(4))} দিয়ে গুণ করলাম।` } : null; }
    if (isFrac(a) && isNum(b)) return { kind: "div", tag: $(`${a.a.src}\\div ${a.b.src}`), say: `$${a.a.src}$ কে $${a.b.src}$ দিয়ে ভাগ করলে হয় $${b.src}$।` };
    if (a.k === "pow" && isNum(a.e) && a.e.v > 1 && a.e.v < 5 && Number.isInteger(a.e.v)) {
      const base = clean(a.b.src), n = a.e.v;
      if (isNum(a.b) && isNum(b)) return { kind: "pow", tag: $(Array(n).fill(base).join("\\times ")), say: `${base} কে ${f(n)} বার নিয়ে গুণ করলে $${b.src}$ হয়।` };
      if (a.b.k === "add" && a.b.t.length === 2 && va.size) { const s = a.b.t[1][0] > 0 ? "+" : "-"; return n === 2 ? { kind: "id", tag: $(`(a${s}b)^2=a^2${s}2ab+b^2`), say: `এখানে ${s === "+" ? "এ প্লাস বি" : "এ মাইনাস বি"} হোল স্কয়ারের সূত্র বসালাম।` } : n === 3 ? { kind: "id", tag: $(`(a${s}b)^3`), say: `এখানে ${s === "+" ? "এ প্লাস বি" : "এ মাইনাস বি"} হোল কিউবের সূত্র বসালাম।` } : null; }
      if (a.b.k === "div") return { kind: "pow", tag: "লব ও হর দুটোরই ঘাত", say: "লব আর হর, দুটোকেই আলাদা করে ঘাত করলাম।" };
    }
    const conj = (m) => m.k === "mul" && m.f.length === 2 && m.f.every((x) => x.k === "add" && x.t.length === 2) && eqSrc(m.f[0].t[0][1].src, m.f[1].t[0][1].src) && eqSrc(m.f[0].t[1][1].src, m.f[1].t[1][1].src) && m.f[0].t[1][0] !== m.f[1].t[1][0];
    if (conj(a) || (conj(b) && a.k === "add")) return { kind: "id", tag: $(conj(a) ? "(a+b)(a-b)=a^2-b^2" : "a^2-b^2=(a+b)(a-b)"), say: conj(a) ? "এ প্লাস বি গুণ এ মাইনাস বি, মানে দুই বর্গের বিয়োগ।" : "দুই বর্গের বিয়োগ, তাই যোগ আর বিয়োগের দুইটা গুণনীয়কে ভাঙলাম।" };
    if (b.k === "pow" && a.k === "add" && isNum(b.e) && b.e.v === 2 && va.size) return { kind: "id", tag: "পূর্ণবর্গ", say: "পুরোটা মিলে একটা পূর্ণবর্গ হয়ে গেল।" };
    if (!va.size) {
      if (a.k === "mul") { if (nums(a.f)) return isNum(b) ? { kind: "mul", tag: "গুণ করি", say: `গুণ করলে হয় $${b.src}$।` } : b.k === "pow" ? { kind: "mul", tag: "একই সংখ্যার গুণ", say: "একই সংখ্যা বারবার গুণ, তাই ঘাত আকারে লিখলাম।" } : { kind: "mul", tag: "গুণ করি", say: "এবার গুণ করি।" }; if (a.f.some((x) => x.k === "div")) return { kind: "cut", tag: "কাটাকাটি করি", say: "ওপর আর নিচের মিল থাকা সংখ্যা কেটে গুণ করলাম।" }; }
      if (a.k === "add" && a.t.length > 1) { const minus = a.t.slice(1).every(([g]) => g < 0), plus = a.t.every(([g]) => g > 0), w = minus ? "বিয়োগ করি" : plus ? "যোগ করি" : "যোগ বিয়োগ করি", fr = a.t.filter(([, x]) => isFrac(x)); if (nums(a.t.map((x) => x[1])) && isNum(b)) return { kind: "sum", tag: w, say: `${w.replace(/করি$/, "করলে")} হয় $${b.src}$।` }; if (fr.length > 1 && b.k === "div") { const L = fr.reduce((l, [, x]) => (l * x.b.v) / gcd(l, x.b.v), 1); if (new Set(fr.map(([, x]) => x.b.v)).size > 1) return { kind: "sum", tag: `হরের ল.সা.গু. ${$(f(L))}`, say: `হরগুলোর লসাগু ${f(L)}। হর সমান করে ${w.replace(/করি$/, "করলাম")}।` }; return { kind: "sum", tag: "হর একই", say: `হর একই, তাই শুধু লবগুলো ${w.replace(/করি$/, "করলাম")}।` }; } }
      if (a.k === "div") { if (a.a.k === "div" || a.b.k === "div") return { kind: "cut", tag: "উল্টে গুণ", say: "ভাগ মানে উল্টে নিয়ে গুণ।" }; if (a.a.k === "mul" || a.b.k === "mul") return { kind: "cut", tag: "কাটাকাটি করি", say: "ওপর আর নিচের মিল থাকা সংখ্যা কেটে দিলাম।" }; }
      if (isNum(a) && b.k === "mul" && nums(b.f)) return { kind: "fac", tag: "উৎপাদকে ভাঙি", say: `$${a.src}$ কে ছোট ছোট গুণনীয়কে ভাঙলাম।` }; if (isNum(a) && b.k === "pow") return { kind: "pow", tag: "ঘাত আকারে", say: `$${a.src}$ কে ঘাত আকারে লিখলাম।` };
      return { kind: "calc", tag: "হিসাব করি", say: "এবার হিসাব করি।" };
    }
    if (a.k === "add" && b.k === "div" && a.t.some(([, x]) => x.k === "div")) return { kind: "sum", tag: "হর সমান করি", say: "হর সমান করে একটা ভগ্নাংশে আনলাম।" }; if (a.k === "add" && b.k === "mul") return { kind: "fac", tag: "উৎপাদকে ভাঙি", say: "মিল থাকা অংশটা বাইরে নিয়ে উৎপাদকে ভাঙলাম।" }; if (a.k === "mul" && b.k === "add") return { kind: "open", tag: "ব্র্যাকেট খুলি", say: "ব্র্যাকেট খুলে গুণ করলাম।" }; if (a.k === "div" && size(b) < size(a)) return { kind: "cut", tag: "কাটাকাটি করি", say: "ওপর আর নিচের একই জিনিস কেটে দিলাম।" };
    if (/\\sin\s*\^\{?2|\\cos\s*\^\{?2/.test(A) && isNum(b) && b.v === 1) return { kind: "id", tag: "$\\sin^2\\theta+\\cos^2\\theta=1$", say: "সাইন স্কয়ার যোগ কস স্কয়ার সবসময় এক।" };
    return size(b) < size(a) ? { kind: "simple", tag: "সরল করি", say: "এবার সরল করি।" } : { kind: "simple", say: "একটু সাজিয়ে লিখি।" };
  }
  const size = (e) => e.src.replace(/\\[a-z]+|[{}\s]/gi, "").length;
  function move(l1, r1, l2, r2) {
    const P = [l1, r1, l2, r2].map(parse); if (P.some((x) => !x)) return null; const v = new Set(); P.forEach((x) => vars(x, v)); if (!v.size) return null; const f = /[০-৯]/.test(l1 + r1 + l2 + r2) ? bangla : String, E = envs(v).map((e) => P.map((x) => val(x, e))); if (E.some((x) => x.some((y) => !isFinite(y)))) return null;
    const every = (fn) => E.every(fn), Q = (x) => { for (let d = 1; d <= 12; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-7) return d === 1 ? f(Math.round(x)) : `\\frac{${f(Math.round(x * d))}}{${f(d)}}`; return null; };
    if (every(([a, , c]) => near(a, c)) && eqSrc(l1, l2)) return why(r1, r2); if (every(([, b, , d]) => near(b, d)) && eqSrc(r1, r2)) return why(l1, l2); if (every(([a, b, c, d]) => near(a, c) && near(b, d))) return { kind: "simple", tag: "দুই পাশ সরল করি", say: "দুই পাশই সরল করে লিখলাম।" };
    if (every(([a, b, c, d]) => near(a - c, b - d, 1e-7) && Math.abs(a - c) > 1e-7)) { const c = E[0][0] - E[0][2], flat = every((x) => near(x[0] - x[2], c, 1e-7)), q = flat && Q(Math.abs(c)); return q ? { kind: "move", tag: `দুই পাশে $${c > 0 ? "-" : "+"}${q}$`, say: c > 0 ? `দুই পাশ থেকে $${q}$ বিয়োগ করলাম।` : `দুই পাশে $${q}$ যোগ করলাম।` } : { kind: "move", tag: "পক্ষান্তর", say: "একই রকম পদগুলো এক পাশে আনলাম।" }; }
    if (every(([a, b, c, d]) => near(c / a, d / b, 1e-7))) { const k = E[0][2] / E[0][0]; if (every((x) => near(x[2] / x[0], k, 1e-7))) { if (near(k, -1)) return { kind: "move", tag: "চিহ্ন বদলাই", say: "দুই পাশের চিহ্ন বদলে দিলাম।" }; const up = Math.abs(k) > 1, q = Q(up ? k : 1 / k); if (q) return { kind: "move", tag: `দুই পাশে $${up ? "\\times" : "\\div"} ${q}$`, say: up ? `দুই পাশকে $${q}$ দিয়ে গুণ করলাম।` : `দুই পাশকে $${q}$ দিয়ে ভাগ করলাম।` }; } return { kind: "move", tag: "আড়গুণন", say: "দুই পাশকে একই রাশি দিয়ে গুণ করে হর সরালাম।" }; }
    if (every(([a, b, c, d]) => near(c, a * a, 1e-7) && near(d, b * b, 1e-7))) return { kind: "move", tag: "দুই পাশ বর্গ করি", say: "দুই পাশকেই বর্গ করলাম।" }; if (every(([a, b, c, d]) => near(a, c * c, 1e-7) && near(Math.abs(b), d * d, 1e-7))) return { kind: "move", tag: "বর্গমূল করি", say: "দুই পাশের বর্গমূল নিলাম।" };
    if (every(([a, b, c, d]) => { const k = (c - d) / (a - b); const [p, q, r, s] = E[0]; return near(k, (r - s) / (p - q), 1e-7); })) return { kind: "move", tag: "পক্ষান্তর", say: "পদগুলো এপাশ ওপাশ করে সাজালাম।" };
    return null;
  }

  // ---------- fractions and roots lost in a plain copy ----------
  const D = "[\\d০-৯]", isq = (n, k) => { const r = Math.round(Math.pow(n, 1 / k)); return Math.pow(r, k) === n ? r : null; };
  function mend(p) {
    const keys = p.kind === "cq" ? [] : ["title", "solution"], T = Object.fromEntries(keys.map((k) => [k, p[k] || ""])), fixed = []; const all = Object.values(T).join("\n"); if (!keys.length || /[√$/]|\\frac/.test(all) || !/বর্গমূল|ঘনমূল/.test(all)) return { problem: p, fixed };
    const deg = /ঘনমূল/.test(all) ? 3 : 2, rt = (x) => `\\sqrt${deg === 3 ? "[3]" : ""}{${x}}`, frac = (a, b) => `\\frac{${a}}{${b}}`, swap = new Map();
    const tops = [...all.matchAll(new RegExp(`লব\\s*(${D}+)`, "g"))].map((m) => m[1]), lows = [...all.matchAll(new RegExp(`হর\\s*(${D}+)`, "g"))].map((m) => m[1]); tops.forEach((a, i) => { if (lows[i]) swap.set(a + lows[i], [a, lows[i]]); });
    const cut = (x, y) => { if (swap.has(x)) return [swap.get(x)]; const o = []; for (let i = 1; i < x.length; i++) { const a = x.slice(0, i), b = x.slice(i); if (/^[0০]/.test(b)) continue; const p = isq(+latin(a), deg), q = isq(+latin(b), deg); if (p && q && latin(y) === `${p}${q}`) o.push([a, b]); } return o; };
    const roots = new Map(); // "১৮" -> ১/৮
    T.solution = T.solution.replace(new RegExp(`=\\s*(${D}+)\\s*=\\s*(${D}+)(?!${D})`, "g"), (m, x, y) => { const X = +latin(x), Y = +latin(y); if (Math.pow(Y, deg) === X) { fixed.push(`$${rt(x)}$`); return `$=${rt(x)}=${y}$`; } const c = cut(x, y); if (c.length !== 1) return m; const [a, b] = c[0], q = isq(+latin(a), deg), r = isq(+latin(b), deg); if (!q || !r || `${q}${r}` !== latin(y)) return m; const f = /[০-৯]/.test(y) ? bangla : String; swap.set(x, [a, b]); roots.set(y, [f(q), f(r)]); fixed.push(`$${rt(frac(a, b))}$`); return `$=${rt(frac(a, b))}=${frac(f(q), f(r))}$`; });
    for (const k of keys) T[k] = T[k].split(/(\$[^$]+\$)/).map((s) => (s[0] === "$" ? s : s.replace(new RegExp(`${D}+`, "g"), (n) => { const c = swap.get(n) || (k === "solution" && roots.get(n)); if (!c) return n; fixed.push(`$${frac(...c)}$`); return `$${frac(...c)}$`; }))).join("");
    return { problem: fixed.length ? { ...p, ...T } : p, fixed: [...new Set(fixed)] };
  }

  // the same units said in words
  const NAMES = { kg: "কেজি", km: "কিলোমিটার", cm: "সেন্টিমিটার", mm: "মিলিমিটার", mol: "মোল", min: "মিনিট", Pa: "প্যাসকেল", Hz: "হার্জ", kJ: "কিলোজুল", kW: "কিলোওয়াট", m: "মিটার", g: "গ্রাম", s: "সেকেন্ড", h: "ঘণ্টা", N: "নিউটন", J: "জুল", W: "ওয়াট", V: "ভোল্ট", A: "অ্যাম্পিয়ার", C: "কুলম্ব", K: "কেলভিন", L: "লিটার", T: "টেসলা" };
  const unitWords = (u) => u.replace(new RegExp(`(${U1})([¹²³]?)\\s*`, "g"), (_, a, d) => (/m$/.test(a) && d === "²" ? "বর্গ" + NAMES[a] : /m$/.test(a) && d === "³" ? "ঘন" + NAMES[a] : NAMES[a] + (d === "²" ? " স্কয়ার" : d === "³" ? " কিউব" : "")) + " ").trim();
  const SPOKEN = new RegExp(UNITS.source.replaceAll("(?<=[\\d০-৯])", "(?<=[\\d০-৯}]\\$?)"), "g");
  const sayUnits = (t) => String(t).replace(SPOKEN, (_, a, b) => { const u = upright(a || b), m = /^(.*?)([A-Za-z]+)⁻([¹²³])$/.exec(u); if (!m) return " " + u.split("/").map(unitWords).join(" পার "); const last = new RegExp(`^(.*?)(${U1})$`).exec((m[1] + m[2]).trim()); return " " + (last && last[1].trim() ? unitWords(last[1].trim()) + " " : "") + "পার " + unitWords((last ? last[2] : m[2]) + (m[3] === "¹" ? "" : m[3])); });
  root.Maths = { sayUnits, fromHtml, inline, totex, mend, parse, val, vars, same, number, why, move, latin, bangla, near };
})(typeof window === "undefined" ? globalThis : window);
