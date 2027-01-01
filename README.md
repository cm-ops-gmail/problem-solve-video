# Somadhan (সমাধান)

MCQ, CQ বা অঙ্ক থেকে রিল ভিডিও। সব HTML, CSS আর JavaScript দিয়ে আঁকা, এই কম্পিউটারেই তৈরি হয়।

**চালু করা:** `Start Reel Studio.command`-এ ডাবল ক্লিক, বা `npm start`, তারপর http://localhost:4310

## ওয়েবসাইট (Vercel)
একই টুল ওয়েবসাইট হিসেবেও চলে। Vercel-এ **Add New → Project → এই repo → Deploy**; কোনো সেটিং বা environment variable লাগে না (`vercel.json`-এ সব দেওয়া)।

| | নিজের কম্পিউটারে | ওয়েবসাইটে |
|---|---|---|
| কাজ, চরিত্র, ছবি | `data/` ফোল্ডার | যে ব্রাউজারে বানানো, সেখানেই (IndexedDB) |
| কণ্ঠ | কম্পিউটারে | `api/voice.py` (Python function) |
| মিক্স ও MP4 | ffmpeg ও Chrome | ব্রাউজারে (`film.js`, `raster.js`, WebCodecs), তাই কম্পিউটারের Chrome বা Edge লাগে |
| Gemini key | `data/gemini.json` | ব্রাউজারে থাকে, সরাসরি Google-এ যায়, Vercel-এ যায় না |
| চরিত্রের পেছন মোছা | macOS Vision | এক রঙের পেছন হলে (`cloud.js`) |

- ওয়েবসাইটের সব আলাদা অংশ `public/js/cloud.js`-এ। দুই জায়গার মিল থাকা কোড `public/js/core/`-এ।
- নিজের কম্পিউটারে ওয়েবসাইট সংস্করণ দেখা: `.venv/bin/python tools/vercel-like.py 4320`, তারপর http://localhost:4320/?cloud
- **লগইন** (`api/login.js`, `public/js/login.js`; Worksheet Studio-র মতোই): Ops Hub-এর ভেতরে খুললে নিজে থেকেই, নইলে Google দিয়ে, শুধু @10minuteschool.com। এই ব্রাউজারে এক সপ্তাহ মনে থাকে। localhost-এ লগইন নেই। সাইটের ঠিকানা বদলালে Google Cloud Console-এ ওই client ID-র **Authorized JavaScript origins**-এ নতুন ঠিকানা যোগ করতে হবে।
- লগইন টুলের পাতা আড়াল করে, ফাইল (js, css) আর `api/voice.py` নয়।

## সমাধান কোথা থেকে আসে
সাধারণভাবে টুলটা কোনো AI ব্যবহার করে না (✦ Gemini বোতামটা ঐচ্ছিক, নিচে দেখো)। ফাইলে ছাপা সমাধান থেকে ভিডিও হয়; সমাধান না থাকলে লিখে দেওয়ার ঘর আসে। টুল প্রতিটি ধাপ নিজে হিসাব করে মিলিয়ে দেখে, কী করা হলো সেটা বুঝিয়ে বলে, আর উত্তর যাচাই করে। Word থেকে পেস্ট করলে ভগ্নাংশ ও √ সহ আসে; হারালে হিসাব থেকে ফেরানো যায় এমনগুলো ফিরিয়ে দেয়, বাকিগুলোর হিসাব না মিললে জানায়।

## যেকোনো বিষয়
- অঙ্ক: প্রতিটি ধাপে কী করা হলো তা হিসাব মিলিয়ে লেখা হয় (`public/js/maths.js`)।
- বাকি বিষয়: লেখা ধাপে ধাপে ভাগ হয়, সাথে শিরোনাম, হাইলাইট ও স্টিকি নোট (`public/js/notes.js`)। নোট আসে নিয়ম আর তোমার লেখা থেকে।
- সমাধানের ভেতরের ছবি, টেবিল, বুলেট, রাসায়নিক সংকেত ও Typst সূত্রও ভিডিওতে আসে।
- নতুন ফাইল বা পেস্ট দিলে আগেরটা সেভ হয়ে "আগের কাজ"-এ যায়, পর্দায় শুধু নতুনটা থাকে।

## শ্রেণি → বিষয় → অধ্যায় → টপিক → কনটেন্ট
“নতুন কাজ” চাপলে কার্ডে শ্রেণি, বিষয়, অধ্যায় আর টপিক বাছার পাতা আসে (`public/js/picker.js`)। টপিক বাছলে লেখার পাতা: MCQ, সৃজনশীল (CQ), প্রশ্ন ও সমাধান, টপিক ব্যাখ্যা; প্রতিটার নিয়ম আর ওই বিষয়ের উদাহরণ (`public/js/examples.js`)। পেস্ট করে “ভিডিও বানাও” চাপো।
- **দৃশ্য নিজে বাছতে হয় না**, টপিক থেকে আসে। বদলাতে চাইলে “চাইলে গল্প বা দৃশ্য নিজে বদলাও”।
- পেস্ট করা প্রতিটি লাইনে যে জিনিসের নাম আছে, দৃশ্যে সেটাই আঁকা হয় (`public/js/compose.js`)।
- গল্পের প্রতিটি দৃশ্য নিজের বাক্যটাই দেখায়: কোন শব্দে কোন জিনিস, সেটা কোথায় থাকে, আসলে কত বড়, আর মানুষের মনের ভাব: সব `public/js/words.js`-এর তালিকায়। নতুন শব্দ যোগ করতে সেখানে `শব্দ|শব্দ:ছবি:জায়গা:উচ্চতা (মিটার)` লেখো।
- খাতা শুধু হিসাব, সূত্র আর টেবিলে আসে। কোনো লাইন বাদ যায় না।
- টপিকের তালিকা `public/data/topics.json` (Topic Mapping From Books.xlsx থেকে, ৬,৯৫২টি)।

গল্প কোথা থেকে আসে:
1. ষষ্ঠ শ্রেণির ১৫৭টি টপিকের গল্প হাতে লেখা ও আঁকা (`public/js/drawn/class-6.js`)।
2. সপ্তম (১৯৮টি), অষ্টম (২৩৫টি) ও SSC (১,৪৯৭টি) শ্রেণির প্রতিটি টপিকের গল্প আর মূল ছবি হাতে লেখা (`public/js/written/class-7.js`, `class-8.js`, `ssc.js`, `ssc-2.js`), আর HSC-র শেষ হওয়া বইগুলোরও (`hsc-*.js`, এ পর্যন্ত ৪৮৬৫টি; কোন কোন বই: `test/unit.test.js`-এর `HSC`), পাশের দৃশ্যগুলো `compose.js` আঁকে। নতুন শ্রেণি: `node tools/written.mjs hsc <ফোল্ডার>` (একই শ্রেণির আরেক ফাইল হলে শেষে তার নাম), তারপর ফাইলটা `public/index.html`-এ যোগ করো।
3. বাকি টপিকে দৃশ্য আঁকে `compose.js`, টপিকের শব্দ থেকে, নিয়ম দিয়ে। `public/js/tales/*.js`-এর ৪১৬টি গল্পের কোনোটা টপিকের নামের সাথে সত্যিই মিললে (`Tales.fits`) তার কথা আসে, না মিললে টপিকের নিজের নাম দিয়ে লেখা কথা (`tales.js`-এর `PLAIN`, `LEAD`)।

4. গল্প + খাতায় আগে দেখা হয় `public/js/plots.js`: প্রশ্ন থেকেই গল্প। কারও উত্তরটা দরকার, প্রশ্নের সংখ্যাগুলো কার্ড হয়ে দাঁড়ায়, যে ধাপে যেটা লাগে সেটা জ্বলে ওঠে, আর শেষে “?”-এর জায়গায় আসল উত্তর বসে। সংখ্যার অঙ্ক (`NUM`), শুধু বীজগণিত বা জ্যামিতি (`KEY`), তত্ত্ব (`WHY`), MCQ-তে দুই বন্ধুর দুই উত্তর (`DUEL`)। টপিকের হাতে লেখা গল্প থাকলে তত্ত্বে সেটাই চলে। সমাধানের একটা শব্দও বদলায় না। নতুন পরিস্থিতি: ঐ তালিকায় একটা লাইন।

হাতে আঁকা নতুন শ্রেণি যোগ: `node tools/drawn.mjs class-7 <ফোল্ডার>`, তারপর ফাইলটা `public/index.html`-এ যোগ করো। আঁকার ভাষা `public/js/props.js`-এর শুরুতে, মানুষ আঁকা `public/js/figures.js`-এ। মানুষের নড়াচড়া (হাঁটা, কথা বলা, চোখের পলক, হাত নাড়া) একই ফাইলের `Figures.rig`-এ, জিনিসের নড়াচড়া `props.js`-এর `pose`-এ, পাখি-পাতা-প্রজাপতি `public/js/life.js`-এ। কপি করার উদাহরণ (প্রতিটি বিষয়ের জন্য ৪টি) `public/js/examples.js`-এ।

## গল্পের পরিস্থিতি
“গল্প + খাতা” ধরনে নৌকা, বৃষ্টি, ক্লাসে দেরি, চায়ের দোকান, মাঠ, ল্যাব, রাত, মহাকাশ: যত খুশি বেছে নাও। প্রতিটি ভিডিও প্রশ্নের সাথে মিলিয়ে একটা পায়। গল্প বদলালে সমাধান একই থাকে। লেখা আর ধাপ `public/js/stories.js`-এ।

## চরিত্র

চরিত্রের “রেফারেন্স ছবি” ঘরে আসল ছবি রাখো। প্রতিটি প্রম্পটের সাথে ওই ছবি AI-তে দিতে হয়। প্রম্পটে আঁকার ধরন লেখা আছে: রেফারেন্স রিলের মতো semi-realistic comic caricature।

“চরিত্রের ভান্ডার” → নাম দাও (যেমন রায়হান) → ১৮টি ভঙ্গির প্রতিটির নিচে আলাদা প্রম্পট আছে। ফাইলের নাম `think.png`, `rayhan-walk2.png` এমন হলে সব ছবি একসাথে দিলেও ঠিক ঘরে বসে। ভিডিও বানানোর সময় নাম লিখে খুঁজে বেছে নাও।
- `explain` আর `talk` দুটোই দিলে কথা বলার সময় মুখ নড়ে; `walk` আর `walk2` দিলে পা ফেলে হাঁটে।

## কোথায় কী
| ফাইল | কাজ |
|---|---|
| `public/js/reel.js` | ভিডিওর ইঞ্জিন: `reel.seek(t)` যেকোনো মুহূর্ত আঁকে (প্রিভিউ ও ডাউনলোড একই) |
| `public/js/place.js` | কোন জিনিস কোথায় দাঁড়াবে আর কত বড় হবে: আসল মাপ মিটারে, দূরে গেলে ছোট; বাস রাস্তায়, গাছ পেছনে, কেক টেবিলে; শব্দ, তীর, গ্রাফ ঘরে বোর্ডে আর বাইরে ভাবনার মেঘে |
| `public/js/scenes.js`, `public/js/places.js`, `public/js/more-places.js`, `public/art/` | ৯৬টি জায়গা, আসল মাপে আঁকা; বেশির ভাগের ভোর, দুপুর আর সন্ধ্যার আলোও আছে (`bank~dusk`); আঁকা বদলালে `node tools/paint-scenes.mjs` |
| `public/js/own-places.js`, `public/js/own-lands.js`, `public/js/own-rest.js` | প্রতিটি গল্পের নিজের পটভূমি: একই ধরনের জায়গাও প্রতি গল্পে নতুন করে সাজানো হয় (ঘর, আসবাব, গাছ, বাড়ি, আকাশ, গল্পে যে জিনিসের কথা আছে); সব তথ্য নামেই থাকে (`kitchen~dusk@k3x9a2.fridge-bucket.🍋`), তাই আলাদা ছবি জমাতে হয় না |
| `public/js/where.js` | কোন গল্প কোথায় ঘটে: গল্পের কথা দেখে জায়গা বাছে (আদালত, বন্দর, জাদুঘর…); হাতে লেখা গল্পের জায়গা ফাইলেই লেখা থাকে |
| `public/js/maths.js` | সূত্র পেস্ট, লেখা ও ধাপের হিসাব মেলানো |
| `public/js/auto.js` | সমাধান থেকে স্টোরিবোর্ড |
| `public/js/people.js` | চরিত্রের ভান্ডার ও প্রম্পট |
| `public/js/home.js` | হোম পেজ |
| `public/js/app.js` | এডিটর |
| `models/bn-apa/` | আপা: বাংলাদেশি নারীকণ্ঠ (অফলাইন) |
| `models/bn-voice/` | টিচার ইনসাইটসের বাংলা কণ্ঠ (অফলাইন) |
| `public/scrape/` | Word থেকে প্রশ্ন পড়া (MCQ scraper থেকে নেওয়া + `extract.js`) |
| `lib/` | কণ্ঠ ও মিক্স, MP4 |
| `data/` | তোমার কাজ, ছবি, `library.json`, ভিডিও |

`npm test` সব পরীক্ষা চালায়। লাগে: Node 22, ffmpeg, Chrome, `.venv`-এ onnxruntime আর numpy (টিচার ইনসাইটসের কণ্ঠ), edge-tts (অনলাইন কণ্ঠ)।

কণ্ঠের কৃতিত্ব: [indic-tiny-tts-bengali](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali), sulabhkatiyar, CC BY 4.0; Rasa ডেটাসেট, AI4Bharat, CC BY 4.0; vocoder Vocos, MIT। “আপা” কণ্ঠ: [bangladeshi-bangla-tts-vits](https://huggingface.co/EMTIAZZ/bangladeshi-bangla-tts-vits), Emtiaz Uddin Ahmed, Apache 2.0।

## Gemini (optional)

The studio is free and sends nothing to an AI by itself. The **✦ Gemini** button (on the writing page, on every video card and under the player) makes a painted story video with the person's own Google API key.

- **Flow:** `lib/gemini.js` asks a text model for the story, an image model for one 16:9 picture per shot (with the character's pictures as reference) and, if chosen, a video model for moving clips. Model names and prices are at the top of that file; check them against Google's price list when Google changes something.
- **The solution is never changed:** `Painter.compose` in `public/js/gemini.js` only puts story beats and pictures (`beat.shot`) around it. With only a topic and no text, Gemini also writes the explanation, and the video carries a note to check it.
- **Free way (the default):** a free key can only use text models, so Gemini draws every scene as SVG code. `/api/gemini/set` draws the places and people once, `/draw` the scenes in groups of four, and `/look` renders them on this computer (a grey figure instead of the hero), sends that sheet back and lets Gemini correct up to five. Scenes are stored in `data/media/draw/` and played by `public/js/drawn.js`, which keeps only drawing elements: scripts, links and outside files are removed. Of the character only the head is used: `Drawn.headOf` cuts it from the saved pictures on this computer, Gemini draws the body for every scene, and only the colours of the clothes go out as words. A scene that is not drawn yet shows the studio's own stage (`beat.set`). Each model has its own free limit; the lists in `MODELS` say which one takes over. Painted pictures and clips by the API need billing.
- **Related to the text:** the story answer starts with `subject` (what the pasted text is about) and every shot lists what must be seen (`shows`). Both, the whole solution and the optional extra instructions (`video.film.wish`) go into every drawing request and into the check.
- **Key:** kept in `data/gemini.json` (readable only by this user, not in git). The page sees its last four characters.
- **Cost:** shown before the start and added up at the end. The same request is never paid for twice: pictures and clips are stored under a hash of the request.
- **Clips** are stored as frames in `data/media/clip/<id>/`, so the preview and the export show the same picture at the same moment. Their own sound is dropped.
- **Tests:** `test/gemini.test.js` runs everything against a pretend Google (`GEMINI_BASE`), without a key.

## Sync

`lib/say.py` takes the time of every spoken word from the online voices, and `lib/bn.py` (kept open while there is something to say, closed after five quiet minutes) from the Teacher Insights voice. `lib/audio.js` stores them beside the sound, and the player lights words and moves the characters by them, pauses included. The Mac voice (Piya) gives no word times, so there the time is estimated from the length of the words.
