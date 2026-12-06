const LV = [["phd|doctorate", 5], ["master|msc|\\bma\\b|mba", 4], ["bachelor|bsc|\\bba\\b|licen", 3], ["associate|diploma|grade 14|14th", 2], ["high school|secondary|grade 12|baccalaureate", 1]];
const level = s => { s = String(s || "").toLowerCase(); for (const [re, l] of LV) if (new RegExp(re).test(s)) return l; return 0; };
const split = s => String(s || "").toLowerCase().split(/[,;\n/|]+/).map(x => x.trim()).filter(Boolean);
const flat = x => Array.isArray(x) ? x.flatMap(flat) : split(x);
const ALIAS = { farsi: "dari", persian: "dari", pashtu: "pashto", pushto: "pashto" };
const lang = s => ALIAS[s] || s;

export function expYears(exp = []) {
  let y = 0;
  for (const e of exp) {
    const s = new Date(e.start); if (isNaN(s)) continue;
    const en = e.current || !e.end ? new Date() : new Date(e.end); if (isNaN(en) || en < s) continue;
    y += (en - s) / (365.25 * 864e5);
  }
  return Math.round(y * 10) / 10;
}

export function completeness(p = {}) {
  const miss = [];
  if (!p.first_name) miss.push("first_name");
  if (!p.last_name) miss.push("last_name");
  if (!p.current_province) miss.push("current_province");
  if (!(p.education || []).some(e => e.degree)) miss.push("education");
  if (!(p.languages || []).some(l => l.name)) miss.push("languages");
  if (!flat(Object.values(p.skills || {})).length) miss.push("skills");
  return { complete: !miss.length, missing: miss };
}

// Strict matching: only what the vacancy actually states is evaluated; nothing is invented about the user.
// Education, experience and languages are treated as MANDATORY; skills and location as PREFERRED.
export function matchJob(p, job) {
  const comps = [], matching = [], missing = [], reasons = [], skipped = [];
  const reqEdu = level(job.education);
  if (reqEdu) {
    const have = Math.max(0, ...(p.education || []).map(e => level(e.degree)));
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
    const mine = new Set((p.languages || []).map(l => lang(String(l.name || "").toLowerCase().trim())));
    const hit = reqL.filter(l => mine.has(l)), miss = reqL.filter(l => !mine.has(l));
    comps.push({ w: 20, s: hit.length / reqL.length, ok: !miss.length, m: true });
    if (hit.length) matching.push({ type: "languages", detail: hit.join(", "), mandatory: true });
    if (miss.length) missing.push({ type: "languages", detail: miss.join(", "), mandatory: true });
  } else skipped.push("languages");
  const reqS = flat(job.skills), mineS = flat(Object.values(p.skills || {}));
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
