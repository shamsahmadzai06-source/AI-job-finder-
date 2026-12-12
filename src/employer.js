const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const today = () => new Date().toISOString().slice(0, 10);
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, "");
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return null; } };
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Consultancy", "Volunteer"];
const bad = (field, message, s = 400) => J({ error: "validation", field, message }, s);

export function cleanJob(b) {
  const txt = (k, max, req) => { const v = String(b[k] ?? "").trim(); if (req && !v) return [null, `${k} is required`]; if (v.length > max) return [null, `${k} is too long`]; return [v || null]; };
  const out = {};
  for (const [k, max, req] of [["title", 150, 1], ["category", 100], ["province", 60, 1], ["district", 100], ["location_details", 300], ["location_type", 30], ["education", 200], ["experience", 200], ["languages", 200], ["skills", 1000], ["salary", 100], ["salary_currency", 10], ["salary_period", 30], ["work_hours", 100], ["contract_duration", 100], ["benefits", 1500],
    ["description", 8000, 1], ["responsibilities", 4000], ["qualifications", 4000], ["apply_instructions", 2000]]) {
    const [v, e] = txt(k, max, req); if (e) return { field: k, message: e }; out[k] = v;
  }
  if (out.title.length < 3) return { field: "title", message: "title is too short" };
  if (out.description.length < 30) return { field: "description", message: "description must be at least 30 characters" };
  const et = String(b.employment_type || "").trim();
  if (!TYPES.includes(et)) return { field: "employment_type", message: "invalid employment type" };
  out.employment_type = et;
  const validDate = value => {
    const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  };
  const posted = String(b.published_at || today());
  if (!validDate(posted)) return { field: "published_at", message: "published_at must be a real date in YYYY-MM-DD format" };
  out.published_at = posted;
  const locType = String(b.location_type || "On-site");
  if (!["On-site","Hybrid","Remote"].includes(locType)) return { field: "location_type", message: "invalid location type" };
  out.location_type = locType;
  const openings = b.openings === "" || b.openings == null ? null : Number(b.openings);
  if (openings !== null && (!Number.isInteger(openings) || openings < 1 || openings > 10000)) return { field: "openings", message: "openings must be a positive whole number" };
  out.openings = openings;
  const dl = String(b.deadline || "");
  if (!validDate(dl)) return { field: "deadline", message: "deadline must be a real date in YYYY-MM-DD format" };
  if (dl < today()) return { field: "deadline", message: "deadline is in the past" };
  if ((new Date(dl) - new Date(today())) / 864e5 > 366) return { field: "deadline", message: "deadline is more than one year away" };
  out.deadline = dl;
  if (dl < posted) return { field: "deadline", message: "deadline cannot be before publication date" };
  const url = String(b.apply_url || "").trim(), em = String(b.apply_email || "").trim();
  if (url) {
    try { const parsed = new URL(url); if (parsed.protocol !== "https:" || !parsed.hostname || /\s/.test(url)) throw new Error("invalid"); }
    catch { return { field: "apply_url", message: "apply_url must be a valid HTTPS URL" }; }
  }
  if (em && !EMAIL.test(em)) return { field: "apply_email", message: "invalid apply_email" };
  if (!url && !em) return { field: "apply_url", message: "provide an application link or an application email" };
  out.apply_url = url || null; out.apply_email = em ? em.toLowerCase() : null;
  return { ok: out };
}

export async function employer(env, req, path, me) {
  const body = async () => await req.json().catch(() => ({}));
  const isMember = (oid) => env.DB.prepare("SELECT 1 x FROM employer_members WHERE user_id=? AND org_id=?").bind(me.id, oid).first();
  let m;
  if (path === "/api/employer/me") {
    const claims = (await env.DB.prepare("SELECT c.id,c.org_id,c.status,c.admin_note,c.created_at,o.name org_name FROM employer_claims c JOIN organizations o ON o.id=c.org_id WHERE c.user_id=? ORDER BY c.id DESC").bind(me.id).all()).results;
    const orgs = (await env.DB.prepare("SELECT o.id,o.name,o.website FROM employer_members mb JOIN organizations o ON o.id=mb.org_id WHERE mb.user_id=?").bind(me.id).all()).results;
    const jobs = (await env.DB.prepare("SELECT j.*, o.name org_name FROM jobs j JOIN organizations o ON o.id=j.org_id WHERE j.posted_by=? ORDER BY j.id DESC LIMIT 100").bind(me.id).all()).results;
    return J({ claims, orgs, jobs });
  }
  if (path === "/api/employer/claims" && req.method === "POST") {
    const b = await body();
    const email = String(b.contact_email || "").trim().toLowerCase();
    if (!EMAIL.test(email)) return bad("contact_email", "invalid email");
    if ((await env.DB.prepare("SELECT COUNT(*) c FROM employer_claims WHERE user_id=? AND status='pending'").bind(me.id).first()).c >= 3) return bad("claim", "too many pending requests", 429);
    let org, host;
    if (b.org_id) {
      org = await env.DB.prepare("SELECT * FROM organizations WHERE id=? AND is_demo=0").bind(+b.org_id).first();
      if (!org) return J({ error: "Not found" }, 404);
      host = hostOf(org.website);
    } else {
      const name = String(b.org_name || "").trim(), site = String(b.website || "").trim();
      if (name.length < 2 || name.length > 120) return bad("org_name", "organization name required (2-120 characters)");
      if (!/^https?:\/\//.test(site) || !(host = hostOf(site))) return bad("website", "official website must start with http:// or https://");
      const all = (await env.DB.prepare("SELECT id,name,website FROM organizations WHERE is_demo=0").all()).results;
      const dup = all.find(o => norm(o.name) === norm(name) || (o.website && hostOf(o.website) === host));
      if (dup) return J({ error: "org_exists", org_id: dup.id, message: "This organization is already registered. Claim it instead." }, 409);
      await env.DB.prepare("INSERT INTO organizations (name,category,website,description,verification_status,is_demo) VALUES (?,?,?,?, 'unverified', 0)")
        .bind(name, String(b.category || "").slice(0, 100) || null, site, String(b.description || "").slice(0, 2000) || null).run();
      org = await env.DB.prepare("SELECT id FROM organizations WHERE name=? ORDER BY id DESC LIMIT 1").bind(name).first();
    }
    if (await isMember(org.id)) return bad("org_id", "you already manage this organization");
    if (await env.DB.prepare("SELECT 1 x FROM employer_claims WHERE user_id=? AND org_id=? AND status='pending'").bind(me.id, org.id).first()) return bad("org_id", "a request for this organization is already pending");
    const domainMatch = host && (email.split("@")[1] === host || email.split("@")[1].endsWith("." + host)) ? 1 : 0;
    await env.DB.prepare("INSERT INTO employer_claims (user_id,org_id,contact_email,phone,message,email_domain_match,status,created_at) VALUES (?,?,?,?,?,?, 'pending', ?)")
      .bind(me.id, org.id, email, String(b.phone || "").slice(0, 40) || null, String(b.message || "").slice(0, 1000) || null, domainMatch, new Date().toISOString()).run();
    return J({ ok: true, org_id: org.id }, 201);
  }
  if (path === "/api/employer/jobs" && req.method === "POST") {
    const b = await body();
    if (!(await isMember(+b.org_id))) return J({ error: "Forbidden: organization not approved for your account" }, 403);
    const c = cleanJob(b); if (!c.ok) return bad(c.field, c.message);
    const since = new Date(Date.now() - 864e5).toISOString();
    if ((await env.DB.prepare("SELECT COUNT(*) c FROM jobs WHERE posted_by=? AND created_at>?").bind(me.id, since).first()).c >= 10) return bad("limit", "daily posting limit reached (10)", 429);
    const j = c.ok, fp = ["emp", +b.org_id, j.title, j.deadline].join("|").toLowerCase();
    if (await env.DB.prepare("SELECT 1 x FROM jobs WHERE fingerprint=?").bind(fp).first()) return J({ error: "duplicate", message: "This vacancy already exists" }, 409);
    const st = env.AUTO_PUBLISH_EMPLOYER_JOBS === "1" ? "open" : "pending_review", now = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO jobs (org_id,title,category,province,district,location_details,location_type,employment_type,openings,education,experience,languages,skills,salary,salary_currency,salary_period,work_hours,contract_duration,benefits,published_at,deadline,description,responsibilities,qualifications,apply_instructions,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,posted_by,source,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,'employer',?)`)
      .bind(+b.org_id, j.title, j.category, j.province, j.district, j.location_details, j.location_type, j.employment_type, j.openings, j.education, j.experience, j.languages, j.skills, j.salary, j.salary_currency, j.salary_period, j.work_hours, j.contract_duration, j.benefits, j.published_at, j.deadline, j.description, j.responsibilities, j.qualifications, j.apply_instructions, j.apply_url, j.apply_email, j.apply_url, st, now, fp, me.id, now).run();
    return J({ ok: true, status: st }, 201);
  }
  if ((m = path.match(/^\/api\/employer\/jobs\/(\d+)$/)) && req.method === "PUT") {
    const job = await env.DB.prepare("SELECT * FROM jobs WHERE id=? AND posted_by=?").bind(+m[1], me.id).first();
    if (!job || !(await isMember(job.org_id))) return J({ error: "Not found" }, 404);
    const c = cleanJob(await body()); if (!c.ok) return bad(c.field, c.message);
    const j = c.ok, st = env.AUTO_PUBLISH_EMPLOYER_JOBS === "1" ? "open" : "pending_review";
    const fp = ["emp", job.org_id, j.title, j.deadline].join("|").toLowerCase();
    if (await env.DB.prepare("SELECT 1 x FROM jobs WHERE fingerprint=? AND id<>?").bind(fp, job.id).first()) return J({ error: "duplicate", message: "This vacancy already exists" }, 409);
    await env.DB.prepare(\`UPDATE jobs SET title=?,category=?,province=?,district=?,location_details=?,location_type=?,employment_type=?,openings=?,education=?,experience=?,languages=?,skills=?,salary=?,salary_currency=?,salary_period=?,contract_duration=?,benefits=?,published_at=?,deadline=?,description=?,responsibilities=?,qualifications=?,apply_instructions=?,apply_url=?,apply_email=?,source_url=?,status=?,fingerprint=? WHERE id=?\`)
      .bind(j.title, j.category, j.province, j.district, j.location_details, j.location_type, j.employment_type, j.openings, j.education, j.experience, j.languages, j.skills, j.salary, j.salary_currency, j.salary_period, j.contract_duration, j.benefits, j.published_at, j.deadline, j.description, j.responsibilities, j.qualifications, j.apply_instructions, j.apply_url, j.apply_email, j.apply_url, st, fp, job.id).run();
    return J({ ok: true, status: st });
  }
  if ((m = path.match(/^\/api\/employer\/jobs\/(\d+)\/close$/)) && req.method === "POST") {
    const b = await body();
    if (!["filled", "expired"].includes(b.status)) return bad("status", "status must be filled or expired");
    const job = await env.DB.prepare("SELECT id FROM jobs WHERE id=? AND posted_by=?").bind(+m[1], me.id).first();
    if (!job) return J({ error: "Not found" }, 404);
    await env.DB.prepare("UPDATE jobs SET status=? WHERE id=?").bind(b.status, job.id).run();
    return J({ ok: true });
  }
  return J({ error: "Not found" }, 404);
}

export async function adminClaims(env, req, path) {
  let m;
  if (path === "/api/admin/claims") {
    const st = new URL(req.url).searchParams.get("status") || "pending";
    return J((await env.DB.prepare(`SELECT c.*, u.email user_email, o.name org_name, o.website, o.verification_status FROM employer_claims c JOIN users u ON u.id=c.user_id JOIN organizations o ON o.id=c.org_id WHERE c.status=? ORDER BY c.id`).bind(st).all()).results);
  }
  if ((m = path.match(/^\/api\/admin\/claims\/(\d+)$/)) && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    if (!["approve", "reject"].includes(b.decision)) return J({ error: "invalid decision" }, 400);
    const c = await env.DB.prepare("SELECT * FROM employer_claims WHERE id=?").bind(+m[1]).first();
    if (!c) return J({ error: "Not found" }, 404);
    if (c.status !== "pending") return J({ error: "already decided" }, 409);
    const now = new Date().toISOString();
    if (b.decision === "approve") {
      await env.DB.prepare("INSERT OR IGNORE INTO employer_members (user_id,org_id) VALUES (?,?)").bind(c.user_id, c.org_id).run();
      await env.DB.prepare("UPDATE organizations SET verification_status='verified' WHERE id=?").bind(c.org_id).run();
    }
    await env.DB.prepare("UPDATE employer_claims SET status=?, admin_note=?, reviewed_at=? WHERE id=?").bind(b.decision === "approve" ? "approved" : "rejected", String(b.note || "").slice(0, 500) || null, now, c.id).run();
    return J({ ok: true });
  }
  return null;
}
