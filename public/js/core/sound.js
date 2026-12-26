// Sound that needs no server: what is said, when each word is heard, effects, music and the mix. Used by lib/audio.js and by the browser version.
export const RATE = 48000;
// what reaches the speech engine: no LaTeX leftovers, emoji or markup
export const speakable = (s) => String(s || "").replace(/\\[a-zA-Z]+/g, " ").replace(/[$\\{}_^*#<>|~`]/g, " ").replace(/\p{Extended_Pictographic}|\uFE0F/gu, " ").replace(/\s+/g, " ").trim();

// where each word sits in the line and when it is heard, as fractions: [place, from, to]. The page lights words up and moves mouths by these
export function wordMarks(said, words, lead, dur) {
  const tk = [...said.matchAll(/\S+/g)].map((m) => ({ at: m.index, end: m.index + m[0].length, n: Math.max(2, m[0].length + 1) })), sum = tk.reduce((k, x) => k + x.n, 0); let c = 0; for (const x of tk) { x.c = c / sum; c += x.n; }
  const out = []; let from = 0, last = -1;
  for (const [w, at, len] of words) { const i = said.indexOf(w, from); if (i < 0) continue; from = i + w.length; const k = tk.findIndex((x) => i >= x.at && i < x.end), a = Math.max(0, (at - lead) / dur), z = Math.min(1, (at + len - lead) / dur); if (k < 0 || a >= 1) continue; if (k === last) out[out.length - 1][2] = +z.toFixed(4); else out.push([+tk[k].c.toFixed(4), +a.toFixed(4), +z.toFixed(4)]); last = k; }
  return out;
}
// quiet ends are cut here and not by ffmpeg, because the word times must move by the same amount
export function trim(b) { const n = b.length, loud = (i) => Math.abs(b[i]) > 130; let a = 0, z = n - 1; while (a < n && !loud(a)) a++; while (z > a && !loud(z)) z--; a = Math.max(0, a - 480); z = Math.min(n, z + 960); return { pcm: b.slice(a, z), lead: a / RATE }; }


// what ffmpeg's loudnorm does in the local version: every voice equally loud. In: -1..1, out: 16 bit
export function level(x) {
  const n = 19200, L = []; for (let i = 0; i < x.length; i += n / 4) { let s = 0; const z = Math.min(x.length, i + n); for (let k = i; k < z; k++) s += x[k] * x[k]; L.push(s / Math.max(1, z - i)); }
  const loud = L.filter((p) => p > 1e-7), mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), m = mean(loud), r = Math.sqrt(mean(loud.filter((p) => p > m / 10))) || 1, k = Math.min(12, 0.141 / r), o = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) { const v = x[i] * k, a = Math.abs(v); o[i] = Math.round((a < 0.6 ? v : Math.sign(v) * (0.6 + 0.19 * Math.tanh((a - 0.6) / 0.19))) * 32767); } return o;
}

// ---------- synthesised effects: small, soft, royalty-free ----------
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
const bell = (o, at, f, g, d) => { const n = Math.min(o.length - at, Math.floor(d * 3 * RATE)); for (let i = 0; i < n; i++) { const t = i / RATE; o[at + i] += g * Math.exp(-t / (d * 0.55)) * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 6)) * Math.min(1, t * 400); } };
const FX = {
  pop(o, at) { const n = Math.min(o.length - at, RATE * 0.12); let ph = 0; for (let i = 0; i < n; i++) { const t = i / RATE; ph += (2 * Math.PI * (420 + 900 * t * 8)) / RATE; o[at + i] += 0.13 * Math.sin(ph) * Math.exp(-t * 34) * Math.min(1, t * 900); } },
  whoosh(o, at) { const n = Math.min(o.length - at, RATE * 0.5), r = rng(77); let a = 0, b = 0; for (let i = 0; i < n; i++) { const k = i / n, c = 0.02 + 0.16 * Math.sin(Math.PI * k); a += c * (r() - a); b += c * (a - b); o[at + i] += 0.5 * b * Math.pow(Math.sin(Math.PI * k), 1.6); } },
  ding(o, at) { bell(o, at, 1046.5, 0.09, 0.5); bell(o, at + Math.floor(RATE * 0.11), 1568, 0.08, 0.7); },
  chime(o, at) { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(o, at + Math.floor(RATE * 0.1 * i), f, 0.06, 0.8)); },
  pencil(o, at, dur) { const n = Math.min(o.length - at, Math.floor(dur * RATE)), r = rng(at + 11); let lp = 0, hp = 0; for (let i = 0; i < n; i++) { const t = i / RATE, x = r(); lp += 0.42 * (x - lp); hp += 0.1 * (lp - hp); const st = Math.pow(Math.abs(Math.sin(Math.PI * t * 4.3 + 0.6 * Math.sin(t * 7))), 1.4); o[at + i] += 0.028 * (lp - hp) * st * Math.min(1, t * 20, (n - i) / 2000); } },
};
function music(o) { // slow warm chords with a light pluck line
  const beat = 0.72, ch = [[261.63, 329.63, 392, 493.88], [220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 392]], tune = [0, 2, 1, 3, 2, 1, 2, 0];
  const len = o.length / RATE;
  for (let k = 0; k * beat < len; k++) { const c = ch[Math.floor(k / 8) % 4], at = Math.floor(k * beat * RATE); bell(o, at, c[tune[k % 8]] * 2, 0.016, 0.62); if (k % 8 === 0) { bell(o, at, c[0] / 2, 0.036, 1.7); c.forEach((f) => bell(o, at, f, 0.0085, 2)); } if (k % 8 === 4) bell(o, at, c[0] / 2, 0.02, 1.1); }
}
export function mixdown({ total, voices = [], sounds = [], music: withMusic, effects = true }) {
  const N = Math.ceil(Math.min(1200, Math.max(1, +total)) * RATE), vo = new Float32Array(N), fx = new Float32Array(N), mu = new Float32Array(N);
  const place = (s) => Math.max(0, Math.min(N - 1, Math.floor((+s || 0) * RATE)));
  for (const v of voices) {
    const b = v.pcm, at = place(v.at), n = Math.min(b.length, N - at); for (let i = 0; i < n; i++) vo[at + i] += b[i] / 32768;
  }
  if (effects) for (const s of sounds) if (Object.hasOwn(FX, s.type)) FX[s.type](fx, place(s.at), Math.min(12, +s.dur || 1));
  if (withMusic) { music(mu); for (let i = 0; i < N; i++) mu[i] *= Math.min(1, i / RATE, (N - i) / (RATE * 1.6)); }
  // the music steps back while someone speaks
  const wav = new Uint8Array(44 + N * 2), d = new DataView(wav.buffer), word = (s, at) => { for (let i = 0; i < 4; i++) wav[at + i] = s.charCodeAt(i); }; let duck = 0;
  word("RIFF", 0); d.setUint32(4, 36 + N * 2, true); word("WAVE", 8); word("fmt ", 12); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); word("data", 36); d.setUint32(40, N * 2, true);
  for (let i = 0; i < N; i++) { const a = Math.min(1, Math.abs(vo[i]) * 9); duck += (a > duck ? 0.002 : 0.00003) * (a - duck); const x = vo[i] * 0.95 + fx[i] + mu[i] * (1 - 0.55 * duck); d.setInt16(44 + i * 2, Math.round(Math.tanh(x * 1.02) * 32000), true); }
  return { wav, dur: N / RATE };
}
