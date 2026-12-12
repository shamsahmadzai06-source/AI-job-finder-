const LV = [["phd|doctorate", 5], ["master|msc|\\bma\\b|mba", 4], ["bachelor|bsc|\\bba\\b|licen", 3], ["associate|diploma|grade 14|14th", 2], ["high school|secondary|grade 12|baccalaureate", 1]];
const level = s => { s = String(s || "").toLowerCase(); for (const [re, l] of LV) if (new RegExp(re).test(s)) return l; return 0; };
const split = s => String(s || "").toLowerCase().split(/[,;\n/|]+/).map(x => x.trim()).filter(Boolean);
const flat = x => Array.isArray(x) ? x.flatMap(flat) : split(x);
const ALIAS = { farsi: "dari", persian: "dari", pashtu: "pashto", pushto: "pashto" };
const lang = s => ALIAS[s] || s;

export function expYears(exp = []) {
  const now = Date.now();
  const monthStart = value => {
    const m = String(value || "").match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    return m ? Date.UTC(+m[1], +m[2] - 1, 1) : new Date(value).getTime();
  };
  const monthEnd = value => {
    const m = String(value || "").match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    return m ? Date.UTC(+m[1], +m[2], 1) - 1 : new Date(value).getTime();
  };
  const spans = [];
  for (const e of Array.isArray(exp) ? exp : []) {
    if (!e || typeof e !== "object") continue;
    const start = monthStart(e.start);
    const end = e.current || !e.end ? now : monthEnd(e.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;
    spans.push([start, Math.min(end, now)]);
  }
  // Merge overlapping jobs so concurrent roles do not inflate total experience.
  spans.sort((a, b) => a[0] - b[0]);
  let total = 0, from = null, to = null;
  for (const [s, e] of spans) {
    if (from === null) { from = s; to = e; }
    else if (s <= to) to = Math.max(to, e);
    else { total += to - from; from = s; to = e; }
  }
  if (from !== null) total += to - from;
  return Math.round(total / (365.25 * 864e5) * 10) / 10;
}

export function completeness(p = {}) {
  p = p && typeof p === "object" && !Array.isArray(p) ? p : {};
  const miss = [];
  if (!String(p.first_name || "").trim()) miss.push("first_name");
  if (!String(p.last_name || "").trim()) miss.push("last_name");
  if (!String(p.current_province || "").trim()) miss.push("current_province");
  if (!(Array.isArray(p.education) ? p.education : []).some(e => e && typeof e === "object" && String(e.degree || "").trim())) miss.push("education");
  if (!(Array.isArray(p.languages) ? p.languages : []).some(l => l && typeof l === "object" && String(l.name || "").trim())) miss.push("languages");
  const skills = p.skills && typeof p.skills === "object" && !Array.isArray(p.skills) ? p.skills : {};
  if (!flat(Object.values(skills)).length) miss.push("skills");
  return { complete: !miss.length, missing: miss };
}

// Strict matching: only what the vacancy actually states is evaluated; nothing is invented about the user.
// Education, experience and languages are treated as MANDATORY; skills and location as PREFERRED.
export function matchJob(p, job) {
  const comps = [], matching = [], missing = [], reasons = [], skipped = [];
  const reqEdu = level(job.education);
  if (reqEdu) {
    const have = Math.max(0, ...(Array.isArray(p.education) ? p.education : []).filter(e => e && typeof e === "object").map(e => level(e.degree)));
    const ok = have >= reqEdu;
    comps.push({ w: 25, s: ok ? 1 : have ? 0.4 * have / reqEdu : 0, ok, m: true });
    (ok ? matching : missing).push({ type: "education", detail: job.education, mandatory: true });
  } else skipped.push("education");
  const reqY = parseFloat((String(job.experience || "").match(/\d+(\.\d+)?/) || [])[0]);
  if (!isNaN(reqY)) {
    const have = expYears(p.experience), ok = have >= reqY;
    comps.push({ w: 20, s: reqY === 0 ? 1 : Math.min(1, have / reqY), ok, m: true });
    (ok ? matching : missing).push({ type: "experience", detail: `${job.experience} (you: ${have}y)`, mandatory: true });
  } else skipped.push("experience");
  const reqL = flat(job.languages).map(lang);
  if (reqL.length) {
    const mine = new Set((Array.isArray(p.languages) ? p.languages : []).filter(l => l && typeof l === "object").map(l => lang(String(l.name || "").toLowerCase().trim())));
    const hit = reqL.filter(l => mine.has(l)), miss = reqL.filter(l => !mine.has(l));
    comps.push({ w: 20, s: hit.length / reqL.length, ok: !miss.length, m: true });
    if (hit.length) matching.push({ type: "languages", detail: hit.join(", "), mandatory: true });
    if (miss.length) missing.push({ type: "languages", detail: miss.join(", "), mandatory: true });
  } else skipped.push("languages");
  const reqS = flat(job.skills), mineS = flat(Object.values(p.skills && typeof p.skills === "object" && !Array.isArray(p.skills) ? p.skills : {}));
  if (reqS.length) {
    const hit = reqS.filter(r => mineS.some(m => m === r || (m.length > 2 && (m.includes(r) || r.includes(m))))), miss = reqS.filter(r => !hit.includes(r));
    comps.push({ w: 25, s: hit.length / reqS.length, ok: true, m: false });
    if (hit.length) matching.push({ type: "skills", detail: hit.join(", "), mandatory: false });
    if (miss.length) missing.push({ type: "skills", detail: miss.join(", "), mandatory: false });
  } else skipped.push("skills");
  if (job.province) {
    const ok = [p.current_province, p.original_province].some(x => x && x.toLowerCase().trim() === job.province.toLowerCase().trim());
    comps.push({ w: 10, s: ok ? 1 : 0, ok, m: false });
    (ok ? matching : missing).push({ type: "location", detail: job.province, mandatory: false });
  } else skipped.push("location");
  if (!comps.length) return { score: null, level: "insufficient_data", matching, missing, reasons, skipped };
  let score = Math.round(100 * comps.reduce((a, c) => a + c.w * c.s, 0) / comps.reduce((a, c) => a + c.w, 0));
  const mandMissing = missing.some(x => x.mandatory);
  if (mandMissing) score = Math.min(score, 59);
  else reasons.push({ type: "all_mandatory_met" });
  if (matching.some(x => x.type === "skills")) reasons.push({ type: "skills", detail: matching.find(x => x.type === "skills").detail });
  const hay = `${job.title} ${job.category}`.toLowerCase();
  const hit = flat(p.interests).find(i => i.length > 2 && hay.includes(i));
  if (hit) reasons.push({ type: "interest", detail: hit });
  return { score, level: score >= 75 ? "strong" : score >= 60 ? "good" : score >= 40 ? "partial" : "weak", matching, missing, reasons, skipped };
}
