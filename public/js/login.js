/* The login on the website. The page stays covered until api/login.js has said who this is.
 *
 *   open inside Ops Hub  → asks Ops Hub for a pass, so there is nothing to click
 *   opened by its address → Google's button; remembered in this browser for a week
 *   opened as a file or on localhost → no login (there is no server to ask)
 *
 * This keeps other people out of the tool. It does not hide the tool's own files (js, css), which hold no one's work.
 * Same login as Worksheet Studio. Runs in <head>, before the page is drawn. Login.user → { email, name } once in. */
(function (root) {
  "use strict";

  const hosted = /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const Login = (root.Login = { user: null });
  if (!hosted) return;

  const net = root.fetch.bind(root); // cloud.js later answers /api/... inside the page; the login needs the real server
  const KEY = "somadhan.login";
  const WEEK = 7 * 24 * 60 * 60 * 1000;
  const inside = root.parent !== root;
  const html = document.documentElement;

  if (!inside) {
    try {
      const was = JSON.parse(localStorage.getItem(KEY));
      if (was && was.until > Date.now()) { Login.user = was.user; return; }
    } catch { /* nothing kept, or not readable */ }
  }

  const style = document.createElement("style");
  style.textContent = `
    html.lg-locked body { visibility: hidden !important; }
    .lg-login { position: fixed; inset: 0; z-index: 99999; display: flex; align-items: center; justify-content: center; padding: 24px; background: #f7f4ee; color: #16181d; font: 15px/1.6 "Anek Bangla", system-ui, sans-serif; }
    .lg-login > div { width: 100%; max-width: 360px; padding: 32px; border-radius: 16px; background: #fff; text-align: center; box-shadow: 0 8px 24px rgba(22, 24, 29, .06); }
    .lg-login h1 { margin: 0 0 4px; font-size: 22px; }
    .lg-login p { margin: 0 0 20px; color: #5e636b; }
    .lg-login .lg-g { display: flex; justify-content: center; min-height: 44px; }
    .lg-login .lg-err { margin: 16px 0 0; color: #b3341d; }`;
  document.head.append(style);
  html.classList.add("lg-locked");

  const cover = document.createElement("div");
  cover.className = "lg-login";
  cover.innerHTML = `<div><h1>সমাধান</h1><p class="lg-say" role="status">লগইন হচ্ছে…</p><div class="lg-g"></div><p class="lg-err" role="alert" hidden></p></div>`;
  html.append(cover);
  const $ = (c) => cover.querySelector(c);
  const fail = (text) => { $(".lg-err").textContent = text; $(".lg-err").hidden = false; };

  async function enter(proof) {
    const r = await net("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(proof) });
    if (!r.ok) throw new Error(r.status === 403 ? "outsider" : "refused");
    Login.user = await r.json();
    if (!inside) try { localStorage.setItem(KEY, JSON.stringify({ user: Login.user, until: Date.now() + WEEK })); } catch { /* asked again next time */ }
    html.classList.remove("lg-locked");
    cover.remove();
  }

  let shown = false;
  async function google() {
    if (shown || Login.user) return;
    shown = true;
    $(".lg-say").textContent = "তোমার @10minuteschool.com অ্যাকাউন্ট দিয়ে লগইন করো";
    try {
      const { clientId } = await (await net("/api/login")).json();
      await new Promise((ok, no) => {
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client"; s.onload = ok; s.onerror = no;
        document.head.append(s);
      });
      root.google.accounts.id.initialize({
        client_id: clientId, hd: "10minuteschool.com",
        use_fedcm_for_button: !inside, // Chrome's own account box on click, so a blocked pop-up window can't stop it (not allowed inside another page)
        callback: ({ credential }) => {
          $(".lg-err").hidden = true;
          enter({ credential }).catch((e) => fail(e.message === "outsider"
            ? "শুধু @10minuteschool.com অ্যাকাউন্ট দিয়ে ঢোকা যাবে।" : "লগইন হলো না। আবার চেষ্টা করো।"));
        },
      });
      root.google.accounts.id.renderButton($(".lg-g"), { theme: "outline", size: "large", width: 280 });
    } catch (e) {
      console.warn("login", e);
      fail("Google লগইন আনা গেল না। ইন্টারনেট দেখে পেজটি রিফ্রেশ করো।");
    }
  }

  if (!inside) { google(); return; }
  let asked = false;
  root.addEventListener("message", (e) => {
    if (e.source !== root.parent || !e.data || e.data.type !== "ops-hub:pass" || asked || Login.user) return;
    asked = true;
    enter({ pass: e.data.pass }).catch((err) => { console.warn("login", err); google(); });
  });
  root.parent.postMessage({ type: "ops-hub:hello" }, "*"); // (says nothing about anyone; the pass comes back to us alone)
  setTimeout(() => { if (!asked) google(); }, 5000); // not Ops Hub, or no answer
})(window);
