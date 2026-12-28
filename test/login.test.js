// The login of the website: the server's check with really signed tokens, and the cover of the page in Chrome under a pretend address.
import test, { after, before } from "node:test"; import assert from "node:assert/strict"; import crypto from "node:crypto"; import http from "node:http"; import { existsSync, readFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
const dir = fileURLToPath(new URL("../public", import.meta.url)), HOST = "somadhan.test", AUD = "298426571479-a7o2k7s4l5bp0i3ipnqrr9rr4bq7u4tu.apps.googleusercontent.com";
const google = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), hub = crypto.generateKeyPairSync("ed25519"), other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), now = () => Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), sign = (head, c, hash, key) => { const t = `${b64(head)}.${b64(c)}`; return `${t}.${crypto.sign(hash, Buffer.from(t), key).toString("base64url")}`; };
const cred = (c = {}, key = google.privateKey) => sign({ alg: "RS256", kid: "k1" }, { iss: "https://accounts.google.com", aud: AUD, email: "Rayhan@10minuteschool.com", email_verified: true, hd: "10minuteschool.com", name: "Rayhan", iat: now(), exp: now() + 3600, ...c }, "RSA-SHA256", key);
const real = globalThis.fetch; globalThis.fetch = async (u, o) => /oauth2\/v3\/certs/.test(u) ? Response.json({ keys: [{ ...google.publicKey.export({ format: "jwk" }), kid: "k1" }] }) : /tenms-ops-hub\.vercel\.app\/api\/public-key/.test(u) ? Response.json({ publicKey: hub.publicKey.export({ format: "der", type: "spki" }).toString("base64") }) : real(u, o);
const { default: login } = await import("../api/login.js"); console.warn = () => {};
const call = async (body, method = "POST", host = HOST) => { const r = { setHeader() {}, status(c) { r.code = c; return r; }, json(j) { r.body = j; return r; } }; await login({ method, body, headers: { host } }, r); return r; };
const pass = (c = {}) => sign({ alg: "EdDSA" }, { iss: "ops-hub", aud: `https://${HOST}`, email: "rayhan@10minuteschool.com", name: "Rayhan", iat: now(), exp: now() + 60, ...c }, null, hub.privateKey);

test("server: a company account gets in, with Google or from Ops Hub", async () => {
  assert.equal((await call(null, "GET")).body.clientId, AUD);
  for (const p of [{ credential: cred() }, { pass: pass() }]) { const r = await call(p); assert.equal(r.code, 200); assert.deepEqual(r.body, { email: "rayhan@10minuteschool.com", name: "Rayhan" }); }
});
test("server: everyone else stays out", async () => {
  for (const c of [{ hd: undefined, email: "x@gmail.com" }, { hd: "other.com" }, { email_verified: false }, { email: "x@gmail.com" }]) assert.equal((await call({ credential: cred(c) })).code, 403, JSON.stringify(c));
  for (const p of [{}, undefined, { credential: "a.b.c" }, { credential: cred({ aud: "another" }) }, { credential: cred({ iss: "evil" }) }, { credential: cred({ exp: now() - 100 }) }, { credential: cred({}, other.privateKey) }, { pass: pass({ aud: "https://elsewhere.test" }) }, { pass: pass({ exp: now() - 100 }) }, { pass: pass({ iss: "x" }) }, { pass: cred() }]) assert.equal((await call(p)).code, 401, JSON.stringify(p));
  assert.equal((await call({ pass: pass({ email: "x@gmail.com" }) })).code, 403);
});

let srv, b, U; const kinds = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
before(async () => {
  srv = http.createServer(async (q, r) => {
    const p = new URL(q.url, "http://x").pathname; if (p === "/hub") { r.setHeader("Content-Type", "text/html"); return r.end(`<iframe src="http://${HOST}:${srv.address().port}/" width=900 height=600></iframe><script>addEventListener("message",(e)=>{if(e.data.type==="ops-hub:hello")e.source.postMessage({type:"ops-hub:pass",pass:${JSON.stringify(pass({ aud: `http://${HOST}:${srv.address().port}` }))}},e.origin)})</script>`); }
    if (p === "/api/login") { let s = ""; for await (const x of q) s += x; const a = await call(s && JSON.parse(s), q.method, q.headers.host); r.writeHead(a.code, { "Content-Type": "application/json" }); return r.end(JSON.stringify(a.body)); }
    const f = path.join(dir, p === "/" ? "index.html" : p); if (!f.startsWith(dir) || !existsSync(f)) { r.writeHead(404); return r.end(); } r.setHeader("Content-Type", kinds[path.extname(f)] || "application/octet-stream"); r.end(readFileSync(f));
  }); await new Promise((ok) => srv.listen(0, "127.0.0.1", ok)); U = `http://${HOST}:${srv.address().port}`;
  const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((f) => f && existsSync(f));
  b = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--host-resolver-rules=MAP *.test 127.0.0.1", `--unsafely-treat-insecure-origin-as-secure=${U}`] });
});
after(async () => { await b?.close(); srv?.close(); });
const page = async () => { // a pretend Google button
  const g = await b.newPage(); await g.setViewport({ width: 1200, height: 800 }); await g.setRequestInterception(true);
  g.on("request", (q) => (q.url().startsWith("https://accounts.google.com/gsi/client") ? q.respond({ contentType: "text/javascript", body: `window.google={accounts:{id:{initialize(o){window.gsi=o},renderButton(e){e.innerHTML='<button id="gbtn">Google</button>'}}}}` }) : q.continue())); return g;
}, open = (g) => g.evaluate(() => !document.querySelector(".lg-login") && getComputedStyle(document.body).visibility === "visible");

test("page: covered until Google says who it is, then remembered", { timeout: 60000 }, async () => {
  const g = await page(); await g.goto(U); await g.waitForSelector("#gbtn"); assert.equal(await open(g), false); if (process.env.SHOT) await g.screenshot({ path: process.env.SHOT });
  assert.deepEqual(await g.evaluate(() => [gsi.client_id, gsi.hd, gsi.use_fedcm_for_button]), [AUD, "10minuteschool.com", true]);
  await g.waitForFunction(() => window.Studio && navigator.serviceWorker.controller); // the page has loaded behind the cover, and has its own /api/... by now
  await g.evaluate((c) => gsi.callback({ credential: c }), cred({ hd: undefined, email: "x@gmail.com" })); await g.waitForFunction(() => !document.querySelector(".lg-err").hidden); assert.match(await g.$eval(".lg-err", (e) => e.textContent), /@10minuteschool\.com/); assert.equal(await open(g), false);
  await g.evaluate((c) => gsi.callback({ credential: c }), cred()); await g.waitForFunction(() => window.Login.user); assert.equal(await open(g), true);
  await g.waitForSelector("#home [data-new]", { visible: true }); await g.reload(); assert.equal(await open(g), true); assert.equal(await g.evaluate(() => Login.user.email), "rayhan@10minuteschool.com");
  await g.evaluate(() => { const k = "somadhan.login", v = JSON.parse(localStorage[k]); v.until = 1; localStorage[k] = JSON.stringify(v); }); await g.reload(); assert.equal(await open(g), false); await g.close();
});
test("page: inside Ops Hub it opens by itself", { timeout: 60000 }, async () => {
  const g = await page(); await g.goto(U.replace(HOST, "hub.test") + "/hub"); const f = await (await g.waitForSelector("iframe")).contentFrame(); await f.waitForFunction(() => window.Login?.user, { timeout: 20000 }); assert.equal(await f.evaluate(() => !document.querySelector(".lg-login")), true); await g.close();
});
test("another website cannot show the page in a frame, Ops Hub can", () => { const v = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url))), h = v.headers.flatMap((x) => x.headers); assert.equal(h.find((x) => x.key === "Content-Security-Policy").value, "frame-ancestors 'self' https://tenms-ops-hub.vercel.app"); assert.ok(!h.some((x) => x.key === "X-Frame-Options")); });
