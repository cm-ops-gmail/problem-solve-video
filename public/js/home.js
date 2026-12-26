/* The first page: start a video, go on with an older one, and see what a finished one looks like (a real one, playing).
 * Home.open({classes, book, works(), make(cls), paste(), file(f), work(id), drop(id), people(), sample(layout), toast}) */
(function (root) {
  "use strict";
  const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  const SAMPLE = { kind: "math", num: 0, chapter: "", board: "", title: "$\\frac{49}{64}$ এর বর্গমূল নির্ণয় করো।", image: "", solution: "দেওয়া আছে, ভগ্নাংশটি = $\\frac{49}{64}$\nলবের বর্গমূল $= \\sqrt{49} = 7$\nহরের বর্গমূল $= \\sqrt{64} = 8$\n$\\therefore \\sqrt{\\frac{49}{64}} = \\frac{\\sqrt{49}}{\\sqrt{64}} = \\frac{7}{8}$\nনির্ণেয় বর্গমূল $\\frac{7}{8}$" };
  const KIND = { mcq: "MCQ", cq: "সৃজনশীল", math: "প্রশ্ন" };
  let o = null, reel = null, turn = 0, look = "notebook", all = false, list = [];
  function ago(at) { const m = Math.round((Date.now() - at) / 60000); if (m < 1) return "এইমাত্র"; if (m < 60) return bn(m) + " মিনিট আগে"; if (m < 1440) return bn(Math.round(m / 60)) + " ঘণ্টা আগে"; if (m < 10080) return bn(Math.round(m / 1440)) + " দিন আগে"; return new Date(at).toLocaleDateString("bn-BD", { day: "numeric", month: "long" }); }
  function page() {
    return `<div class="hm">
      <section class="hm-top"><div class="hm-say"><h1>প্রশ্ন দাও,<br>সমাধানের ভিডিও নাও</h1>
        <p>MCQ, সৃজনশীল, অঙ্ক বা যেকোনো পড়া। তোমার লেখা সমাধানটাই খাতায় ধাপে ধাপে লেখা হবে, সাথে বাংলা কণ্ঠ।</p>
        <div class="hm-go"><button type="button" class="btn cta" data-new>নতুন ভিডিও বানাও</button><button type="button" class="btn" data-paste>সরাসরি পেস্ট করো</button><label class="btn" tabindex="0">Word ফাইল দাও<input type="file" accept=".docx,.docm" hidden></label></div>
        <h2>কোন শ্রেণির জন্য?</h2><div class="hm-cls">${o.classes.map(([id, n, name, more]) => `<button type="button" data-cls="${id}"><b>${n}</b><span>${esc(name)}${more ? `<small>${esc(more)}</small>` : ""}</span></button>`).join("")}</div></div>
        <div class="hm-show"><div class="hm-phone"><div class="hm-stage" aria-hidden="true"></div></div><div class="hm-look" role="group" aria-label="ভিডিওর ধরন দেখো">${[["notebook", "খাতার পাতা"], ["story", "গল্প + খাতা"]].map(([v, n]) => `<button type="button" data-look="${v}" class="${v === look ? "on" : ""}" aria-pressed="${v === look}">${n}</button>`).join("")}</div></div></section>
      <section class="hm-works" id="hmWorks" hidden></section>
      <section class="hm-how"><h2>যেভাবে কাজ করে</h2><ol><li><b>টপিক বাছো</b><span>শ্রেণি, বিষয়, অধ্যায়, টপিক। খাতার ওপরে অধ্যায় আর টপিকের নাম বসে যাবে।</span></li><li><b>প্রশ্ন আর সমাধান দাও</b><span>পেস্ট করো বা Word ফাইল দাও। একসাথে কয়েকটা দিলে প্রতিটির আলাদা ভিডিও হবে।</span></li><li><b>দেখে ঠিক করে ডাউনলোড</b><span>ভিডিওর যেকোনো লেখায় ক্লিক করে বদলাও, তারপর MP4 নাও।</span></li></ol></section>
      ${root.Cloud.on ? `<p class="hm-keep">তোমার কাজ আর ছবি শুধু এই ব্রাউজারেই থাকে। ব্রাউজারের ডেটা মুছলে বা অন্য কম্পিউটারে খুললে এগুলো থাকবে না, তাই ভিডিও ডাউনলোড করে রাখো।</p>` : ""}<footer class="hm-foot"><button type="button" class="link" data-people>চরিত্রের ভান্ডার</button><span>কণ্ঠ: <a href="https://huggingface.co/sulabhkatiyar/indic-tiny-tts-bengali" target="_blank" rel="noreferrer">indic-tiny-tts-bengali</a>, sulabhkatiyar; Rasa ডেটাসেট, AI4Bharat (CC BY 4.0)</span></footer></div>`;
  }
  const card = (w) => `<article class="hm-work" data-id="${esc(w.id)}"><button type="button" class="hm-open" data-open aria-label="${esc(w.name)} খোলো"><span class="hm-page ${w.layout === "story" ? "story" : ""}">${w.head1 && w.layout !== "story" ? `<b>${esc(w.head1)}</b>${w.head2 ? `<em>${esc(w.head2)}</em>` : ""}` : ""}<span class="hm-q">${root.Reel.rich(w.q || "ছবির প্রশ্ন")}</span></span><span class="hm-name"><strong>${esc(w.name)}</strong><small>${[w.count > 1 ? bn(w.count) + "টি প্রশ্ন" : KIND[w.kind] || "প্রশ্ন", w.layout === "story" ? "গল্প + খাতা" : w.layout ? "খাতার পাতা" : "ভিডিও বাকি", ago(w.at)].join(" · ")}</small></span></button><button type="button" class="hm-del" data-del aria-label="${esc(w.name)} মুছো">মুছো</button></article>`;
  function works() { const el = $("hmWorks"); if (!el) return; el.hidden = !list.length; el.innerHTML = `<div class="hm-h"><h2>আগের কাজ</h2>${list.length > 4 ? `<button type="button" class="link" data-all>${all ? "কম দেখাও" : `সব দেখাও (${bn(list.length)})`}</button>` : ""}</div><div class="hm-grid">${list.slice(0, all ? 60 : 4).map(card).join("")}</div>`; }
  // the sample is a real video of this tool, without sound; it rests when nobody can see it
  async function show() {
    const mine = ++turn, box = document.querySelector("#home .hm-stage"); reel = null; if (!box) return;
    const hold = document.createElement("div"); hold.style.cssText = "position:fixed;left:-6000px;top:0"; document.body.appendChild(hold);
    let r; try { r = await root.Reel.create(hold, ...o.sample(look)); } catch (e) { console.error(e); hold.remove(); return; }
    if (mine !== turn || !o) return hold.remove(); hold.style.cssText = ""; box.replaceChildren(hold); reel = r; fit();
    const q = r.items.find((i) => i.beat.kind === "question"); let t = look === "story" || !q ? 0 : Math.max(0, q.end - 0.4), was = 0; r.seek(t || 0.6);
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return r.seek(r.total * 0.6);
    const tick = (now) => { if (mine !== turn || !o) return; requestAnimationFrame(tick); if (now - was < 30) return; const dt = was ? Math.min(0.1, (now - was) / 1000) : 0; was = now; if (document.hidden || $("dlg").open || box.getBoundingClientRect().bottom < 0) return; t += dt; if (t > r.total + 1) t = 0; r.seek(Math.min(t, r.total)); };
    requestAnimationFrame(tick);
  }
  function fit() { const p = document.querySelector("#home .hm-phone"); if (p) p.firstElementChild.style.transform = `scale(${p.clientWidth / 1080})`; }
  const eye = new ResizeObserver(fit);
  function hide() { if (!o) return; o = null; turn++; reel = null; eye.disconnect(); const el = $("home"); el.hidden = true; el.innerHTML = ""; el.onclick = el.onchange = el.onkeydown = el.ondragover = el.ondragleave = el.ondrop = null; document.body.classList.remove("homing"); }
  function open(x) {
    o = x; all = false; list = []; const el = $("home"); el.hidden = false; document.body.classList.add("homing"); el.innerHTML = page(); el.scrollTop = 0; eye.observe(el.querySelector(".hm-phone")); show();
    o.works().then((l) => { if (o === x) { list = l; works(); } }).catch((e) => x.toast(e.message, 1));
    el.onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset, id = (b.closest("[data-id]") || { dataset: {} }).dataset.id;
      if ("new" in d) return o.make(""); if (d.cls) return o.make(d.cls); if ("paste" in d) return o.paste(); if ("people" in d) return o.people(); if ("open" in d) { b.disabled = true; return void o.work(id).finally(() => (b.disabled = false)); }
      if ("all" in d) { all = !all; return works(); } if (d.look) { look = d.look; el.querySelectorAll("[data-look]").forEach((y) => { y.classList.toggle("on", y === b); y.setAttribute("aria-pressed", y === b); }); return void show(); }
      if ("del" in d) { if (!d.sure) { d.sure = 1; b.textContent = "নিশ্চিত?"; setTimeout(() => { delete d.sure; b.textContent = "মুছো"; }, 4000); return; } b.disabled = true; return void o.drop(id).then(() => { list = list.filter((w) => w.id !== id); works(); }).catch((er) => { b.disabled = false; x.toast(er.message, 1); }); }
    };
    el.onchange = (e) => { if (e.target.type === "file" && e.target.files[0]) o.file(e.target.files[0]); };
    el.onkeydown = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("label")) { e.preventDefault(); e.target.click(); } };
    const top = () => el.querySelector(".hm-top"); el.ondragover = (e) => { e.preventDefault(); top().classList.add("over"); }; el.ondragleave = (e) => { if (!el.contains(e.relatedTarget)) top().classList.remove("over"); }; el.ondrop = (e) => { e.preventDefault(); top().classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) o.file(f); };
  }
  root.Home = { open, hide, SAMPLE, get isOpen() { return !!o; }, get reel() { return reel; } };
})(window);
