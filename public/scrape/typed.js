/* MCQs typed or pasted as plain text: options on one line or four, "ক)" "(ক)" "ক." or "a)", the answer as a letter or as
 * the option's own words, and an explanation after it. ReelExtract.typedMcq(text, sure) -> problems, or null when the text is not only MCQs. */
(function (root) {
  "use strict";
  const BN = ["ক", "খ", "গ", "ঘ"], EN = ["a", "b", "c", "d"], num = (s) => +String(s).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d));
  const ANS = /(?:^|\n)[ \t]*(?:সঠিক\s*উত্তর(?:টি)?|উত্তর|উঃ|উ:|correct\s*answer|answer|ans)\s*[:：ঃ।.=–-]*[ \t]*([^\n]*)/i, WHY = /(?:^|\n)[ \t]*(?:ব্যাখ্যা|সমাধান|explanation|solution)\s*(?:[:：ঃ।.–-]+[ \t]*|(?=\n))/i;
  // where the four options start, in order; the last full set of four in the text
  function options(t) {
    for (const L of [BN, EN]) { const at = []; let from = 0; for (const l of L) { const re = new RegExp(`(^|[\\s।?])(\\(\\s*${l}\\s*\\)|${l}\\s*[).।])(?=\\s*\\S)`, L === EN ? "gi" : "g"); re.lastIndex = from; const m = re.exec(t); if (!m) break; at.push([m.index + m[1].length, m.index + m[0].length]); from = m.index + m[0].length; } if (at.length === 4) return at; }
    return null;
  }
  function one(n, t, sure) {
    const at = options(t); if (!at) return null; const title = t.slice(0, at[0][0]).trim(); if (!title) return null; let rest = t.slice(at[3][1]);
    const a = ANS.exec(rest), w = WHY.exec(rest), cut = Math.min(a ? a.index : 1e9, w ? w.index : 1e9, rest.includes("\n") ? rest.indexOf("\n") : 1e9), opt = [0, 1, 2].map((i) => t.slice(at[i][1], at[i + 1][0]).trim()).concat(rest.slice(0, cut).trim()); if (opt.some((x) => !x || x.length > 220)) return null; if (!a && !sure) return null;
    let answer = "", why = ""; if (a) { const v = a[1].trim(), m = /^[([]?\s*([কখগঘa-dA-D])(?![\p{L}\p{M}])/u.exec(v); if (m) answer = BN.includes(m[1]) ? m[1] : BN[EN.indexOf(m[1].toLowerCase())]; else { const i = opt.findIndex((x) => x.replace(/\s+/g, "") === v.replace(/[।.\s]+$/, "").replace(/\s+/g, "")); if (i >= 0) answer = BN[i]; else if (!sure) return null; } }
    if (w) why = rest.slice(w.index + w[0].length); else if (a) why = rest.slice(a.index + a[0].length);
    return { kind: "mcq", num: n, chapter: "", board: "", title, image: "", options: Object.fromEntries(BN.map((l, i) => [l, opt[i]])), optionImages: {}, answer, solution: why.trim() };
  }
  function typedMcq(text, sure) {
    const t = String(text).normalize("NFC").replace(/\r/g, "").trim(), parts = t.split(/(?:^|\n)(?=[ \t]*(?:প্রশ্ন\s*)?[০-৯\d]{1,3}\s*[।.)]\s*\S)/), out = [];
    for (const p of parts) { const m = /^[ \t]*(?:প্রশ্ন\s*)?([০-৯\d]{1,3})\s*[।.)]\s*/.exec(p), q = p.trim(); if (!q) continue; if (options(q) || !out.length) out.push([m ? num(m[1]) : out.length + 1, m ? p.slice(m[0].length) : p]); else out[out.length - 1][1] += "\n" + p; }
    const l = out.map(([n, p]) => one(n, p.trim(), sure)); return l.length && l.every(Boolean) ? l : null;
  }
  const E = (root.ReelExtract = root.ReelExtract || {}), old = E.fromText; E.typedMcq = typedMcq;
  if (old) E.fromText = async (text) => { const l = typedMcq(text); return l ? { problems: l } : old(text); };
})(typeof window !== "undefined" ? window : globalThis);
