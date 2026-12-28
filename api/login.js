/* (Same login as Worksheet Studio.) Who is opening the tool? Checks one of two proofs and answers { email, name }:
 *
 *   { pass }        from Ops Hub, when the tool is open inside it (signed by Ops Hub, lasts a minute)
 *   { credential }  from Google's own button, when the tool is opened by its address
 *
 * Only @10minuteschool.com accounts get in. Nothing is stored here, and nothing below is secret:
 * the key is Ops Hub's public one (read from Ops Hub), which can check a pass but not make one. */
import crypto from "node:crypto";

const DOMAIN = "10minuteschool.com";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "298426571479-a7o2k7s4l5bp0i3ipnqrr9rr4bq7u4tu.apps.googleusercontent.com";
const OPS_HUB_URL = process.env.OPS_HUB_URL || "https://tenms-ops-hub.vercel.app";

const decode = (part) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

/* A signed token's contents, once its signature and dates are right. keyFor(header) → { key, alg, hash } */
async function open(token, keyFor) {
  const parts = String(token).split(".");
  if (parts.length !== 3) throw new Error("not a token");
  const header = decode(parts[0]);
  const { key, alg, hash } = await keyFor(header);
  if (header.alg !== alg) throw new Error("wrong algorithm");
  if (!crypto.verify(hash, Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], "base64url"))) throw new Error("wrong signature");
  const claims = decode(parts[1]);
  const now = Date.now() / 1000;
  if (!(claims.exp > now - 30)) throw new Error("expired");
  if (claims.iat > now + 60) throw new Error("not valid yet");
  return claims;
}

let hubKey = null; // { key, at }: kept while this function stays awake
async function opsHubKey(fresh) {
  if (fresh || !hubKey || Date.now() - hubKey.at > 10 * 60 * 1000) {
    const r = await fetch(`${OPS_HUB_URL}/api/public-key`);
    if (!r.ok) throw new Error(`Ops Hub gave no key (${r.status})`);
    const { publicKey } = await r.json();
    hubKey = { key: crypto.createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" }), at: Date.now() };
  }
  return { key: hubKey.key, alg: "EdDSA", hash: null };
}

async function fromOpsHub(pass, host) {
  const c = await open(pass, () => opsHubKey(false)).catch((e) => {
    if (e.message !== "wrong signature") throw e;
    return open(pass, () => opsHubKey(true)); // Ops Hub may have a new key
  });
  if (c.iss !== "ops-hub" || new URL(c.aud).host !== host) throw new Error("a pass for another place");
  return c;
}

async function fromGoogle(credential) {
  const c = await open(credential, async ({ kid }) => {
    const { keys } = await (await fetch("https://www.googleapis.com/oauth2/v3/certs")).json();
    const jwk = keys.find((k) => k.kid === kid);
    if (!jwk) throw new Error("unknown Google key");
    return { key: crypto.createPublicKey({ key: jwk, format: "jwk" }), alg: "RS256", hash: "RSA-SHA256" };
  });
  if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss) || c.aud !== GOOGLE_CLIENT_ID) throw new Error("a sign-in for another site");
  if (!c.email_verified || c.hd !== DOMAIN) throw Object.assign(new Error("not a company account"), { outsider: true });
  return c;
}

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ clientId: GOOGLE_CLIENT_ID });
  if (req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
  const { pass, credential } = req.body || {};
  try {
    const c = pass ? await fromOpsHub(pass, req.headers["x-forwarded-host"] || req.headers.host) : await fromGoogle(credential);
    const email = String(c.email || "").toLowerCase();
    if (!email.endsWith(`@${DOMAIN}`)) throw Object.assign(new Error("not a company account"), { outsider: true });
    return res.status(200).json({ email, name: c.name || email.split("@")[0] });
  } catch (e) {
    console.warn("login refused:", e.message);
    return res.status(e.outsider ? 403 : 401).json({ error: e.outsider ? "outsider" : "refused" });
  }
};
