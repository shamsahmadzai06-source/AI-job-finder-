const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function pbkdf2(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
async function session(env, uid) {
  const token = rnd(32);
  await env.DB.prepare("INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)").bind(await sha(token), uid, new Date(Date.now() + 30 * 864e5).toISOString()).run();
  return token;
}
export async function signup(env, b) {
  const email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || "");
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: "invalid_email" }, 400);
  if (pw.length < 8 || pw.length > 128) return J({ error: "weak_password" }, 400);
  if (await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first()) return J({ error: "email_exists" }, 409);
  const salt = rnd(16);
  await env.DB.prepare("INSERT INTO users (email,pass_hash,salt,name,created_at,role) VALUES (?,?,?,?,?,?)").bind(email, await pbkdf2(pw, salt), salt, String(b.name || "").slice(0, 80) || null, new Date().toISOString(), b.role === "employer" ? "employer" : "seeker").run();
  const u = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
  return J({ token: await session(env, u.id) }, 201);
}
export async function login(env, b) {
  const email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || "");
  if (email.length > 254 || pw.length > 128) return J({ error: "bad_credentials" }, 401);
  const since = new Date(Date.now() - 15 * 60e3).toISOString();
  const f = await env.DB.prepare("SELECT COUNT(*) c FROM auth_fail WHERE email=? AND ts>?").bind(email, since).first();
  if (f.c >= 5) return J({ error: "too_many_attempts" }, 429);
  const u = await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
  if (!u || (await pbkdf2(pw, u.salt)) !== u.pass_hash) {
    await env.DB.prepare("INSERT INTO auth_fail (email,ts) VALUES (?,?)").bind(email, new Date().toISOString()).run();
    return J({ error: "bad_credentials" }, 401);
  }
  return J({ token: await session(env, u.id) });
}
export async function logout(env, req) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (t) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(t)).run();
  return J({ ok: true });
}
export async function authUser(env, req) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!t) return null;
  return await env.DB.prepare("SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(await sha(t), new Date().toISOString()).first();
}
