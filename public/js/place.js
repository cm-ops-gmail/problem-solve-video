/* Puts what a story draws where it would really be. A person is 165 cm at the front line; everything else gets its true height and shrinks with distance
 * (js/places.js). Buses stay on the road, boats on the water, trees at the back, a cake on the table. Whatever is only an idea (a word, an arrow, a "?",
 * a graph, a tiger in a classroom) never stands in the landscape: it goes on the board of a room, or into a thought cloud outside.
 *   Place.arrange(set, scene, {ground, hero: x in % of the hero, room: how far the hero reaches to the side, pic: true under the notebook}) -> a set for Props */
(function (root) {
  "use strict";
  const CM = 500 / 165, M = CM * 100, mid = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // name: [zone, height in metres]. far = at the back of open ground, road, water, sky, top = on a table or counter, floor = near the feet, open = only outside, ceil = hangs, chalk = written on the blackboard
  const REAL = {};
  const add = (zone, s) => s.split(" ").forEach((x) => { const [n, m] = x.split(":"); REAL[n] = [zone, +m]; });
  add("far", "gach:6 house:4 hut:4 🌳:6 🌴:7 🏠:4 🌲:7"); add("horizon", "tower:11"); add("road", "bus:2.9 car:1.5 cycle:1.1 cng:1.75 🚌:2.9 🚗:1.5 🚲:1.1 🛺:1.75 🚕:1.5 🚚:2.8 🚑:2.4 🏍️:1.1"); add("water", "nouka:1.5 ⛵:4 🚢:7");
  add("sky", "☀️:0 🌙:0 🌕:0 ☁️:0 🌧️:0 ✈️:0 🚁:0"); add("ceil", "jhar:0"); add("chalk", "chalk:0");
  add("top", "🎂:.3 🍎:.09 🥭:.1 🍌:.18 🥚:.07 ☕:.1 🍚:.12 🍲:.15 🍞:.14 🥛:.13 glass:.15 beaker:.2 🧪:.2 🔬:.4 chula:.2 thermo:.3 book:.24 📖:.2 📚:.25 paper:.3 khata:.24 🧾:.22 💰:.28 🎲:.1 🩺:.25 🖼️:.35 🔍:.2 🧮:.25 clock:.25 ⏰:.18 🔔:.18 🕯️:.2 🪔:.12 battery:.15 pot:.3 📱:.16 💻:.3 🧂:.12 📦:.3 jar:.25 🧺:.3 🔑:.1 📋:.3 🔋:.12 🧲:.18 🥁:.3 🎁:.25 📻:.25 🗝️:.1 📷:.15 🍊:.09 🥕:.18 🥬:.2 🥔:.09 🍋:.08");
  add("floor", "sinduk:.6 box:.7 basket:.32 drum:.95 🪣:.36 plant:.6 ⚽:.23 🏀:.25 🪑:.95 chair:.95 🧳:.6 🎒:.45 🐈:.32 tebil:.75"); add("open", "🐐:.75 🐄:1.4 🐂:1.4 🐎:1.6 🐕:.6 🐔:.4 🦆:.35 🌾:.9 🌱:.25 🌻:1.2 dhan:.9 🪨:.4 🌿:.4 🚜:2");
  const small = (m) => M * 0.5 * Math.pow(m / 0.5, 0.55), PEOPLE = () => (root.Props && root.Props.WHO) || {}, DECO = /^(?:⭐|✨|🎉|💫|🌟|🎊)/u, WIDE = /^(?:river|road|mati|crack|field)$/, BETWEEN = /^(?:🤝|💬|⚡|☕)/u;
  const EMOJI = (n) => !/^[a-z%]/.test(n), HIGH = { house: 355, hut: 356, gach: 349, sinduk: 190, tower: 700, bus: 300, car: 150, cycle: 150, cng: 175, nouka: 120, glass: 130, beaker: 190, chula: 96, thermo: 350, book: 120, paper: 275, khata: 197, battery: 70, clock: 178, pot: 224, jar: 166, box: 112, basket: 90, drum: 230, plant: 320, chair: 230, dhan: 154, tebil: 160, sack: 190, fridge: 330, almari: 330, bench: 84, fan: 300, flag: 340 };

  // the drawn size of a thing, measured once
  const seen = new Map(); let probe;
  function box(a) {
    const id = a.art + "|" + (a.w || ""); if (seen.has(id)) return seen.get(id); let b = null;
    if (a.name[0] === "%") b = [-280, -545, 560, 560]; else if (typeof document !== "undefined" && document.body) { if (!probe || !probe.isConnected) { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden"; d.innerHTML = `<svg viewBox="0 0 10 10" width="10" height="10"><g></g></svg>`; document.body.appendChild(d); probe = d.querySelector("g"); } probe.innerHTML = root.Props.draw({ ...a, w: a.w || 200 }).svg; const r = probe.getBBox(); probe.innerHTML = ""; if (r.width > 0) b = [r.x, r.y, r.width, r.height]; }
    if (!b) b = EMOJI(a.name) ? [-68, -105, 136, 115] : /^(?:t|red|green|card|fact|facton|goal|goalok)$/.test(a.name) ? [-110, -140, 220, 150] : [-150, -240, 300, 250]; seen.set(id, b); return b;
  }
  const PAD = 42; // room to the edge of the board or the cloud, also while a thing swings
  // empty bands between things close up, along one side
  function squeeze(items, lo, hi, gap) {
    const l = items.map((i) => [i[lo], i[hi]]).sort((a, b) => a[0] - b[0]); let end = -1e9, cut = 0; const cuts = []; for (const [a, b] of l) { if (end > -1e9 && a - end > gap) { cut += a - end - gap; } cuts.push([a, cut]); end = Math.max(end, b); }
    for (const i of items) { const c = cuts.filter((q) => q[0] <= i[lo]).pop()[1]; i[lo] -= c; i[hi] -= c; }
  }
  // An arrow needs clear ground between its two sides, and nothing may cover its neighbour: what stands too close moves away, and then everything gets smaller together.
  const ARROW = (a) => a.name === "arrow" && /^-?(?:0|180)?(?:\||$)/.test(a.label), MAY = /^(?:circle|beam|angle|crack|river|field|road|mati|bhabna|bubble|nline|rekha)$/;
  function spread(I) {
    const cx = (i) => (i.l + i.r) / 2, cy = (i) => (i.t + i.m) / 2, push = (from, d, k0, k1, c) => { for (const i of I) if (i !== from && c(i) >= c(from) - 1) { i[k0] += d; i[k1] += d; } from[k0] += d; from[k1] += d; };
    for (const w of I.filter((i) => ARROW(i.a))) {
      const near = I.filter((i) => i !== w && !ARROW(i.a) && i.t < w.m - 4 && i.m > w.t + 4), A = near.filter((i) => cx(i) < cx(w)).sort((p, q) => q.r - p.r)[0], B = near.filter((i) => cx(i) >= cx(w)).sort((p, q) => p.l - q.l)[0]; if (!A || !B) { const N = A || B, d = !N ? 0 : A ? A.r + 14 - w.l : B.l - 14 - w.r; if (N && (A ? d > 0 : d < 0)) { if (A) push(w, d, "l", "r", cx); else { w.l += d; w.r += d; } } continue; } // only one side has a neighbour: the arrow itself steps off it
      const [turn, word = "", len = "200"] = w.a.label.split("|"), want = Math.max(84, [...word].filter((c) => !/\p{M}/u.test(c)).length * 25 * w.a.s), gap = B.l - A.r - 24; if (gap < want) push(B, want - gap, "l", "r", cx);
      const room = B.l - A.r - 24, n = Math.round(Math.min(+len || 200, room / w.a.s)), back = Math.abs(+turn) === 180; if (n < (+len || 200)) { w.a.label = [turn, word, n].join("|"); w.a.art = "arrow||" + w.a.label; w.b = box(w.a); } const mid = (A.r + B.l) / 2, half = (n / 2) * w.a.s; w.a.x = mid + (back ? half : -half); w.l = w.a.x + w.b[0] * w.a.s; w.r = w.l + w.b[2] * w.a.s;
    }
    const L = I.filter((i) => !MAY.test(i.a.name) && i.a.name !== "arrow");
    for (let k = 0; k < 24; k++) { let moved = 0;
      for (let p = 0; p < L.length; p++) for (let q = p + 1; q < L.length; q++) { const a = L[p], b = L[q], ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.m, b.m) - Math.max(a.t, b.t); if (ox <= 0 || oy <= 0) continue; const small = Math.min((a.r - a.l) * (a.m - a.t), (b.r - b.l) * (b.m - b.t)), part = (ox * oy) / small; if (part < 0.07 || part > 0.62) continue; /* a hair's breadth does not matter; something that lies right on another was meant to */
        moved = 1; if (ox <= oy * 1.15) { const r = cx(a) > cx(b) ? a : b; push(r, ox + 8, "l", "r", cx); } else { const r = cy(a) > cy(b) ? a : b; push(r, oy + 6, "t", "m", cy); } }
      if (!moved) break; }
  }
  // things keep their places to each other and fill the rectangle [x0, y0, x1, y1]
  function fill(list, [x0, y0, x1, y1], ground, most = 1.45) {
    const heads = list.filter((a) => a.name === "sign").map((a) => ({ ...a, name: "t", art: "t||" + a.label, s: 0.62 })); let rest = list.filter((a) => a.name !== "sign").map((a) => ({ ...a })), out = [], top = y0 + PAD; const W = x1 - x0 - PAD * 2;
    for (const a of heads) { const b = box(a), s = Math.min(rest.length ? 0.62 : 1, W / b[2]); out.push({ ...a, s, x: (x0 + x1) / 2 - (b[0] + b[2] / 2) * s, y: ground - (top - b[1] * s) }); top += b[3] * s + 14; }
    if (!rest.length) { const h = top - 14 - y0 - PAD, d = (y1 - PAD - top + 14) / 2; void h; for (const a of out) a.y -= d; return out; }
    const I = rest.map((a) => { const b = box(a); return { a, b, l: a.x + b[0] * a.s, r: a.x + (b[0] + b[2]) * a.s, t: -a.y + b[1] * a.s, m: -a.y + (b[1] + b[3]) * a.s }; }); squeeze(I, "l", "r", 26); squeeze(I, "t", "m", 16); spread(I); squeeze(I, "l", "r", 26); squeeze(I, "t", "m", 16);
    const L = Math.min(...I.map((i) => i.l)), R = Math.max(...I.map((i) => i.r)), T = Math.min(...I.map((i) => i.t)), B = Math.max(...I.map((i) => i.m)), H = y1 - PAD - top, z = Math.min(W / (R - L), H / (B - T), most), ox = (x0 + x1) / 2 - ((L + R) / 2) * z, oy = top + H / 2 - ((T + B) / 2) * z;
    return out.concat(I.map(({ a, b, l, t }) => ({ ...a, s: a.s * z, x: ox + l * z - b[0] * a.s * z, y: ground - (oy + t * z - b[1] * a.s * z), move: !/^(?:float|spin|blink|grow|wait|fade|swing|jump)$/.test(a.move) || (!EMOJI(a.name) && !/^(?:float|spin|blink|grow|wait|fade)$/.test(a.move)) ? "" : a.move === "jump" ? "swing" : a.move })));
  }
  const done = new Map();
  function arrange(set, scene, o = {}) {
    if (!set || !root.Props || !root.Props.keep) return set; const full = scene, Z = root.Places.zone(full); scene = root.Places.base(scene); const ground = o.ground || 806, key = ["§", scene, (Z.top || []).join(), ground, Math.round(o.hero || 0), o.room || 0, o.pic ? 1 : 0, o.chip ? 1 : 0, o.tall ? 1 : 0, set].join("¦"); if (done.has(key)) return key;
    const inside = root.Places.inside(scene), life = /^real;/.test(set) && !/^(?:space|cell|blood|atom|sea)$/.test(scene), more = (life && root.Words && root.Words.MORE) || {}, real1 = (n) => REAL[n] || more[n], WHO = PEOPLE(), every = root.Props.parse(set).map((a) => ({ ...a })), held = every.filter((a) => a.move === "held" && every.some((p) => WHO[p.name])), all = every.filter((a) => !held.includes(a)), hx = Number.isFinite(o.hero) ? 100 + (o.hero / 100) * 1020 : o.pic ? -400 : 290, left = hx < 610, X0 = o.pic ? 130 : 178, X1 = o.pic ? 1090 : 1042;
    let people = all.filter((a) => WHO[a.name]), n0 = people.length, things = all.filter((a) => !WHO[a.name]); const cards = things.some((a) => a.name === "card"), deco = (a) => DECO.test(a.name) && !(cards && !a.move), party = things.filter(deco); /* a star that stands still beside word cards is part of the explanation (the Great Bear), a floating one is only glitter */ if (things.length > party.length || people.length) things = things.filter((a) => !deco(a));
    things = things.filter((a) => !WIDE.test(a.name)); const ask = things.find((a) => /^(?:t|red)$/.test(a.name) && a.label.trim() === "?"); if (ask && people.length) things = things.filter((a) => a !== ask);
    if (o.chip && things.length > 1) things = things.filter((a) => a.name !== "sign"); // the topic is already written in the corner
    // already there in this place (a word tied to it means it is being explained, so it stays)
    const plain = !things.some((a) => !real1(a.name) && a.name !== "building" && a.name !== "stall" && !/^(?:fact|facton|goal|goalok)$/.test(a.name)); if (plain) things = things.filter((a) => a.label || !((scene === "village" && /^(?:house|hut|🏠)$/u.test(a.name)) || (scene === "river" && a.name === "nouka" && !a.move) || (/^(?:city|stop)$/.test(scene) && a.name === "building") || (scene === "market" && a.name === "stall") || (a.name === "☀️" && things.length > 1 && !inside && !/night|space|rain/.test(scene))));
    const table = Z.top || (life || /^(?:village|site)$/.test(scene) ? "own" : null), fits = (a) => { const r = real1(a.name); if (!r || (a.label && EMOJI(a.name))) return 0; const z = r[0]; if (life && !inside && /^(?:far|road)$/.test(z)) return !(z === "far" && Z.water); if (life && inside && z === "open") return r[1] < 0.8; if (life && z === "sky") return !inside; return z === "far" ? !!Z.back : z === "horizon" ? !!Z.back : z === "road" ? !!Z.road : z === "water" ? !!Z.water : z === "sky" ? !inside && things.length > 1 : z === "top" ? !!table : z === "open" ? !inside : z === "ceil" ? inside : z === "chalk" ? scene === "classroom" : true; };
    const between = people.length === 2 ? things.filter((a) => (a.name === "red" && a.label === "VS") || (BETWEEN.test(a.name) && !a.label)) : []; things = things.filter((a) => !between.includes(a)); if (people.length === 2 && things.every((a) => /^💡/u.test(a.name))) things = [];
    const plots = things.some((a) => /^(?:fact|facton|goal|goalok)$/.test(a.name)); let real = things.filter(fits), ideas = things.filter((a) => !fits(a)); const one = plots && ideas.length === 1, onBoard = plots && scene === "classroom" && n0 === 1; if (plots && scene === "classroom") real = real.filter((a) => a.name !== "chalk"); const kinds = new Set(real.map((a) => real1(a.name)[0])); if ((ideas.length || (table === "own" && kinds.has("far") && kinds.has("top"))) && !plots && !life) { ideas = things; real = []; } const out = [], front = [];

    // people first: they decide where there is room
    const P = people.map((a) => ({ ...a })), n = P.length, L0 = left ? Math.max(X0 + 110, hx + (o.room || 130) + 90) : X0 + 70, L1 = left ? X1 - 110 : Math.min(X1 - 110, hx - (o.room || 130) - 90);
    if (n === 1) P[0].x = o.pic ? (P[0].x < 420 ? 210 : 985) : left ? 948 : 252; else if (n) { const a = Math.min(...P.map((p) => p.x)), b = Math.max(...P.map((p) => p.x)), w0 = Math.max(1, b - a), s = o.pic ? 200 : L0, e = o.pic ? 1020 : L1, want = Math.min(e - s, Math.max(w0, (n - 1) * 135)), c = clamp((a + b) / 2, s + want / 2, e - want / 2); for (const p of P) p.x = c + ((p.x - (a + b) / 2) / w0) * want; }
    for (const p of P) { const s = p.s < 0.78 ? (inside ? 0.88 : p.s) : 1; p.y += ground - (s < 1 ? (inside ? 700 : 520 + 286 * s) : Math.max(806, ground)); p.s = s; }

    // what somebody says stays inside the picture
    const talker = P.find((p) => p.label); let say = null; for (const p of P) if (p !== talker) p.label = ""; if (talker) { say = { key: "bubble", name: "bubble", mood: "", label: talker.label, art: "bubble||" + talker.label, s: 1, move: "", i: 0 }; const w = box(say)[2]; say.x = clamp(talker.x, X0 + w / 2 + 20, X1 - w / 2 - 14); say.y = ground - (806 - 520 * talker.s * (WHO[talker.name][0] || 1)); talker.label = ""; talker.art = talker.name + "|" + talker.mood + "|"; }
    // real things, each in its own zone
    const zones = {}; for (const a of real) (zones[real1(a.name)[0]] = zones[real1(a.name)[0]] || []).push(a);
    const H = (a) => (EMOJI(a.name) ? 112 : HIGH[a.name] || 200), W = (a) => { const b = box(a); return b[2] * a.s; }, span = [left ? (o.pic ? 150 : hx + (o.room || 130) + 20) : n ? 360 : X0, n === 1 ? (P[0].x > 610 ? P[0].x - 120 : X1) : o.pic || left ? X1 : hx - 150];
    const row = (l, a0, a1, y, gap = 14) => { const w = l.reduce((x, a) => x + W(a), 0) + gap * (l.length - 1), c = clamp(l.length > 1 ? (a0 + a1) / 2 : l[0].x, a0 + w / 2, Math.max(a0 + w / 2, a1 - w / 2)), z = Math.min(1, (a1 - a0) / w); let x = c - (w * z) / 2; for (const a of l) { const b = box(a); a.s *= z; const q = b[2] * a.s; a.x = x - b[0] * a.s; x += q + gap * z; a.y = ground - y; } };
    const order = (l) => l.sort((a, b) => a.x - b.x), k = root.Places.k;
    for (const [z, l] of Object.entries(zones)) {
      order(l); const size = (y, near) => { for (const a of l) { const m = real1(a.name)[1]; a.s = ((near ? small(m) : m * M) * (inside ? root.Places.kin(y) : k(y))) / H(a); } };
      if (z === "far") { const y = Z.back || 612; size(y); row(l, span[0] - 60, span[1] + 60, y, 40); } else if (z === "horizon") { size(556); row(l, span[0], span[1], 556); }
      else if (z === "road" && !Z.road) { size(672); row(l, span[0], span[1], 672, 30); } else if (z === "road") { size(Z.road + 12); for (const a of l) { a.x = clamp(a.x, 470, 640); a.y = ground - Z.road - 12; } } else if (z === "water") { size(Z.water); row(l, span[0], span[1], Z.water); }
      else if (z === "sky") for (const a of l) { a.s = 1.05; a.x = clamp(a.x, 260, 960); a.y = ground - 190; } else if (z === "ceil") for (const a of l) { a.s = 1; a.x = 470; a.y = ground - 820; } else if (z === "chalk") for (const a of l) { a.s = 1; a.x = 590; a.y = ground - 300; }
      else if (z === "top") { let t = table; if (t === "own") { const c = (span[0] + span[1]) / 2, w = 300; front.push({ key: "tebil", name: "tebil", mood: "", label: "", art: "tebil||", x: c, y: ground - 776, s: (0.75 * M * k(776)) / 160, move: "", i: 0 }); t = [c - w / 2, c + w / 2, 776 - 0.74 * M * k(776)]; size(776, 1); } else size(inside ? 745 : 652 + 90, 1); row(l, t[0], t[1], t[2], 10); }
      else { const y = l.some((a) => /^(?:box|sinduk|drum|🪣)$/u.test(a.name)) ? 790 : 800; for (const a of l) a.s = ((real1(a.name)[1] < 0.5 ? small(real1(a.name)[1]) : real1(a.name)[1] * M) * (inside ? root.Places.kin(y) : k(y))) / H(a); row(l, span[0], span[1], y, 26); }
      for (const a of l) if (/^(?:in|inl|drop|race|grow|shrink|rise|sink|float|out|outl|swing|spin)$/.test(a.move) && z !== "road") a.move = ""; out.push(...l);
    }
    const depth = (a) => ground - a.y; out.sort((a, b) => depth(a) - depth(b)); const floor = out.concat(front.filter((a) => a.name === "tebil")), tops = floor.filter((a) => real1(a.name) && real1(a.name)[0] === "top"), res = floor.filter((a) => !tops.includes(a)).concat(tops);

    // ideas: on the wall of a room, in a cloud outside
    if (ideas.length) {
      const wall = !!Z.wb || !!Z.board, talk = say && n === 1 ? box(say)[2] / 2 + 46 + Math.abs(say.x - P[0].x) : 0; let R;
      if (n > 1) { const top = 806 - 512 * Math.max(...P.map((p) => p.s * (WHO[p.name][0] || 1))); R = [o.pic ? 150 : 200, 40, 1020, Math.max(250, top - (wall ? 6 : 26))]; if (say) { const h = box(say)[2] / 2 + 14; R = say.x > 610 ? [R[0], 44, say.x - h, 290] : [say.x + h, 44, 1020, 290]; if (R[2] - R[0] < 200) { R = [R[0], 44, R[0] + 200, 290]; } } }
      else { const px = n ? P[0].x : 0, edge = n ? (px > 610 ? [X0 + 36, px - Math.max(100, talk - 30)] : [px + Math.max(100, talk + 30), X1 - 36]) : [X0 + 36, X1 - 36]; R = [edge[0], 54, edge[1], o.pic ? (wall ? 480 : 520) : wall ? 482 : 500]; if (!o.pic && o.tall) { if (left) R[0] = Math.max(R[0], hx + o.room); else R[2] = Math.min(R[2], hx - o.room); R[3] = 560; } if (wall && !o.pic && R[2] - R[0] > 640 && !n) { R[0] = Math.max(R[0], 250); R[2] = Math.min(R[2], 960); } }
      if (o.tall && !o.pic && n > 1) { if (left) R[0] = Math.max(R[0], Math.min(hx + o.room, R[2] - 220)); else R[2] = Math.min(R[2], Math.max(hx - o.room, R[0] + 220)); }
      if (o.chip && R[1] < 104) R[1] = Math.min(104, R[3] - 170);
      // one answer needs one small cloud at the person's head: the lamp that lights up stays in sight
      if (one && n < 2 && !onBoard) { const c = n ? P[0].x : 620, s = c > 610 ? -1 : 1, near = c + s * 98; R = s < 0 ? [near - 350, 60, near, 322] : [near, 60, near + 350, 322]; if (!n) R = [450, 66, 770, 306]; }
      let put = fill(ideas, R, ground);
      // with nobody beside it, a tall picture (a timeline, a flow chart) may reach further down next to the hero, if that makes it clearly bigger
      if (!n && !o.pic && !o.tall && !one && !plots) { const T = left ? [Math.max(R[0], hx + (o.room || 130) + 40), R[1], R[2], wall ? 600 : 620] : [R[0], R[1], Math.min(R[2], hx - (o.room || 130) - 40), wall ? 600 : 620], q = fill(ideas, T, ground), at = put.length - 1; if (q[at].s > put[at].s * 1.1) { put = q; R = T; } }
      const b = put.map((a) => { const q = box(a); return [a.x + q[0] * a.s, ground - a.y + q[1] * a.s, a.x + (q[0] + q[2]) * a.s, ground - a.y + (q[1] + q[3]) * a.s]; }), bw = Math.max(...b.map((q) => q[2])) - Math.min(...b.map((q) => q[0])) + PAD * 2 + 14, bh = Math.max(...b.map((q) => q[3])) - Math.min(...b.map((q) => q[1])) + PAD * 2 + 8;
      // no bigger than what is on it
      const W0 = R[2] - R[0], H0 = R[3] - R[1], w1 = clamp(bw, Math.min(W0, 300), W0), h1 = clamp(bh, Math.min(H0, 210), H0); if (w1 < W0 - 8 || h1 < H0 - 8) { const c = wall ? clamp(590, R[0] + w1 / 2, R[2] - w1 / 2) : n === 1 ? (P[0].x > 610 ? R[2] - w1 / 2 : R[0] + w1 / 2) : (R[0] + R[2]) / 2, y = wall ? Math.max(R[1], Math.min(96, R[3] - h1)) : n > 1 ? R[3] - h1 : R[1] + (H0 - h1) * 0.35; const dx = c - (R[0] + R[2]) / 2, dy = y + h1 / 2 - (R[1] + R[3]) / 2; put = put.map((a) => ({ ...a, x: a.x + dx, y: a.y - dy })); R = [c - w1 / 2, y, c + w1 / 2, y + h1]; }
      const w = Math.round(R[2] - R[0]), h = Math.round(R[3] - R[1]), who = n ? P[n - 1] : null, tx = who ? who.x : left ? hx : hx, ty = who ? 806 - 470 * who.s : 560, name = wall && !(one && !onBoard) ? "pata" : "megh", label = name === "pata" ? `${w}|${h}` : `${w}|${h}|${Math.round(clamp(tx, R[0] - 80, R[2] + 80) - (R[0] + R[2]) / 2)}|${Math.round(Math.max(ty, R[3] + 30) - R[3])}`;
      if (!onBoard || scene !== "classroom" || o.pic || ideas.length > 1) res.push({ key: name, name, mood: "", label, art: name + "||" + label, x: (R[0] + R[2]) / 2, y: ground - R[3], s: 1, move: "", i: 0 }); res.push(...put);
    }
    for (const a of between) { const m = (P[0].x + P[1].x) / 2; res.push({ ...a, x: m, y: ground - (a.name === "red" ? 480 : 520), s: a.name === "red" ? 0.95 : 1, move: "" }); }
    if (!things.length && !people.length && party.length) res.push(...party);
    res.push(...P); for (const a of held) { const p = P[P.length - 1], m = (real1(a.name) || ["top", 0.2])[1]; res.push({ ...a, key: "held " + a.key, x: p.x, y: p.y, s: clamp(small(m), 52, 120) * p.s / H(a) }); } if (say) res.push(say); if (ask && n && !plots) { const p = P[n - 1], side = p.x > 610 ? -1 : 1; if (!ideas.length) res.push({ key: "bhabna", name: "bhabna", mood: "", label: side < 0 ? "?" : "?|1", art: "bhabna||" + side, x: p.x + side * 135, y: ground - (806 - 470), s: 1, move: "", i: 0 }); }
    const cnt = {}; for (const a of res) { cnt[a.key] = (cnt[a.key] || 0) + 1; if (cnt[a.key] > 1) a.key += "~" + cnt[a.key]; }
    root.Props.keep(key, res); done.set(key, 1); return key;
  }
  root.Place = { arrange, REAL, mid, box };
})(typeof window !== "undefined" ? window : globalThis);
