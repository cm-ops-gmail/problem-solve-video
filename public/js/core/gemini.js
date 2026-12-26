// The optional Gemini maker. Nothing here runs unless the person presses a Gemini button in the page.
// Text model -> the story and, in the free way, every scene as SVG code (played by public/js/drawn.js); image model -> one painted picture per shot, with the character's pictures as reference; video model -> the picture moves.
// The same file runs in the local server (lib/gemini.js) and in the browser (public/js/cloud.js). What differs is given as io:
// {base, fast, request(url,{method,key,body,signal}) -> {status, body: bytes}, sha(...parts), getKey(), setKey(key), read(path) -> text|null, write(path, text), has(path),
//  savePicture(base64, path), small(path) -> base64 PNG, first(path) -> base64 JPEG, frames(bytes, id) -> {id,n,fps}, sheet(docs, list, signal) -> {faults, jpg: base64}, log(text)}

export const MODELS = { story: ["gemini-3.8-flash", "gemini-helium", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"], draw: ["gemini-helium", "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite"], // free of charge with a free key; each has its own daily limit, so the next one takes over
  image: "gemini-nano-banana-3", video: "gemini-omni-1.2-flash" };
export const PRICE = { picture: 0.0504, second: 0.07 }; // US dollars: a 2K picture, a second of 720p video (Google's price list, December 2026)
const bad = (code, m) => Object.assign(new Error(m), { code }), sleep = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); if (signal) signal.addEventListener("abort", () => { clearTimeout(t); no(new Error("বাতিল করা হয়েছে")); }, { once: true }); });
const txt = (b) => new TextDecoder().decode(b);

// ---------- talking to Google ----------
function explain(status, text, words) {
  if (words && status === 429) return "Gemini-র আজকের ফ্রি সীমা আপাতত শেষ। কয়েক মিনিট পরে বা কাল আবার চেষ্টা করো।";
  if (/API[_ ]?key/i.test(text) || status === 401) return "Google এই Gemini API key নেয়নি। key-টা আবার দেখে দাও।";
  if (/billing|free.?tier|FAILED_PRECONDITION|limit: 0\b/i.test(text)) return words ? "এই key দিয়ে Gemini-র লেখার মডেল চালানো যাচ্ছে না। AI Studio-তে নতুন একটা key বানিয়ে দেখো।" : "ফ্রি key দিয়ে Gemini ছবি বা ক্লিপ আঁকে না, তার জন্য billing লাগে। ফ্রি উপায়: “ছবি বসাও” চেপে Gemini অ্যাপে বানানো ছবি দাও।";
  if (status === 429) return "Gemini-র সীমা আপাতত শেষ। কিছুক্ষণ পরে আবার চেষ্টা করো, অথবা AI Studio-তে billing ও সীমা দেখো।";
  if (status === 403) return "এই key দিয়ে মডেলটা ব্যবহারের অনুমতি নেই।"; if (status === 404) return "এই Gemini মডেলটা এই key-তে পাওয়া যাচ্ছে না।";
  if (status >= 500) return "Gemini এখন ব্যস্ত। একটু পরে আবার চেষ্টা করো।"; return "Gemini রাজি হয়নি: " + text.slice(0, 220);
}
async function call(p, o) {
  for (let a = 0; ; a++) {
    let r; try { r = await o.io.request(/^https?:/.test(p) ? p : o.io.base + p, o); } catch (e) { if (o.signal && o.signal.aborted) throw e; throw bad(502, `Gemini-তে পৌঁছানো গেল না (${e.message})। ইন্টারনেট দেখো।`); }
    if (r.status < 300) return r.body;
    let m = ""; try { const j = JSON.parse(txt(r.body)), e = (Array.isArray(j) ? j[0] : j).error || {}; m = `${e.status || ""} ${e.message || ""}`.trim(); } catch { m = "HTTP " + r.status; }
    if ((r.status === 503 || (r.status === 429 && !/per.?day|limit: 0\b/i.test(m) && (o.words || !/billing|free.?tier/i.test(m)))) && a < (o.words ? (r.status === 503 ? 0 : 1) : 3)) { await sleep((o.io.fast ? 20 : 6000) * 2 ** a, o.signal); continue; } // refused requests are not charged
    throw Object.assign(bad(r.status === 429 ? 429 : 422, explain(r.status, m, o.words)), { status: r.status, said: m });
  }
}
const ask = async (o, body) => { let j = JSON.parse(txt(await call("/interactions", { ...o, method: "POST", body }))); for (let n = 0; j.status === "in_progress" && j.id && n < 200; n++) { await sleep(4000, o.signal); j = JSON.parse(txt(await call("/interactions/" + encodeURIComponent(j.id), o))); } if (j.status === "failed") throw bad(422, "Gemini এটা বানাতে পারেনি। প্রম্পট একটু বদলে আবার চেষ্টা করো।"); return j; };
const given = (j, type) => (j.steps || []).filter((s) => s.type === "model_output").flatMap((s) => s.content || []).filter((c) => c.type === type);

const needKey = async (io) => { const k = await io.getKey(); if (!k) throw bad(400, "আগে Gemini API key দাও।"); return k; };

// ---------- story ----------
const SCENES = ["village", "river", "rain", "classroom", "lab", "city", "field", "market", "night", "space", "hills", "beach"], MOVES = ["talk", "enter", "run", "walk", "think", "hop", "shock", "leave"], FACES = ["none", "shock", "worry", "happy", "gray"];
const S = (description, more) => ({ type: "string", description, ...more }), CAMS = ["in", "out", "left", "right", "still", "shake"], POSES = ["neutral", "talk", "explain", "point", "think", "idea", "happy", "celebrate", "thumbsup", "wave", "shock", "worried", "sad", "walk", "run", "sit", "write"];
const SCHEMA = { type: "object", required: ["subject", "title", "cast", "places", "shots"], properties: {
  subject: S("English, written FIRST, 60 to 150 words: what the given text is really about. Name every real thing in it (objects, people, places, substances, parts), every number with its unit and what it belongs to, how the things act on each other (direction, order, cause and effect, bigger or smaller), and how this looks in reality or in a correct textbook figure"),
  title: S("Bangla title of the video, at most 6 words"),
  cast: { type: "array", maxItems: 2, items: { type: "object", required: ["id", "name", "look"], properties: { id: S("short latin id"), name: S("Bangla name"), look: S("English: age, build, face, hair, exact clothes and colours, so every picture shows the same person") } } },
  places: { type: "array", minItems: 1, maxItems: 4, items: { type: "object", required: ["id", "look"], properties: { id: S("short latin id"), look: S("English: the place in detail, Bangladeshi setting, light, weather, fixed objects") } } },
  shots: { type: "array", minItems: 5, maxItems: 26, items: { type: "object", required: ["when", "step", "place", "hero", "others", "pose", "shows", "picture", "motion", "camera", "key", "caption", "say", "thought", "chip", "scene", "move", "face", "set"], properties: {
    when: S("open = before the question; step = picture shown while the given solution step is explained; between = short story line just before that step; end = after the answer", { enum: ["open", "step", "between", "end"] }), step: { type: "integer", description: "number of the solution step for step and between, otherwise 0" },
    place: S("id of a place"), hero: { type: "boolean", description: "is the hero in the picture" }, others: { type: "array", items: { type: "string" }, description: "ids of cast members in the picture" }, pose: S("closest pose of the hero", { enum: POSES }),
    shows: S("English: the 2 to 5 concrete things FROM THE GIVEN TEXT that must be visible in this shot, each with its number or state and how they relate, for example: river 100 m wide, seen from above; boat at the near bank pointing straight across; arrow 5 m/s from the boat to the far bank"),
    picture: S("English: exactly what is seen: who, where they stand, what they do, expression, framing (wide, medium, or extreme close-up of the face), objects"), motion: S("English: what moves during the next few seconds"), camera: S("camera move", { enum: CAMS }), key: { type: "boolean", description: "true for the 3 to 5 shots that gain most from real movement" },
    caption: S("Bangla text under the picture for open, between and end; for spoken lines write it as Name: “line”. Empty for step"), say: S("Bangla narration in words, numbers spelled out, at most 16 words. Empty for step"), thought: S("very short Bangla thought bubble, or empty"), chip: S("very short Bangla label on the picture, or empty"),
    scene: S("the studio's own backdrop that fits best", { enum: SCENES }), move: S("what the hero does on the studio's stage", { enum: MOVES }), face: S("a close-up of the hero's face instead of the stage, otherwise none", { enum: FACES }), set: S("things and people on the studio's stage, in the stage language") } } } } };
const RULES = `You write short vertical story videos for school students of 10 Minute School in Bangladesh. They look like comic films: a painted picture on top that changes every few seconds, a caption under it, and a notebook only while something is calculated.

What makes these videos work, and what you must do:
- The topic itself is the hero's problem. The numbers, objects and situation of the given question ARE the story. Example 1: a teacher must cross a river to reach class; the boatman warns that rowing straight will not work; the current carries them away; then the angle is calculated. Example 2: the hero has an umbrella and still gets wet; the reason is relative velocity; the umbrella must be tilted; then the hero runs, and the angle changes. Never tell a story that would fit any topic.
- Everything seen must follow logically from the given text. First work out in "subject" what it is about, then choose the place, the objects and the action from it: a text about photosynthesis shows a leaf, sunlight, water, CO2 and sugar; about profit a shop with the price at which it was bought and sold; about a war the map, the dates and the sides; about a pure formula or equation the balance, the shape or the quantity it describes. No decoration that has nothing to do with it, and nothing that is scientifically, historically or mathematically wrong.
- In every shot the picture shows exactly what is said at that moment: if a line names a thing, that thing is there; if something grows, falls or is taken away, that is what happens in "motion".
- The first line is a hook: a question or something odd happening, in one short sentence.
- Build it up: hook, who is there, what the hero wants, the obstacle, a wrong guess or a funny warning, one extreme close-up of the hero's shocked or worried face, then the question.
- Give one other person a personality and spoken lines, if it helps (a boatman, shopkeeper, mother, friend). Light, warm, natural spoken Bangla, as young people in Dhaka talk to each other. No insults, no romance, no politics.
- While the solution is explained, the pictures show what that step means in the story: the place seen from above, the objects, the change. Give a new "step" shot whenever the idea changes, about every two or three steps, and the first one at step 1.
- Never change, correct, shorten or add to the solution, and never say the answer before the step that gives it. The solution is spoken separately, word for word.
- The end shows what the solution changed for the hero, then a small joke that refers back to the opening.
- War, death, disease, religion, violence and disasters: respectful and calm, no jokes, no thought bubbles.
- People in the pictures: ordinary Bangladeshi people, modest everyday clothes. No real public figures, no logos other than on the hero's clothes. Never children in danger.
- Pictures carry NO writing at all: no letters, numbers, signs or formulas. Whatever must be read goes in "chip".
- Describe the hero only as "the hero" in "picture" and "motion": the look comes from reference pictures. Keep the main action in the middle half of the picture.`;
// the studio's own drawn stage, for a story without painted pictures: free, and also what is seen until a picture is there
const stage = (kit) => `

THE STUDIO'S STAGE ("set"). Every shot can also be played on a drawn stage: the hero stands on the left (x 20), everything else to the right of it. Write what stands there as items separated by "; ":
name[.mood] [*count] [=Bangla words or numbers] @x[,height] [~size] [!movement]
- x runs from 42 to 90 and height from 0 (ground) to 55, in percent. Size 1 is normal, 0.5 to 1.8 (emoji 1.2 to 3). Leave about 18 between things. Two to four items, never more than five.
- People: ${kit.people}. Moods: talk, happy, worried, wave, think. "=words" on a person is a speech bubble of at most 4 words.
- Things: ${kit.names}. For t (plain text), sign, board and card the words after = are shown; use t=, card= or board= for the numbers and formulas of this step, in plain characters such as v = 5 m/s.
- Any single emoji is also a thing: 🚗 🌳 ⚡ 🧊 🔥.
- Movements: jump, float, spin, shake, grow, shrink, rise, sink, go (to the right), gol (to the left), out, fall, drop.
Examples: "chasi.talk=সোজা গেলে হবে না!@74; nouka@54~.7!float" · "stall=ফল@70; 🥭*3@52,4~1.5!jump; t=৩ × ২০ = ৬০@60,46" · "🧊@50~2!shrink; 🔥@68~1.8; card=0°C@86,30"
The set must show what THIS shot is about, with the real numbers of the question, and change from shot to shot. Use "face" for the one shocked or worried close-up. Never put the answer on the stage before the step that gives it.`;
const SIZE = { short: [3, 1], normal: [5, 2], long: [7, 2] };
function storyPrompt(b) {
  const [open, end] = SIZE[b.length] || SIZE.normal, t = b.topic || {}, steps = b.steps.map((s, i) => `${i + 1}. ${s}`).join("\n");
  return `Class: ${t.cls || "school"}. Subject: ${t.sub || "not given"}. Chapter: ${t.ch || "not given"}. Topic: ${t.topic || "not given"}.
Hero's name: ${b.hero}. ${b.guest ? `The other person's name: ${b.guest}.` : ""}

QUESTION:
${b.question}
${b.options ? `Options: ${b.options}\n` : ""}
SOLUTION STEPS (${b.steps.length}), fixed:
${steps}

Write about ${open} "open" shots, a "step" shot at step 1 and then where the idea changes (at most ${Math.min(10, Math.max(2, Math.ceil(b.steps.length / 2)))}), ${b.steps.length > 6 ? "one or two" : "at most one"} "between" shots, and ${end} "end" shots.${b.wish ? `\n\nTHE TEACHER'S EXTRA INSTRUCTIONS. Follow them for the story, the places, the people and the pictures; they come before your own ideas, but the solution stays as it is:\n${b.wish}` : ""}`;
}
const str = (x, n) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, n);
export function tidy(j, steps) { // whatever came back becomes a story the page can always play
  const id = (x) => str(x, 24).replace(/[^\w-]/g, "") || "x", cast = (Array.isArray(j.cast) ? j.cast : []).slice(0, 2).map((c) => ({ id: id(c.id), name: str(c.name, 30), look: str(c.look, 500) })), places = (Array.isArray(j.places) ? j.places : []).slice(0, 4).map((c) => ({ id: id(c.id), look: str(c.look, 700) }));
  if (!places.length) places.push({ id: "x", look: "a quiet Bangladeshi village road in the morning" });
  const shots = (Array.isArray(j.shots) ? j.shots : []).slice(0, 26).map((s) => { const when = ["open", "step", "between", "end"].includes(s.when) ? s.when : "open", quiet = when === "step"; return { when, step: when === "step" || when === "between" ? Math.max(1, Math.min(steps, Math.round(+s.step) || 1)) : 0, place: places.some((p) => p.id === id(s.place)) ? id(s.place) : places[0].id, hero: s.hero !== false, others: (Array.isArray(s.others) ? s.others : []).map(id).filter((x) => cast.some((c) => c.id === x)), pose: POSES.includes(s.pose) ? s.pose : "neutral", picture: str(s.picture, 900), shows: str(s.shows, 500), motion: str(s.motion, 500), cam: CAMS.includes(s.camera) ? s.camera : "in", key: !!s.key, scene: SCENES.includes(s.scene) ? s.scene : "", move: MOVES.includes(s.move) ? s.move : "talk", face: FACES.includes(s.face) && s.face !== "none" && !quiet ? s.face : "", set: str(s.set, 400), caption: quiet ? "" : str(s.caption, 160), say: quiet ? "" : str(s.say, 260), thought: quiet ? "" : str(s.thought, 70), chip: str(s.chip, 36) }; }).filter((s) => s.picture && (s.when === "step" || s.say || s.caption));
  if (!shots.some((s) => s.when !== "step")) throw bad(422, "Gemini-র গল্পটা অসম্পূর্ণ এসেছে। আবার চেষ্টা করো।");
  for (const s of shots) { if (s.when !== "step" && !s.say) s.say = s.caption.replace(/^[^:“"]{1,22}:\s*/, "").replace(/[“”"]/g, ""); if (s.when !== "step" && !s.caption) s.caption = s.say; }
  return { title: str(j.title, 60), subject: str(j.subject, 1600), cast, places, shots };
}
const busy = new Map(); // a model that was overloaded or silent waits at the end of the queue for a while
async function write(o, models, body) { // the first model that still has free room answers
  let err; const free = (m) => !(busy.get(m) > Date.now()); for (const model of [...models.filter(free), ...models.filter((m) => !free(m))]) {
    const slow = AbortSignal.timeout(o.wait || 300000), t0 = Date.now(), log = (x) => o.io.log(`[text] ${model} ${((Date.now() - t0) / 1000).toFixed(0)}s ${x}`); // never the key or the content
    try { const j = await ask({ ...o, words: 1, signal: o.signal ? AbortSignal.any([o.signal, slow]) : slow }, { model, store: false, ...body }), t = given(j, "text").map((c) => c.text || "").join(""); log(`ok, ${t.length} characters, ${JSON.stringify(j.usage || {}).slice(0, 300)}`); if (t) return t; err = bad(422, "Gemini খালি উত্তর দিয়েছে। আবার চেষ্টা করো।"); }
    catch (e) { if (o.signal && o.signal.aborted) throw e; log(`${e.status || ""} ${String(e.said || e.message).slice(0, 200)}`); err = slow.aborted ? bad(504, "Gemini অনেক দেরি করছে। একটু পরে আবার চেষ্টা করো।") : e; if (slow.aborted || e.status >= 500) busy.set(model, Date.now() + 600000); if (!(slow.aborted || e.code === 429 || e.status === 404 || e.status >= 500)) throw e; }
  } throw err;
}
// Google turns a schema into a state machine and refuses big ones, so it only gets the bare shape; the meaning, word lists and limits go into the text, and tidy() checks the answer
export const bare = (x) => x.type === "object" ? { type: "object", required: x.required, properties: Object.fromEntries(Object.entries(x.properties).map(([k, v]) => [k, bare(v)])) } : x.type === "array" ? { type: "array", items: bare(x.items) } : { type: x.type };
const guide = (x, pad = "") => Object.entries(x.properties).map(([k, v]) => { const i = v.type === "array" ? v.items : v, many = v.type === "array" ? ` (list${v.minItems ? `, at least ${v.minItems}` : ""}${v.maxItems ? `, at most ${v.maxItems}` : ""})` : ""; return `${pad}- ${k}${many}: ${[v.description, v !== i && i.description, i.enum && "one of: " + i.enum.join(", ")].filter(Boolean).join("; ") || i.type}${i.type === "object" ? "\n" + guide(i, pad + "  ") : ""}`; }).join("\n");
async function writeJson(o, input, schema, rules) {
  o = { ...o, wait: 75000 }; const body = { generation_config: { thinking_level: "low" }, input, system_instruction: `${rules}\n\nANSWER with one JSON object and nothing else. Its fields:\n${guide(schema)}` }; let t;
  try { t = await write(o, MODELS.story, { ...body, response_format: { type: "text", mime_type: "application/json", schema: bare(schema) } }); } catch (e) { if (e.status !== 400 || !/schema|states|constraint/i.test(e.said || "")) throw e; t = await write(o, MODELS.story, body); }
  t = t.slice(Math.max(0, t.indexOf("{")), t.lastIndexOf("}") + 1);
  try { return JSON.parse(t.replace(/^\s*```(?:json)?|```\s*$/g, "")); } catch { throw bad(422, "Gemini-র উত্তরটা পড়া গেল না। আবার চেষ্টা করো।"); }
}

// ---------- scenes drawn by code: the text model writes SVG, so a free key is enough ----------
const CRAFT = `You are a master SVG illustrator and motion designer. You draw comic-film scenes entirely in SVG code for vertical school videos in Bangladesh. The code you write IS the film, so it must look rich, finished and alive, never like clip art or a wireframe.

LOOK: semi-realistic 2D digital comic. Bold dark outlines (#1b1f2a, 3 to 6 px, round joins) on people and objects, thinner ones on scenery. Every surface has light and shadow: gradients plus separate darker shadow shapes and lighter highlight shapes, one light direction for the whole film. Rich natural colours, warm light, soft contact shadows under everything that stands on the ground. Real depth in at least four layers: sky or wall, far, middle, near, and something dark and close at an edge. Draw with real curves (C, Q, S, A), true proportions and recognisable Bangladeshi details (tin roofs, banana and coconut trees, rickshaws, wooden boats, school benches). Give each scene 60 to 200 shapes; reuse small things (leaves, bricks, waves) with <defs> and <use>.

MOVEMENT: things always move, smoothly and for a reason: water flows, leaves sway, clouds drift, wheels turn, a boat rocks and travels, rain falls, an arrow draws itself (stroke-dasharray with stroke-dashoffset), a number pops in when it is spoken. Ease with calcMode="spline" keyTimes keySplines. Loops must join without a jump. Use <animate>, <animateTransform>, <animateMotion>, or CSS @keyframes in a <style> inside the svg (with transform-box: fill-box and transform-origin). begin and animation-delay only as plain seconds, never tied to clicks or other animations; things that enter keep fill="freeze" or animation-fill-mode: both. An animateTransform replaces the element's transform, so put the position on an outer <g> and the movement on an inner <g>.

LIMITS: only plain SVG. No script, foreignObject, links, web fonts, embedded or external pictures, masks inside masks, feTurbulence. At most 3 blur filters per scene and stdDeviation up to 12, because every frame is redrawn 60 times a second. Finish every svg completely. No comments, no explanations: answer with the svg elements only, one after another.`;
const PEOPLE_HOW = `The other people were drawn once; put them in with <g data-cast="ID" data-x="720" data-y="820" data-h="480"></g>: x of the feet, y of the feet, height in pixels; data-flip="1" turns them round; data-talk="1" moves the mouth, only if this person speaks the line. To move somebody, wrap that <g> in your own animated <g>.`;
const FACES_HOW = { neutral: "calm, slight smile, from the front", happy: "laughing, from the front", sad: "sad or worried, looking down", shock: "shocked, open mouth; both hands already lie on the cheeks in this picture, so draw both forearms coming up and ending behind its lower left and lower right corner, without hands", side: "side view, looking to the RIGHT", sidehappy: "side view, laughing, looking to the RIGHT, for running" };
const HERO_HEAD = (h) => `- THE HERO: you draw the whole body yourself, new in every scene, exactly in the pose, clothes and action the story needs: rowing, running, climbing, sitting, holding, pulling, writing. Only the HEAD is a picture that is put in later. Mark it with <image data-face="FACE" x="200" y="150" width="190" height="190"/>: a square box with the head and a short neck; the neck ends in the middle of the bottom edge and goes into the collar. NEVER draw a head, face, hair or ears for the hero. Faces: ${h.faces.map((k) => `${k} (${FACES_HOW[k]})`).join("; ")}. For looking to the left with a side face put it into <g transform="translate(2*CX 0) scale(-1 1)"> (CX = middle of the box).
  How the body fits: comic proportions, the whole person is 4 to 4.6 heads high. With a head box of size B whose bottom middle is (CX, CY): a skin-coloured neck 0.26 B wide behind the picture from CY-0.15 B to CY+0.05 B, the open collar at CY-0.05 B, shoulders 1.05 B wide at CY+0.05 B, hips at CY+1.35 B, knees at CY+2.15 B, soles at CY+3 B, upper and lower arm 0.62 B each, hand 0.24 B with a thumb and fingers, limbs 0.2 to 0.3 B thick, thicker at the top. Draw limbs as closed curved shapes with a real bend at elbow and knee, never as thin lines or tubes; clothes with collar, sleeves, folds, a shadow side and a light side. Order in the code: far arm and leg, body, neck, near leg, then the head image, then the near arm and what the hand holds. Put the head and the body into ONE <g> so that they move together; arms and legs may move in their own <g> around the joint (rotate(a cx cy)).
  The hero's colours: ${h.look || "natural brown skin, dark shirt and trousers"}. Same everyday clothes in all scenes, unless the story needs others (raincoat, lab coat, lungi, jersey). The head is big, as in a caricature: never longer legs or body than given above. Head box 170 to 220 in a scene; for a face close-up 520 to 640, with only the shoulders below it.`;
const HERO_WHOLE = `- THE HERO is a small glossy mascot, a cut-out picture that is put in later. Mark the spot with <image data-hero="neutral" x="120" y="420" width="300" height="300"/>. NEVER draw the hero yourself. To move the hero, wrap the image in an animated <g>. What is in front of the hero comes after the image in the code.`;
const heroIn = (b) => { const h = b.heroLook || {}, faces = (Array.isArray(h.faces) ? h.faces : []).filter((k) => FACES_HOW[k]); return faces.length ? { faces, look: str(h.look, 400) } : null; };
const SHOTS_HOW = (hero) => `EACH SCENE is <svg data-shot="N" viewBox="0 0 1020 867">…</svg>, seen in a frame 1020 wide and 867 high.
- PLACE: add data-place="ID" data-view="X Y W" to show that part of the finished place behind your drawing (X Y = top left corner, W = width of the part, 500 to 1600; the height follows). Your svg then has NO background of its own and draws what happens in front. Vary the view: wide, closer, another side. For a view from above, a map, a cut-away, the inside of something or a big close-up, leave data-place out and draw a complete background yourself.
${hero ? HERO_HEAD(hero) : HERO_WHOLE}
- ${PEOPLE_HOW}
- LOGIC FIRST: draw what the given text is about. Everything under "must be seen" is in the scene, recognisable, in the right number, size, order and direction, as in a correct textbook figure: arrows point the way the thing really moves or pushes, bigger numbers look bigger, parts sit where they really are, equal things look equal. Leave out what has nothing to do with the text.
- ONE IDEA PER SCENE, understood in a second without sound. The people act out the line; the thing explained is big and central. In a scene for a solution step, SHOW what the step means with the real numbers: arrows that grow in their direction, angles that open, amounts that fill, parts that light up, a short label at each. Never show the final answer before the step that gives it, and never show a number that is not in the question, the step or the line.
- WRITING: few, short, correct Bangla labels or formulas, font-size 34 to 64, font-weight 800, readable at once: dark on a light plate, or white with a dark stroke and paint-order="stroke". No sentences, no captions: the caption stands below the picture. Keep every text at least 40 px from the edges, off the faces and bodies, not over another text. Leave the strip at the top left (700 x 90) free when the scene has a label chip. If a thought is given, draw it as a thought bubble near the hero's head.
- Fill the frame: people and objects are large, the main thing within x 120 to 900. Everything that stands touches the ground of the place.
- War, death, disease, religion and disasters: calm and respectful.`;
const line = (x) => `SCENE ${x.n} (${x.secs} s)${x.cur ? " [already drawn, see its code]" : ""}: ${x.picture}
  must be seen: ${x.shows || "what the line below says"}
  moves: ${x.motion || "natural small movements"} | place: ${x.place} | hero: ${x.hero ? `yes, ${x.pose}, but above all as the picture says` : "not in this scene"} | others: ${x.others.join(", ") || "nobody"}${x.thought ? ` | thought: ${x.thought}` : ""}${x.chip ? " | has a label chip" : ""}
  ${x.when === "step" ? "spoken while it is seen (solution step)" : "spoken line"}: ${x.line}${x.wish ? `\n  THE TEACHER WANTS THIS CHANGED: ${x.wish}` : ""}`;
const about = (b) => `FILM: ${str(b.title, 80)}\nTHE GIVEN TEXT: ${String(b.question || "").slice(0, 3000)}\n${(Array.isArray(b.steps) ? b.steps : []).slice(0, 40).map((x, i) => `${i + 1}. ${str(x, 300)}`).join("\n")}${b.subject ? `\nWHAT IT IS ABOUT: ${str(b.subject, 1600)}` : ""}${b.wish ? `\nTHE TEACHER'S EXTRA INSTRUCTIONS (follow them in every drawing): ${str(b.wish, 1500)}` : ""}`;
const shotIn = (x, i) => ({ id: str(x.id, 24), n: i + 1, secs: Math.max(2, Math.min(40, Math.round(+x.secs) || 5)), picture: str(x.picture, 900), shows: str(x.shows, 500), motion: str(x.motion, 500), place: str(x.place, 24), hero: x.hero !== false, pose: POSES.includes(x.pose) ? x.pose : "neutral", others: (Array.isArray(x.others) ? x.others : []).map((o) => str(o, 24)).slice(0, 3), when: str(x.when, 10), line: str(x.line, 600), thought: str(x.thought, 70), chip: str(x.chip, 36), wish: str(x.wish, 400), art: x.art });
const attr = (t, k) => (new RegExp(`\\s${k}\\s*=\\s*["']([^"']*)["']`).exec(t) || [])[1] || "";
export function pieces(t) { // every complete svg of an answer, also when one lies inside another; an unfinished last one is left out
  const out = [], re = /<svg\b[^>]*>|<\/svg\s*>/gi; let m, from = -1, deep = 0; while ((m = re.exec(t))) { if (m[0][1] !== "/") { if (/\/>$/.test(m[0])) continue; if (!deep++) from = m.index; } else if (deep && !--deep) { const code = t.slice(from, re.lastIndex); out.push({ code, tag: /^<svg\b[^>]*>/i.exec(code)[0] }); } } return out;
}
const drawn = (u) => (/^\/media\/draw\/[0-9a-f]{40}\.json$/.test(u || "") ? u : "");
const fetchDoc = async (io, u) => { const t = drawn(u) ? await io.read(u) : null; try { return t ? JSON.parse(t) : null; } catch { return null; } };
async function keep(io, doc) { const t = JSON.stringify(doc), p = `/media/draw/${await io.sha(t)}.json`; if (!(await io.has(p))) await io.write(p, t); return p; }
async function drawSet(io, o, b) { // the places and the people, once for the whole film
  const places = (Array.isArray(b.places) ? b.places : []).slice(0, 4).map((p) => ({ id: str(p.id, 24), look: str(p.look, 700) })), cast = (Array.isArray(b.cast) ? b.cast : []).slice(0, 2).map((c) => ({ id: str(c.id, 24), name: str(c.name, 30), look: str(c.look, 500) }));
  const t = await write(o, MODELS.draw, { system_instruction: CRAFT, generation_config: { thinking_level: "medium" }, input: `${about(b)}

Draw the parts that all scenes of this film share.

PLACES, each as <svg data-place="ID" viewBox="0 0 1600 867">…</svg>: a complete, detailed background without people, without writing, and without the things that act in the story (the boat, car, ball, tool, animal): the scenes draw those themselves, otherwise they are seen twice. The ground on which people stand runs through y 700 to 867 across the whole width. Put interesting things over the full width, because the camera shows different parts of it. Gentle endless movement (light, water, leaves, clouds, birds). 80 to 200 shapes each.
${places.map((p) => `- ${p.id}: ${p.look}`).join("\n")}
${cast.length ? `
PEOPLE, each as <svg data-cast="ID" viewBox="0 0 300 600">…</svg>: the whole person, transparent background, seen three-quarters from the front, looking to the LEFT, feet on y 590, middle on x 150, head about 105 high (slightly large, a friendly caricature), shoulders, arms with elbows, hands with fingers, legs and shoes in natural proportions, one hand raised in an explaining gesture. Face: shaped jaw, ears, nose with a shadow, natural eyes with lids, iris and highlight, eyebrows, hair in strands, skin in three tones. Clothes with folds. The mouth is <g data-mouth="1">…</g>. Eyes blink every 3 to 4 s, breathing moves the chest a little. Here only <animate> and <animateTransform>, no <style>. 50 to 120 shapes each.
${cast.map((c) => `- ${c.id}: ${c.name}, ${c.look}`).join("\n")}` : ""}` });
  const doc = { places: {}, cast: {} }; for (const p of pieces(t)) { const a = attr(p.tag, "data-place"), c = attr(p.tag, "data-cast"); if (places.some((x) => x.id === a)) doc.places[a] = p.code; else if (cast.some((x) => x.id === c)) doc.cast[c] = p.code; }
  if (!Object.keys(doc.places).length && !Object.keys(doc.cast).length) throw bad(422, "Gemini-র আঁকা জায়গাগুলো অসম্পূর্ণ এসেছে।"); return { kit: await keep(io, doc), places: Object.keys(doc.places), cast: Object.keys(doc.cast) };
}
const kitText = (kit, l) => { const P = [...new Set(l.map((x) => x.place))].filter((p) => kit.places[p]), C = [...new Set(l.flatMap((x) => x.others))].filter((c) => kit.cast[c]); return `FINISHED PLACES (viewBox 0 0 1600 867). Read the code so that you know where the ground, water and objects are; do not repeat it:\n${P.map((p) => `${p}:\n${kit.places[p].slice(0, 60000)}`).join("\n\n") || "none: draw a complete background in every scene"}\n\nPEOPLE YOU CAN PUT IN: ${C.join(", ") || "none. If another person is needed, draw that person carefully yourself"}`; };
async function scenesOf(io, t, kit, list, taken) { // the answer, cut into scenes that can stand alone
  const arts = {}; for (const p of pieces(t)) { const x = list.find((q) => String(q.n) === attr(p.tag, "data-shot")); if (!x) continue; const place = attr(p.tag, "data-place"), v = attr(p.tag, "data-view").split(/[\s,]+/).map(Number), cast = {}; for (const c of Object.keys(kit.cast)) if (p.code.includes(`"${c}"`) || p.code.includes(`'${c}'`)) cast[c] = kit.cast[c];
    const doc = { bg: kit.places[place] || "", view: kit.places[place] && v.length >= 3 && v.every(Number.isFinite) ? v.slice(0, 3) : [290, 0, 1020], fg: p.code, cast }; if (taken) await taken(x, doc); else arts[x.id] = await keep(io, doc); } return arts;
}
async function drawShots(io, o, b) {
  const list = (Array.isArray(b.shots) ? b.shots : []).slice(0, 4).map(shotIn), kit = (await fetchDoc(io, b.kit)) || { places: {}, cast: {} }; if (!list.length) throw bad(400, "আঁকার মতো দৃশ্য নেই।");
  let code = ""; for (const x of list) { const d = await fetchDoc(io, x.art); if (d && x.wish) { x.cur = 1; code += `\nCODE OF SCENE ${x.n} NOW:\n${d.fg.slice(0, 90000)}\n`; } }
  const arts = await scenesOf(io, await write(o, MODELS.draw, { system_instruction: CRAFT + "\n\n" + SHOTS_HOW(heroIn(b)), generation_config: { thinking_level: "medium" }, input: `${about(b)}\n\n${kitText(kit, list)}\n\nDRAW THESE ${list.length} SCENES, each complete, each clearly different in framing:\n\n${list.map(line).join("\n\n")}${code}` }), kit, list);
  if (!Object.keys(arts).length) throw bad(422, "Gemini-র আঁকা দৃশ্য অসম্পূর্ণ এসেছে।"); return { arts };
}
// the scenes are photographed first (a grey figure instead of the hero), so the model can see what its code really looks like
async function review(io, o, b, job) {
  const list = (Array.isArray(b.shots) ? b.shots : []).slice(0, 24).map(shotIn), kit = (await fetchDoc(io, b.kit)) || { places: {}, cast: {} }, docs = await Promise.all(list.map((x) => fetchDoc(io, x.art))); if (!list.length) return { arts: {} };
  const one = await io.sheet(docs, list, o.signal); job.stage = "নিজের আঁকা দেখে ঠিক করছে"; let room = 500000;
  const t = await write(o, MODELS.draw, { system_instruction: CRAFT + "\n\n" + SHOTS_HOW(heroIn(b)), generation_config: { thinking_level: "medium" }, input: [{ type: "image", mime_type: "image/jpeg", data: one.jpg }, { type: "text", text: `${about(b)}

The sheet shows your ${list.length} finished scenes as they really look, numbered at the bottom right. A grey head (or grey figure) marks the hero's picture that is put in later; everything below it is your drawing. Look at each one critically, like an art director: the hero's body not joined to the head, too thin, broken or without arms, other ugly bodies, things floating in the air or hidden, wrong direction or size, empty areas, texts that collide, something under "must be seen" that is missing, a wrong number, direction, order or size, things that have nothing to do with the text, a picture that does not show what is said, a thing that is seen twice, two scenes that look the same.

MEASURED FAULTS:
${one.faults.map((l, i) => (l.length ? `- scene ${i + 1}: ${l.join("; ")}` : "")).filter(Boolean).join("\n") || "none"}

Draw the scenes again that are missing, have faults, or look worst: at most 5, better than before, complete, with the same data-shot number. If all are good, answer only: OK

${kitText(kit, list)}

THE SCENES:

${list.map(line).join("\n\n")}

THE CODE NOW:
${list.map((x, i) => { const c = docs[i] ? docs[i].fg : ""; if (!c || (room -= c.length) < 0) return ""; return `scene ${x.n}:\n${c}`; }).filter(Boolean).join("\n\n")}` }] });
  const better = new Map(); await scenesOf(io, t, kit, list, (x, d) => { better.set(x, d); }); if (!better.size) return { arts: {} };
  const l = [...better.keys()], two = await io.sheet(l.map((x) => better.get(x)), l, o.signal), arts = {}; for (const [i, x] of l.entries()) if (two.faults[i].length <= one.faults[list.indexOf(x)].length) arts[x.id] = await keep(io, better.get(x)); return { arts }; // a correction that measures worse is not used
}

// ---------- pictures ----------
const STYLE = `ART STYLE (follow exactly): semi-realistic 2D digital comic, like a premium cartoon film still. People: caricature with a slightly large head, bold clean black outlines, smooth realistic skin shading with soft highlights, detailed hair strands, natural believable eyes, clear expression. Surroundings: detailed painted 2D comic background, thin dark ink outlines, rich natural colours, realistic light and reflections, strong depth. NOT anime, NOT chibi, NOT 3D or Pixar, NOT flat vector, NOT watercolour, NOT a photograph.`;
export function picturePrompt(b) {
  const L = [`Paint one still from a comic film for students. Landscape 16:9.`, `WHAT IS SEEN: ${b.picture}`, `PLACE: ${b.place}`], n = b.heroRefs || 0;
  if (n) L.push(`THE HERO is the person in ${n > 1 ? `the first ${n} attached pictures` : "the first attached picture"}. Keep the SAME person exactly: same face, facial hair, hairstyle, skin tone, body, clothes, colours and shoes${b.mascot ? "; it is a small glossy mascot, keep its shape, colours and eyes" : ""}. Only the pose and the expression follow the description. If one of them is a photograph, redraw that person in the art style below.`);
  else L.push("The hero is not in this picture.");
  for (const c of b.cast || []) L.push(`${c.name || "The other person"}: ${c.look}`);
  if (b.sameRefs) L.push(`The last ${b.sameRefs > 1 ? b.sameRefs + " attached pictures are" : "attached picture is"} from the same film: match the line work, colours and light, and keep the same place and the same other people as there. Do not copy the composition or the poses.`);
  L.push(STYLE, `Keep every face and the main action inside the middle half of the width; the sides hold only scenery. No letters, numbers, writing, speech bubbles, signs, formulas, borders or watermark anywhere.`); return L.join("\n\n");
}
const local = (u) => { if (!/^\/media\/art\/[\w.-]+$/.test(u || "")) throw bad(400, "bad picture"); return u; };
const refPart = async (io, u) => ({ type: "image", mime_type: "image/png", data: await io.small(u === "mascot" ? u : local(u)) }); // small enough to send, transparent pictures stay transparent
async function picture(io, o, b) {
  const refs = [...(b.heroRefs || []).slice(0, 3), ...(b.sameRefs || []).slice(0, 2)], prompt = picturePrompt({ ...b, heroRefs: (b.heroRefs || []).slice(0, 3).length, sameRefs: (b.sameRefs || []).slice(0, 2).length, mascot: (b.heroRefs || [])[0] === "mascot" });
  const url = `/media/art/${await io.sha(MODELS.image, prompt, ...refs, String(b.again || 0))}-g.jpg`;
  if (await io.has(url)) return { url, paid: 0 }; // the same request was already painted and paid for
  const parts = []; for (const u of refs) parts.push(await refPart(io, u));
  const j = await ask(o, { model: MODELS.image, input: [{ type: "text", text: prompt }, ...parts], store: false, response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: "16:9", image_size: "2K" } }), c = given(j, "image")[0];
  if (!c || !c.data) throw bad(422, "Gemini এই ছবিটা আঁকেনি। বর্ণনাটা একটু বদলে আবার আঁকো।");
  await io.savePicture(c.data, url);
  return { url, paid: PRICE.picture };
}

// ---------- moving clips, kept as single frames so the preview and the export show exactly the same ----------
async function clip(io, o, b, job) {
  const secs = Math.max(3, Math.min(10, Math.round(+b.secs) || 5)), src = local(b.url), prompt = `Animate this exact picture; it is the first frame. ${str(b.motion || b.picture, 700)}\nKeep the same people, faces, clothes, place, drawing style and outlines from the first frame to the last. Natural, smooth movement: people blink, breathe and gesture; hair, cloth, water, leaves and light move. One continuous shot, no cut, gentle camera, the main action stays in the middle. No new people, no text, no letters. Quiet natural background sound only, no speech, no music.`;
  const id = await io.sha(MODELS.video, prompt, b.url, String(secs), String(b.again || 0)), info = `/media/clip/${id}/clip.json`, old = await io.read(info); if (old) return { clip: JSON.parse(old), paid: 0 };
  const j = await ask(o, { model: MODELS.video, input: [{ type: "image", mime_type: "image/jpeg", data: await io.first(src) }, { type: "text", text: prompt }], generation_config: { video_config: { task: "image_to_video" } }, response_format: { type: "video", aspect_ratio: "16:9", resolution: "720p", duration: secs + "s", delivery: "uri" } }), c = given(j, "video")[0]; let mp4 = null;
  if (c && c.data) mp4 = Uint8Array.from(atob(c.data), (x) => x.charCodeAt(0));
  else if (c && c.uri) { const f = (/files\/([\w-]+)/.exec(c.uri) || [])[1]; if (!f) throw bad(422, "Gemini-র ক্লিপের ঠিকানা পড়া গেল না।"); for (let n = 0; ; n++) { const s = JSON.parse(txt(await call("/files/" + f, o))), st = (s.file || s).state; if (st === "ACTIVE") break; if (st === "FAILED" || n > 200) throw bad(422, "Gemini ক্লিপটা শেষ করতে পারেনি।"); await sleep(io.fast ? 20 : 3000, o.signal); } mp4 = await call(`/files/${f}:download?alt=media`, o); }
  if (!mp4) throw bad(422, "Gemini এই ক্লিপটা বানায়নি। নড়াচড়ার বর্ণনাটা একটু বদলে আবার চেষ্টা করো।");
  job.stage = "ক্লিপ সাজাচ্ছি"; const r = await io.frames(mp4, id); if (!r.n) throw bad(422, "ক্লিপটা পড়া গেল না।"); await io.write(info, JSON.stringify(r)); return { clip: r, paid: +(secs * PRICE.second).toFixed(3) };
}

export function gemini({ io, json, job, limiter }) {
  const drawing = limiter(3), filming = limiter(2), coding = limiter(2), looking = limiter(1);
  const work = (line, stage, f) => async (req) => { const b = await json(req), key = await needKey(io); return job((j) => line(async () => { if (j.cancelled) throw new Error("বাতিল করা হয়েছে"); j.state = "run"; j.stage = stage; return f({ key, io, signal: j.ac.signal }, b, j); })); }, now = (f) => f();
  return {
    "GET /api/gemini": async () => { const k = await io.getKey(); return { ready: !!k, hint: k ? "…" + k.slice(-4) : "", price: PRICE }; },
    "PUT /api/gemini": async (req) => { // an empty key removes it
      const key = String((await json(req)).key || "").trim(); if (!key) { await io.setKey(""); return { ready: false, hint: "", price: PRICE }; }
      if (!/^[\w.-]{20,300}$/.test(key)) throw bad(400, "এটা Gemini API key মনে হচ্ছে না। aistudio.google.com/apikey থেকে আবার কপি করো।");
      await call("/models?pageSize=1", { key, io }); await io.setKey(key); return { ready: true, hint: "…" + key.slice(-4), price: PRICE };
    },
    "POST /api/gemini/story": work(now, "গল্প লিখছে", async (o, b) => {
      const steps = (Array.isArray(b.steps) ? b.steps : []).slice(0, 80).map((s) => str(s, 500)); if (!steps.length) throw bad(400, "সমাধানের ধাপ নেই।");
      return tidy(await writeJson(o, storyPrompt({ ...b, steps, hero: str(b.hero, 40), guest: str(b.guest, 40), question: String(b.question || "").slice(0, 3000), options: str(b.options, 900), wish: str(b.wish, 1500) }), SCHEMA, RULES + stage({ names: str((b.kit || {}).names, 2500), people: str((b.kit || {}).people, 900) })), steps.length);
    }),
    "POST /api/gemini/lesson": work(now, "টপিকটা লিখছে", async (o, b) => { // only a topic was chosen, nothing was pasted
      const t = b.topic || {}, r = await writeJson(o, `Class: ${str(t.cls, 40)}. Subject: ${str(t.sub, 80)}. Chapter: ${str(t.ch, 200)}. Topic: ${str(t.topic || t.ch, 200)}.${b.wish ? `\nThe teacher's extra instructions: ${str(b.wish, 1500)}` : ""}`, { type: "object", required: ["title", "lines"], properties: { title: S("the question this lesson answers, in Bangla, one sentence"), lines: { type: "array", minItems: 5, maxItems: 9, items: S("one short Bangla sentence, a single idea") } } }, "You are a careful Bangladeshi school teacher. Explain exactly this topic of the NCTB textbook to a student of this class in simple Bangla: what it is, why or how it happens, one everyday example, one thing students get wrong, and what to remember. If the topic needs a formula or a calculation, give the formula and one worked example, a line per step, with formulas between $ signs in LaTeX. Only facts you are sure of. No greeting, no numbering.");
      const lines = (Array.isArray(r.lines) ? r.lines : []).map((x) => str(x, 400)).filter(Boolean); if (lines.length < 2) throw bad(422, "Gemini-র লেখাটা অসম্পূর্ণ এসেছে। আবার চেষ্টা করো।"); return { title: str(r.title, 200), lines };
    }),
    "POST /api/gemini/set": work(coding, "জায়গা ও মানুষ আঁকছে", (o, b) => drawSet(io, o, b)),
    "POST /api/gemini/draw": work(coding, "দৃশ্য আঁকছে", (o, b) => drawShots(io, o, b)),
    "POST /api/gemini/look": work(looking, "আঁকা মিলিয়ে দেখছে", (o, b, j) => review(io, o, b, j)),
    "POST /api/gemini/prompt": async (req) => ({ prompt: picturePrompt(await json(req)) }), // only text to copy: nothing is sent anywhere
    "POST /api/gemini/picture": work(drawing, "আঁকছে", (o, b) => picture(io, o, b)),
    "POST /api/gemini/clip": work(filming, "চলমান করছে", (o, b, j) => clip(io, o, b, j)),
  };
}
