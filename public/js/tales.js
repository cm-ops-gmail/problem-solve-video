/* Topic stories. Tales.add(section, text) holds the hand-written ones (js/tales/*.js); Tales.find(topic) ranks them for
 * a chosen class / subject / chapter / topic; Tales.build(id, topic) fits one to the topic: its name and its kind
 * (definition, difference, causes, formula …) give the lines around the story. No network, no AI. */
(function (root) {
  "use strict";
  const L = [], byId = new Map(), norm = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/[‌‍]/g, "").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  function add(sec, text) {
    for (const line of text.trim().split("\n")) {
      const [keys, scene, demo, hook, ask, idea, end] = line.split(" | "), calm = scene[0] === "!", id = "t" + hash(sec + keys + hook).toString(36);
      const t = { id, sec, keys: keys.split(",").map(norm).filter(Boolean), scene: scene.replace("!", ""), calm, demo: demo.trim(), hook, ask, idea, end: end.trim() }; L.push(t); byId.set(id, t);
    }
  }
  // stories drawn for one topic only (js/drawn/*.js): "# subject | chapter number | scene | topic", then four shots "pose: line :: what is drawn"
  const own = new Map(), chapNo = (c) => (/[\d০-৯]+/.exec(String(c || "")) || [norm(c)])[0].replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d));
  const POSE = { w: ["wave", "enter"], r: ["run", "run"], t: ["think", "think"], s: ["shock", "shock"], p: ["point", "talk"], e: ["explain", "talk"], i: ["idea", "hop"], k: ["talk", "talk"], h: ["happy", "hop"], c: ["celebrate", "hop"], d: ["sad", "talk"], g: ["thumbsup", "hop"] };
  function drawn(cls, text) {
    for (const part of text.trim().split(/\n(?=# )/)) {
      const [head, ...rows] = part.trim().split("\n"), [sub, no, sc, topic] = head.slice(2).split(" | "), key = [cls, sub, no].join("|"), id = "d" + hash(key + norm(topic)).toString(36); let set = "";
      const shots = rows.map((r) => { const [a, b] = r.split(" :: "), m = /^(\w)(\d*): (.*)$/.exec(a); if (b) set = b.trim(); return { p: m[1], x: m[2] ? +m[2] : 18, text: m[3].trim(), set }; });
      const t = { id, own: 1, cls, sub, no, topic, scene: sc.replace("!", ""), calm: sc.includes("!"), demo: "", hook: shots[0].text, shots }; byId.set(id, t); if (!own.has(key)) own.set(key, []); own.get(key).push(t);
    }
  }
  // stories written for one topic (js/written/*.js), a line each: "subject | chapter number | topic | scene | opening | question | idea | ending | the main picture"; js/compose.js acts out the lines around that picture
  function written(cls, text) {
    for (const row of text.trim().split("\n")) {
      const [sub, no, topic, sc, hook, ask, idea, end, ...last] = row.split(" | "), pic = last.join(" | "), key = [cls, sub, chapNo(no)].join("|"), name = "w" + hash(key + norm(topic)).toString(36), id = byId.has(name) ? name + hash(hook).toString(36) : name /* a chapter may list one topic name twice */, calm = sc.includes("!"), h = hash(topic); let S = null; const sets = () => { if (!S) { S = root.Compose.shots({ cls, sub, ch: "", topic }, { hook, ask, idea, end, calm, demo: "", pic }); S[2] = pic.trim(); } return S; };
      const shots = [["w", hook], ["t", ask], ["e", idea], [calm ? "g" : "h", end]].map(([p, text], i) => ({ p: i === 0 && !calm ? "wrp"[h % 3] : i === 1 && !calm ? "ts"[h % 2] : p, x: 18, text, get set() { return sets()[i]; } }));
      const t = { id, own: 1, cls, sub, no, topic, scene: sc.replace("!", ""), calm, demo: "", hook, shots }; byId.set(id, t); if (!own.has(key)) own.set(key, []); own.get(key).push(t);
    }
  }
  const mine = (o) => { const l = own.get([o.cls, o.sub, chapNo(o.ch)].join("|")) || []; return o.topic ? l.filter((t) => norm(t.topic) === norm(o.topic)) : l; };
  const SEC = [[/math/i, ["math"]], [/^science/i, ["phy", "che", "bio", "sci", "geo"]], [/physics/i, ["phy", "math"]], [/chemistry/i, ["che", "phy"]], [/biology/i, ["bio"]], [/ict|information/i, ["ict"]], [/global studies/i, ["civ", "his", "geo", "eco"]], [/geography/i, ["geo"]], [/islamic|history/i, ["his"]], [/civics/i, ["civ", "his"]], [/bangla /i, ["ban"]], [/english/i, ["eng"]], [/./, ["eco"]]];
  const secsOf = (sub) => (SEC.find(([re]) => re.test(sub || "x")) || SEC[SEC.length - 1])[1];
  // a key counts only from the start of a word; a very short one must be the whole word
  const cache = new Map();
  function hit(text, k) { if (!text.includes(k)) return false; let re = cache.get(k); if (!re) cache.set(k, (re = new RegExp("(?:^|[^\\p{L}\\p{M}\\p{N}])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (k.length < 5 ? "(?:এর|ের|র|ে|তে|কে|ও|s)?(?![\\p{L}\\p{M}\\p{N}])" : ""), "u"))); return re.test(text); }
  const best = (text, t) => t.keys.reduce((m, k) => (k.length > m && hit(text, k) ? k.length : m), 0);
  function find(o, n = 6) { // {cls, sub, ch, topic} -> the best stories first
    const a = norm(o.topic), b = norm(o.ch), S = secsOf(o.sub), r = [];
    for (const t of L) { const i = S.indexOf(t.sec); if (i < 0) continue; const x = a ? best(a, t) : 0, y = b ? best(b, t) : 0; if (x || y) r.push({ t, s: (x * 3 + (x > 3 ? 36 : 0) + y * 1.6) * (i ? 0.62 : 1) + (S.length - i) * 0.4 }); }
    if (/physics/i.test(o.sub || "") && r.some((x) => x.t.sec === "phy")) for (const x of r) if (x.t.sec === "math") x.s *= 0.15; const D = mine(o); if (D.length && n < 0) return D; if (D.length) n = Math.max(0, n - D.length);
    if (a) for (const x of r) if (fits(x.t, o)) x.s *= 1.6; r.sort((p, q) => q.s - p.s); return D.concat((n < 0 ? r.filter((x) => x.s >= r[0].s * 0.8).slice(0, -n) : r.slice(0, n)).map((x) => x.t));
  }
  const near = (o, n = 4) => find(o, -n); // only those that suit the topic about as well as the best one
  // a picture for one line of a lesson: a story of the same subject that names the thing, or else a sign for a word in it
  const SIGN = [["⚔️", "যুদ্ধ|সৈন্য|আক্রমণ"], ["🗳️", "নির্বাচন|ভোট"], ["⚖️", "আইন|বিচার|আদালত|ন্যায়"], ["🏛️", "সরকার|রাষ্ট্র|সংসদ|প্রশাসন|মন্ত্রী"], ["👑", "রাজা|সম্রাট|সুলতান|নবাব|শাসক"], ["🌐", "আন্তর্জাতিক|বিশ্ব|জাতিসংঘ"], ["💰", "টাকা|অর্থনীতি|অর্থনৈতিক|আয়|মূলধন|মুনাফা|ঋণ"], ["🏦", "ব্যাংক"], ["🏭", "শিল্প|কারখানা|উৎপাদন"], ["🛒", "বাজার|ক্রেতা|বিক্রেতা|পণ্য"], ["🚢", "রপ্তানি|আমদানি|জাহাজ|বন্দর"], ["🌾", "কৃষি|কৃষক|ধান|ফসল|জমি"], ["🌳", "গাছ|বন|উদ্ভিদ|পরিবেশ"], ["🍃", "পাতা|সালোকসংশ্লেষণ"], ["💧", "পানি|জল|তরল"], ["🌊", "নদী|বন্যা|সমুদ্র|জোয়ার"], ["🌧️", "বৃষ্টি|জলবায়ু|আবহাওয়া"], ["☀️", "সূর্য|সৌর|তাপ"], ["💡", "আলো|বিদ্যুৎ"], ["🔥", "আগুন|দহন|জ্বালানি"], ["🩸", "রক্ত"], ["❤️", "হৃৎপিণ্ড|হৃদপিণ্ড|হৃদরোগ"], ["🧠", "মস্তিষ্ক|স্নায়ু"], ["🦠", "রোগ|জীবাণু|ভাইরাস|ব্যাকটেরিয়া"], ["🏥", "হাসপাতাল|চিকিৎসা|স্বাস্থ্য"], ["💉", "টিকা|ওষুধ"], ["🍚", "খাদ্য|খাবার|পুষ্টি"], ["🐄", "প্রাণী|পশু"], ["🐟", "মাছ|মৎস্য"], ["🧪", "এসিড|দ্রবণ|বিক্রিয়া|ক্ষার"], ["⚛️", "পরমাণু|অণু|ইলেকট্রন|আয়ন"], ["🧬", "জিন|ডিএনএ|বংশ"], ["💻", "কম্পিউটার|সফটওয়্যার|প্রোগ্রাম"], ["📱", "মোবাইল|যোগাযোগ|ইন্টারনেট"], ["🏫", "শিক্ষা|বিদ্যালয়|স্কুল"], ["📖", "বই|গল্প|কবিতা|সাহিত্য|লেখক|কবি"], ["🗣️", "ভাষা|কথা"], ["👨‍👩‍👧", "পরিবার|সমাজ|মা|বাবা"], ["👧", "শিশু|কন্যা"], ["👩", "নারী|মহিলা"], ["👥", "মানুষ|জনগণ|জনসংখ্যা|নাগরিক"], ["🤝", "সহযোগিতা|চুক্তি|সাহায্য|ঐক্য"], ["🏙️", "শহর|নগর"], ["🛤️", "রাস্তা|পরিবহন|রেল"], ["🗺️", "দেশ|অঞ্চল|সীমান্ত|ভূমি"], ["📅", "সাল|খ্রিষ্টাব্দ|দিবস"], ["🎯", "লক্ষ্য|উদ্দেশ্য"], ["✊", "আন্দোলন|প্রতিবাদ|সংগ্রাম|অধিকার"]].map(([e, w]) => [e, new RegExp("(?:^|[^\\p{L}\\p{M}])(" + w + ")(?:টি|টা|গুলো|গুলি|দের|সমূহ)?(?:এর|ের|র|কে|ে|তে|য়|য়|েও|ও|ই)?(?![\\p{L}\\p{M}])", "u")]);
  function picture(text, secs, not, calm) {
    const s = norm(String(text).replace(/\$[^$]*\$/g, " ")); let top = null, m = 6;
    if (secs) for (const t of L) { if (!secs.includes(t.sec) || t.demo === not || /^(?:flow|show|say|vs|tree|cycle)/.test(t.demo) && t.sec !== secs[0] || /\{N\}/.test(t.demo)) continue; const k = best(s, t); if (k > m) { m = k; top = t; } } if (top) return top.demo;
    for (const [e, re] of SIGN) { const x = re.exec(s); if (x) return `show:${e},${x[1].trim()}`; } void calm; return "";
  }
  // nothing chosen: the words of the question decide, and only when they are clear
  function guess(text) { const s = norm(text); let top = null, m = 0; for (const t of L) { const h = t.keys.filter((k) => k.length > 4 && hit(s, k)), v = h.reduce((a, k) => a + k.length, 0) + (h.length > 1 ? 8 : 0); if (v > m) { m = v; top = t; } } return m >= 12 ? top : null; }

  // what the topic asks for, read from its name
  const KIND = [
    ["diff", /পার্থক্য|তুলনা|বনাম|সম্পর্ক/, "তুলনা", "মিল কোথায়, অমিল কোথায়?", ["দুটোকে পাশাপাশি রাখলেই পার্থক্যটা চোখে পড়ে।", "একটা করে বৈশিষ্ট্য ধরে মিলিয়ে যাও।"], "দুটো আর গুলিয়ে যাবে না!"],
    ["type", /প্রকার|শ্রেণিবিভাগ|শ্রেণিবিন্যাস|ধরন|ভেদ/, "প্রকারভেদ", "মোট কয় ভাগ?", ["কিসের ভিত্তিতে ভাগ হলো, সেটা আগে দেখো।", "প্রতিটা ভাগের সাথে একটা উদাহরণ রাখো।"], "সব কটা ভাগ এখন মুখে মুখে!"],
    ["effect", /প্রভাব|ফলাফল|পরিণতি|অসুবিধা|ক্ষতিকর|সমস্যা/, "প্রভাব", "এর ফলে কী হয়?", ["একটা ঘটনা, তার পেছনে কয়েকটা ফল।", "কার উপর প্রভাব পড়ছে, সেটা ধরো।"], "কারণ থেকে ফল, পুরো পথটা পরিষ্কার!"],
    ["cause", /কারণ|পটভূমি|কেন/, "কারণ", "আসল কারণটা কী?", ["প্রতিটা ঘটনার পেছনে একাধিক কারণ থাকে।", "কোন কারণটা আগে, কোনটা পরে?"], "কারণগুলো এবার সাজানো আছে মাথায়!"],
    ["solve", /প্রতিকার|প্রতিরোধ|সমাধানের উপায়|উপায়|করণীয়|মোকাবিলা|সংরক্ষণ|ব্যবস্থাপনা/, "করণীয়", "তাহলে উপায় কী?", ["সমস্যা জানলে সমাধানের দরজাও খোলে।", "কে কী করবে, আলাদা করে ভাবো।"], "উপায় জানা, এবার কাজে নামার পালা!"],
    ["value", /গুরুত্ব|তাৎপর্য|প্রয়োজনীয়তা|ভূমিকা|সুবিধা|অবদান|উদ্দেশ্য|আবশ্যকতা/, "গুরুত্ব", "এটা না থাকলে কী হতো?", ["না থাকলে কী হতো ভাবলেই গুরুত্ব বোঝা যায়।", "প্রতিটা কথার সাথে একটা বাস্তব উদাহরণ রাখো।"], "গুরুত্ব বোঝা হয়ে গেছে!"],
    ["trait", /বৈশিষ্ট্য|ধর্ম|গুণাবলি|উপাদান|মূলনীতি|নীতি/, "বৈশিষ্ট্য", "কী দেখে চিনব?", ["চেনার চিহ্নগুলো একে একে ধরো।", "বৈশিষ্ট্যগুলো নিজের ভাষায় বলে দেখো।"], "এখন দেখলেই চেনা যাবে!"],
    ["proof", /প্রমাণ|উপপাদ্য|প্রতিপাদন/, "প্রমাণ", "কেন সত্যি, দেখাব কীভাবে?", ["জানা কথা থেকে এক এক ধাপ এগোই।", "প্রতি ধাপের পেছনে একটা কারণ থাকবে।"], "প্রমাণ শেষ, আর সন্দেহ নেই!"],
    ["calc", /সূত্র|নির্ণয়|সমীকরণ|গাণিতিক|হিসাব|গণনা|সমস্যাবলি|রাশিমালা|মান /, "হিসাব", "কোন সূত্রটা লাগবে?", ["কী দেওয়া আছে, কী চাই, আগে আলাদা করো।", "একক আর চিহ্ন দুটোই দেখে নাও।"], "সূত্রটা এখন হাতের মুঠোয়!"],
    ["lab", /পরীক্ষা|পরিমাপ|ব্যবহারিক|অঙ্কন|শনাক্ত/, "হাতে-কলমে", "নিজে করে দেখব?", ["ধাপ উল্টালে ফলও উল্টে যায়, তাই ক্রম মনে রাখো।", "কী দেখছ, সাথে সাথে লিখে রাখো।"], "নিজের হাতে করা, আর ভুলব না!"],
    ["how", /প্রক্রিয়া|ধাপ|পদ্ধতি|কৌশল|কার্যাবলি|কার্যপ্রণালি|গঠন প্রণালি|কাজ|নিয়ম|ব্যবহার|প্রয়োগ/, "ধাপে ধাপে", "প্রথমে কী হয়, তারপর?", ["একটা ধাপ শেষ হলে তবেই পরেরটা।", "ধাপগুলোর ক্রমটাই আসল।"], "পুরো ধাপগুলো এখন হাতের মুঠোয়!"],
    ["part", /গঠন|অংশ|কাঠামো|অঙ্গ|স্তর/, "গঠন", "ভেতরে কী কী আছে?", ["প্রতিটা অংশের নামের সাথে তার কাজও জানো।", "বাইরে থেকে ভেতরে, একে একে দেখো।"], "ভেতরের সবটা চেনা হয়ে গেল!"],
    ["past", /যুদ্ধ|আন্দোলন|বিদ্রোহ|বিজয়|শাসন|সাম্রাজ্য|সাল|ইতিহাস|বিকাশ|উত্থান|পতন|জীবনী/, "ঘটনা", "কবে, কোথায়, কেন?", ["সাল, স্থান, মানুষ, তিনটা একসাথে মনে রাখো।", "আগে কী ঘটেছিল, সেটা না জানলে গল্পটা অর্ধেক।"], "ঘটনার সুতোটা এবার পরিষ্কার!"],
    ["what", /ধারণা|পরিচিতি|সংজ্ঞা|কী|পরিচয়/, "মূল ধারণা", "এক কথায় এটা কী?", ["আগে মানেটা ধরো, নাম আপনিই মনে থাকবে।", "নিজের ভাষায় বলতে পারলেই বোঝা হয়েছে।"], "মূল ধারণাটা এখন পরিষ্কার!"],
    ["any", /./, "আজকের বিষয়", "আসল কথাটা কোথায়?", ["চেনা একটা উদাহরণের সাথে মিলিয়ে দেখো।", "ছোট ছোট ভাগে ভাগ করলেই সহজ।"], "পুরোটা বোঝা হয়ে গেছে!"],
  ];
  const kindOf = (topic) => KIND.find((k) => k[1].test(String(topic || "").normalize("NFC"))) || KIND[KIND.length - 1];
  const short = (s, n) => { s = String(s || "").replace(/\s*[([].*?[)\]]\s*/g, " ").replace(/^\s*(?:অধ্যায়|Unit)?\s*[০-৯\d.]+\s*[:.)-]\s*/, "").trim(); if (s.length <= n) return s; const c = s.slice(0, n).replace(/\s+\S*$/, ""); return c.replace(/[,;:ও-]\s*$/, "") + "…"; };
  /* A shared story is only told when it covers what the topic's name is about. Otherwise the topic is told in lines of its own:
   * its name, what is asked about it (cause, difference, steps ...) and the subject, so no other topic's facts slip in. */
  const PLAIN = `
sci lab|ল্যাবে আজ একটাই কাজ: “{T}”। {N} হাতা গুটাল!|এটা ঠিকমতো বুঝব কীভাবে?|বুঝে গেছে! শুধু চশমাটা এখনো উল্টো পরা।
sci classroom|স্যারের টেবিলে চিরকুট: “{T}”। সবাই তাকাল {N} এর দিকে!|আমাকেই কেন?|চিরকুটের উল্টো পিঠে লেখা: কাল পরীক্ষা!
sci home|টর্চ হাতে {N} খুঁজছে “{T}” রহস্যের সমাধান!|সূত্রটা কোথায় লুকিয়ে?|পাওয়া গেল বইয়ের ঠিক পরের পাতায়!
sci field|বিজ্ঞান মেলায় {N} এর স্টল: “{T}”!|দর্শক প্রশ্ন করলে কী বলব?|সবাই বুঝল, পুরস্কার পেল পাশের চটপটির দোকান!
math classroom|বোর্ডে লেখা উঠল “{T}”। চক এখন {N} এর হাতে!|শুরুটা কোথা থেকে?|হয়ে গেছে! শার্টটাও এখন চকের মতো সাদা।
math market|{N} বাজি ধরল, “{T}” আজই শিখবে!|হারলে সিঙ্গারা খাওয়াবে কে?|বাজি জিতেও সিঙ্গারার বিল দিতে হলো!
math night|রাত বারোটা। {N} আর “{T}” মুখোমুখি!|কে আগে হার মানবে?|জিতে গেল {N}, হেরে গেল ঘুম!
math field|স্যার বললেন, “{T}” যে পারবে, তার আগে ছুটি!|ধাপগুলো কী কী?|ছুটির খুশিতে ব্যাগটাই ফেলে গেল {N}!
bio lab|মাইক্রোস্কোপে চোখ রেখে {N} খুঁজছে “{T}”!|কাচের নিচে ওটা কী?|দেখা গেল নিজের চোখের পাপড়িও!
bio village|শিক্ষাসফরে খাতায় একটাই বিষয়: “{T}”!|প্রকৃতি থেকে উত্তর মিলবে?|উত্তর মিলল, সাথে তিনটা মশার কামড়!
bio classroom|ডাক্তার আপা এসে বোর্ডে লিখলেন “{T}”!|কে বলতে পারবে?|এবার {N} নিজেই সবাইকে বোঝাচ্ছে!
biz market|দোকান খুলেই {N} আটকে গেল: “{T}”!|না বুঝলে ব্যবসা চলবে?|বোঝা শেষ, এখন শুধু ক্রেতা দরকার!
biz office|হিসাবের খাতার প্রথম পাতায় লেখা “{T}”।|এটা না জানলে কী ক্ষতি?|লাভ হলো জ্ঞান, খরচ হলো তিন কাপ চা!
biz office|চাকরির শর্ত একটাই: “{T}” বোঝাতে হবে!|কোথা থেকে শুরু করি?|চাকরি পাকা! প্রথম কাজ চা বানানো।
biz market|বাজারের মাঝখানে তর্ক, বিষয় “{T}”!|কার কথা ঠিক?|তর্ক শেষ, সবাই এখন একই দলে!
hum home|দাদুর পুরোনো সিন্দুকে একটা খাতা, উপরে লেখা “{T}”!|ভেতরে কী লেখা?|পড়া শেষ, দাদু বললেন: এবার তুমি লেখো!
hum classroom|জাদুঘরে ঢুকে {N} থমকে দাঁড়াল: “{T}”!|এর পেছনের কথাটা কী?|গল্পে ডুবে শেষ বাসটাই মিস!
hum village|পাড়ার বৈঠকে আজকের বিষয় “{T}”।|সবাই কি একই কথা ভাবে?|বৈঠক শেষ, এবার সবাই একমত!
hum classroom|ক্লাসে বিতর্ক, বিষয় “{T}”!|যুক্তি কোথায় পাব?|জিতল {N} এর দল, গলাটা শুধু বসে গেল!
ict complab|{N} কম্পিউটার চালু করতেই পর্দায় উঠল “{T}”!|এটা কি ভাইরাস?|ভাইরাস না, এটা আগামীকালের পরীক্ষা!
ict home|বন্ধুর মেসেজ: “{T}” বুঝিয়ে দে, এখনই!|এক মেসেজে বোঝাব কীভাবে?|এত বোঝানোর পর উত্তর এল: হুম।
ict complab|কম্পিউটার ল্যাবে চ্যালেঞ্জ: “{T}”!|সার্চ না করে পারব?|পারল! আর ঠিক তখনই বিদ্যুৎ গেল।
geo hills|মানচিত্র হাতে {N} বেরোল খুঁজতে: “{T}”!|কোন দিকে যাব?|সব চেনা হলো, শুধু বাড়ির পথটা ভুলে গেছে!
geo hills|পাহাড়ের চূড়ায় বসে স্যারের প্রশ্ন: “{T}”!|উপর থেকে কি সব দেখা যায়?|উত্তর জানা, এবার নামবে কে?
geo river|নৌকায় বসে মাঝি জানতে চাইল “{T}”!|বইয়ে কী যেন ছিল?|মাঝি খুশি, ভাড়া অর্ধেক!
lang classroom|বইয়ের তাক থেকে একটা বই পড়ল, খোলা পাতায় “{T}”!|পাতাটা কি আমাকেই ডাকছে?|পড়তে পড়তে লাইব্রেরির দরজা বন্ধ!
lang classroom|নাটকের মহড়ায় {N} এর অংশ: “{T}”!|না বুঝে বলব কীভাবে?|হাততালি পড়ল, পর্দাটাও পড়ল মাথায়!
lang village|ডাকপিয়ন একটা খাম দিল, ভেতরে শুধু লেখা “{T}”।|কে পাঠাল, কেন?|পাঠিয়েছিলেন ক্লাসের স্যার!
calm classroom|আজ মন দিয়ে জানব “{T}”।|কোথা থেকে শুরু করি?|জানলাম, এবার মনে রাখার পালা।
calm village|দাদু পাশে বসিয়ে বললেন, আজকের কথা “{T}”।|কথাটা এত জরুরি কেন?|কথাগুলো মনে গেঁথে রইল।
calm home|পুরোনো একটা বই খুলল {N}, পাতায় লেখা “{T}”।|এর ভেতরের কথাটা কী?|জেনে রাখা আর মনে রাখা, দুটোই আমাদের দায়িত্ব।`.trim().split("\n").map((l) => { const [a, hook, ask, end] = l.split("|"), [g, scene] = a.split(" "); return { g, scene, hook, ask, end }; });
  const LEAD = { diff: "একই মাপকাঠিতে দুটোকে পাশাপাশি বসালেই পার্থক্য ধরা পড়ে।", type: "আগে ভাগের ভিত্তি, তারপর প্রতিটা ভাগের পরিচয়।", effect: "একটা ঘটনা থেকে কী কী ফল হয়, একে একে দেখি।", cause: "ঘটনার আগে কী ছিল, সেখানেই কারণ লুকিয়ে।", solve: "আগে সমস্যাটা ধরি, তারপর একে একে উপায়।", value: "কোথায় কাজে লাগে, সেটা দেখলেই গুরুত্ব পরিষ্কার।", trait: "যে চিহ্নগুলো দেখে চেনা যায়, সেগুলোই আসল।", proof: "যা জানা আছে, সেখান থেকে ধাপে ধাপে এগোই।", calc: "কী দেওয়া আছে আর কী চাই, এই দুটোই পথ দেখায়।", lab: "ঠিক ক্রমে কাজ, আর যা দেখি তা লিখে রাখা।", how: "কোন ধাপের পর কোনটা, সেটাই মূল কথা।", part: "কোন অংশ কোথায় আছে আর কী কাজ করে, সেটাই দেখি।", past: "কে, কবে, কোথায়, কেন: এই চারটাই গল্পের খুঁটি।", what: "সহজ ভাষায় মানেটা ধরি, তারপর উদাহরণ।", any: "ছোট ছোট ভাগে ভেঙে একে একে দেখি।" };
  const DULL = /^(?:ও|এবং|বা|এর|র|the|of|and|in|to|a|an|for|মধ্যে|মধ্যকার|দ্বারা|সাথে|সঙ্গে|জন্য|বিভিন্ন|কতিপয়|আলোকে|হিসেবে|হিসাবে|ভিত্তিতে|মৌলিক|সাধারণ|পরিচিতি|আলোচনা|বিষয়|বিষয়ক|সংক্রান্ত|সম্পর্কিত|নির্ণয়|বিশ্লেষণ|ব্যাখ্যা|অর্জন|দিক|ক্ষেত্র|ক্ষেত্রে|.)$/u;
  const GEN = [...KIND.slice(0, -1).flatMap((k) => k[1].source.split("|"))].map((w) => w.trim()).filter((w) => w.length > 2);
  function fits(t, o) {
    const s = norm(o.topic || o.ch), W = s.split(/[\s,.;:()[\]'"“”‘’/–-]+/u).filter((w) => w && !DULL.test(w)), core = W.filter((w) => !GEN.some((g) => w.startsWith(norm(g)) && w.length - norm(g).length < 5)), use = core.length ? core : W, keys = t.keys.filter((k) => hit(s, k)).flatMap((k) => norm(k).split(/\s+/)); if (!use.length) return true;
    return use.filter((w) => keys.some((k) => k.length > 1 && w.startsWith(k))).length / use.length >= 0.5;
  }
  function plain(t, o) { const g = t.calm ? "calm" : root.Compose.side(o.sub || ""), l = PLAIN.filter((p) => p.g === g), h = hash([o.sub, o.ch, o.topic].join("|")), p = l[h % l.length] || PLAIN[0], T = short(o.topic || o.ch, 38), put = (x) => x.replace("{T}", () => T); return { ...t, plain: 1, scene: p.scene, demo: "", hook: put(p.hook), ask: p.ask, idea: LEAD[kindOf(o.topic || o.ch)[0]], end: p.end }; }
  // a shared story line acted out with the people and things of this very topic (js/compose.js)
  const kept = new Map(); function composed(t, o) { const key = [t.id, o.cls, o.sub, o.ch, o.topic].join("|"); let r = kept.get(key); if (!r) { if (!fits(t, o)) t = plain(t, o); const S = root.Compose.shots(o, t), h = hash(key); r = { id: t.id, own: 1, cls: o.cls, sub: o.sub, no: o.ch, topic: o.topic || o.ch, scene: root.Where ? root.Where.pick({ ...t, sub: o.sub, ch: o.ch, topic: o.topic || o.ch }) : t.scene, calm: t.calm, hook: t.hook, demo: "", shots: [["w", t.hook], ["t", t.ask], ["e", t.idea], [t.calm ? "g" : "h", t.end]].map(([p, text], i) => ({ p: i === 0 && !t.calm ? "wrp"[h % 3] : i === 1 && !t.calm ? "ts"[h % 2] : p, x: 18, text, set: S[i] })) }; if (kept.size > 400) kept.clear(); kept.set(key, r); } return r; }
  // the place of this one story: its own drawing, with the things it speaks of in it (js/own-places.js)
  const placeOf = (t) => (root.Own ? root.Own.id(t.scene, { cls: t.cls, sub: t.sub, ch: t.no, topic: t.topic, hook: t.shots[0].text, ask: t.shots[1].text, idea: t.shots[t.shots.length - 2].text, end: t.shots[t.shots.length - 1].text, calm: t.calm, sets: t.shots.map((s) => s.set).join(" ") }) : t.scene);
  function acted(t) {
    const say = (s) => s.replace(/[“”"]/g, ""), k = kindOf(t.topic), h = hash(t.topic), T = short(t.topic, 30), B = t.shots.map((s) => ({ pose: POSE[s.p][0], move: POSE[s.p][1], x: s.x, set: s.set, caption: s.text, say: say(s.text) })), n = B.length;
    // every story stands in its own way: the main idea and the ending do not always have the same pose; grave topics stay calm
    const own = hash([t.sub, t.no, t.topic, t.shots[0].text].join("|")), turn = (i, was, l) => { if (t.shots[i].p === was) [B[i].pose, B[i].move] = l[(own >>> (i === n - 1 ? 5 : 2)) % l.length]; };
    turn(n - 2, "e", t.calm ? [["explain", "talk"], ["neutral", "talk"], ["think", "talk"]] : [["explain", "talk"], ["idea", "talk"], ["thumbsup", "talk"], ["happy", "talk"], ["neutral", "talk"]]); if (!t.calm) turn(n - 1, "h", [["happy", "hop"], ["celebrate", "hop"], ["thumbsup", "hop"]]);
    B[1].light = "tense"; Object.assign(B[0], { prop: "none", guest: "none", chip: T, chipColor: ["purple", "blue", "orange", "green"][h % 4] }); if (!t.calm && B[1].pose === "shock") B[1].fx = "shock"; Object.assign(B[n - 2], { chip: "মূল কথা", chipColor: "green", ...(t.calm ? {} : { fx: "idea" }) }); if (!t.calm) Object.assign(B[n - 1], { chip: "বুঝে গেছি!", chipColor: "green", fx: "party" });
    return { id: t.id, shots: t.shots, name: t.hook.replace(/\{N\}(?:\s(?:এর|কে|ও))?\s*/g, "").slice(0, 60), scene: placeOf(t), demo: "", tale: 1, own: 1, calm: t.calm, sets: [B[n - 2], B[n - 1], B[0]].map((b) => ({ set: quiet(b.set), x: b.x })),
      open: B.slice(0, n - 2), doubt: [], idea: [], mid: k[4].map((c, i) => ({ pose: i ? "explain" : "point", move: "talk", x: B[n - 2].x, set: quiet(B[i ? 0 : n - 2].set), caption: c, say: c })), win: [{ ...B[n - 2], light: "warm" }, { ...B[n - 1], light: "warm" }] };
  }
  // while the lesson itself is told nobody else talks
  const quiet = (s) => s.split(";").map((x) => { const m = /^\s*([a-z]+)(\.\w+)?=.*?(@.*)$/.exec(x); return m && root.Props && root.Props.WHO[m[1]] ? m[1] + (m[2] === ".talk" ? "" : m[2] || "") + m[3] : x.trim(); }).join("; ");
  // the situation in the form Stories.stage understands
  function build(id, topic) {
    const t = byId.get(id); if (!t) return null; if (t.own) return acted(t); if (root.Compose && topic && (topic.topic || topic.ch)) return acted(composed(t, topic)); const name = (topic && (topic.topic || topic.ch)) || "", k = kindOf(name), h = hash(name || id), T = short(name, 46), D = t.demo, flip = h % 2, me = flip ? 75 : 25, say = (s) => s.replace(/[“”"]/g, "");
    const ENTER = ["enter", "walk", "enter", "run"][h % 4], glad = ["happy", "celebrate", "thumbsup"][h % 3];
    const s = { id: t.id, name: t.hook.replace(/\{N\}(?:\s(?:এর|কে|ও))?\s*/g, "").slice(0, 60), scene: t.scene, demo: D, tale: 1, calm: t.calm,
      open: [{ prop: "none", guest: "none", pose: ENTER === "run" ? "run" : ENTER === "walk" ? "walk" : "wave", move: t.calm ? "enter" : ENTER, x: ENTER === "walk" ? me - 14 : me, demo: D, caption: t.hook, say: say(t.hook), ...(T ? { chip: short(name, 30), chipColor: ["purple", "blue", "orange", "green"][h % 4] } : {}) },
        t.calm ? { pose: "think", move: "think", x: 50, caption: t.ask, say: say(t.ask) } : { face: h % 3 ? "shock" : "worry", caption: t.ask, say: say(t.ask) }],
      doubt: [{ pose: "think", move: "think", x: me, bubble: ["thought", k[3]], say: T ? `${T}। ${k[3]}` : k[3] }],
      idea: [{ pose: "explain", move: t.calm ? "talk" : "hop", x: 100 - me, demo: D, caption: t.idea, say: say(t.idea), chip: "মূল কথা", chipColor: "green", ...(t.calm ? {} : { fx: "idea" }) }],
      mid: [{ pose: "point", x: me, demo: D, caption: k[4][h % 2], say: k[4][h % 2] }, { pose: t.calm ? "explain" : "thumbsup", move: "walk", x: 44, caption: k[4][1 - (h % 2)], say: k[4][1 - (h % 2)] }],
      win: t.calm ? [{ pose: "explain", x: me, demo: D, caption: t.end, say: say(t.end) }]
        : [{ pose: glad, move: "hop", x: 100 - me, demo: D, fx: "party", caption: T && T.length < 34 ? `${T}: ${k[5]}` : k[5], say: k[5], chip: "বুঝে গেছি!", chipColor: "green" }, { face: ["gray", "worry", "shock"][h % 3], caption: t.end, say: say(t.end) }] };
    return s;
  }
  root.Tales = { add, drawn, written, mine, find, near, fits, picture, guess, build, get: (id) => byId.get(id) || null, kindOf, secsOf, short, get list() { return L; } };
})(typeof window !== "undefined" ? window : globalThis);
