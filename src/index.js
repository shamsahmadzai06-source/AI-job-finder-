import { signup, login, logout, authUser } from "./auth.js";
import { matchJob, completeness } from "./match.js";
import { discoverLogo } from "./logo.js";
import { employer, adminClaims } from "./employer.js";
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const today = () => new Date().toISOString().slice(0, 10);

function computeStatus(j) {
  if (j.status === "pending_review") return "under_verification";
  if (["expired", "filled", "source_unavailable", "rejected"].includes(j.status)) return j.status;
  if (!j.deadline) return "under_verification";
  const d = (new Date(j.deadline) - new Date(today())) / 864e5;
  if (d < 0) return "expired";
  if (d <= 7) return "closing_soon";
  return j.status === "under_verification" ? "under_verification" : "open";
}

async function listJobs(env, p) {
  const w = [], b = [];
  const q = p.get("q");
  if (q) {
    w.push("(j.title LIKE ? OR o.name LIKE ? OR COALESCE(j.description,'') LIKE ? OR COALESCE(j.skills,'') LIKE ? OR COALESCE(j.category,'') LIKE ?)");
    b.push("%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%");
  }
  for (const [k, col] of [["province", "j.province"], ["category", "j.category"], ["type", "j.employment_type"], ["org", "j.org_id"]]) {
    if (p.get(k)) { w.push(col + " = ?"); b.push(p.get(k)); }
  }
  const includeExpired = p.get("include_expired") === "1";
  if (!includeExpired) w.push("j.status NOT IN ('expired','filled','rejected','source_unavailable')");
  const page = Math.max(1, +p.get("page") || 1), size = 20;
  // Fetch before pagination because a deadline may only be discoverable inside
  // the announcement text. Filter after enrichment to prevent expired notices
  // from leaking into the public feed or creating empty/missing pages.
  const where = w.length ? "WHERE " + w.join(" AND ") + " AND " : "WHERE ";
  const sql = "SELECT j.*, o.name AS org_name, o.logo_url, o.logo_status, o.website FROM jobs j JOIN organizations o ON o.id=j.org_id " + where +
    "j.is_demo=0 AND o.is_demo=0 AND lower(j.title) NOT LIKE '%job application form%' AND lower(j.title) NOT LIKE '%organization of future society development%' AND lower(j.title) NOT LIKE '%view all vacancies%' AND lower(j.title) NOT LIKE '%careers & jobs%' AND lower(j.title) NOT LIKE '%careers and jobs%' AND lower(j.title) NOT LIKE '%careers & vacancies%' AND lower(j.title) NOT LIKE '%careers and vacancies%' AND lower(j.title) NOT LIKE '%job vacancies%' AND lower(trim(j.title)) NOT IN (lower(trim(o.name)), lower(trim(replace(o.name,' of Afghanistan','')))) AND NOT (lower(j.title)='wash & engineering' AND lower(j.source_url) LIKE '%department-wash.php%') ORDER BY j.published_at DESC LIMIT 1000";
  const { results } = await env.DB.prepare(sql).bind(...b).all();
  const enriched = results.map(j => {
    const job = { ...j, deadline: j.deadline || findDeadline(j.description || "") || null, published_at: j.published_at || findPublished(j.description || "") || null };
    return { ...job, status: computeStatus(job) };
  });
  const visible = includeExpired ? enriched : enriched.filter(j => !["expired","filled","rejected","source_unavailable"].includes(j.status));
  return visible.slice((page - 1) * size, page * size);
}

// Scanner: real fetches only. Orgs without a verified careers_url are skipped, never faked.
async function robotsAllows(base, path) {
  try {
    const r = await fetch(new URL("/robots.txt", base), { headers: { "user-agent": "AIJobFinderAF/1.0" }, signal: AbortSignal.timeout(3000) });
    if (!r.ok) return true;
    let applies = false;
    for (const line of (await r.text()).split("\n")) {
      const l = line.trim();
      if (/^user-agent:\s*\*/i.test(l)) applies = true;
      else if (/^user-agent:/i.test(l)) applies = false;
      else if (applies && /^disallow:/i.test(l)) {
        const rule = l.split(":")[1]?.trim();
        if (rule && path.startsWith(rule)) return false;
      }
    }
    return true;
  } catch { return true; }
}

function normalizeVacancyTokens(value) {
  return cleanHtml(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
}
function cleanHtml(value) {
  return String(value || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ").trim();
}
function sameOfficialHost(candidate, official, careersUrl = null) {
  try {
    const a = new URL(candidate);
    const host = a.hostname.toLowerCase().replace(/^www\./, "");
    const roots = [official, careersUrl].filter(Boolean).map(value => {
      try { return new URL(value).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
    }).filter(Boolean);
    // A different recruitment host is allowed only when the employer's official
    // careers_url explicitly points to it (e.g. an employer-linked Workday portal).
    return a.protocol === "https:" && roots.some(root => host === root || host.endsWith("." + root));
  } catch { return false; }
}
function normalizeDateDigits(value) {
  return String(value || "").replace(/[۰-۹٠-٩]/g, ch => {
    const p = "۰۱۲۳۴۵۶۷۸۹".indexOf(ch);
    return String(p >= 0 ? p : "٠١٢٣٤٥٦٧٨٩".indexOf(ch));
  }).replace(/[‐‑‒–—]/g, "-").trim();
}
function jalaliToGregorian(jy, jm, jd) {
  if (jm < 1 || jm > 12 || jd < 1 || jd > (jm <= 6 ? 31 : jm <= 11 ? 30 : 29)) return null;
  jy += 1595;
  let days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + jd
    + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097); days %= 146097;
  if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const monthDays = [0,31,((gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0) ? 29 : 28,31,30,31,30,31,31,30,31,30,31];
  let gm = 1;
  while (gm <= 12 && gd > monthDays[gm]) { gd -= monthDays[gm]; gm++; }
  return validDateParts(gy, gm, gd) ? gy+"-"+String(gm).padStart(2,"0")+"-"+String(gd).padStart(2,"0") : null;
}
function parseAfghanMonthDate(value) {
  const months = {"حمل":1,"وری":1,"ثور":2,"غویی":2,"جوزا":3,"غبرګولی":3,"سرطان":4,"چنګاښ":4,"اسد":5,"زمری":5,"سنبله":6,"وږی":6,"میزان":7,"تله":7,"عقرب":8,"لړم":8,"قوس":9,"لیندۍ":9,"جدی":10,"مرغومی":10,"دلو":11,"سلواغه":11,"حوت":12,"کب":12};
  const m=String(value||"").match(/^(\d{1,2})\s+([\u0600-\u06FF]+)\s+(13\d{2}|14\d{2})$/);
  return m ? jalaliToGregorian(+m[3],months[m[2]],+m[1]) : null;
}
function validDateParts(year, month, day) {
  if (!Number.isInteger(year) || year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}
function parseDateValue(v, monthFirst = false) {
  if (!v) return null;
  const raw = normalizeDateDigits(v).replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi,"$1").replace(/,\s*/g," ");
  let m = raw.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (m) return +m[1] >= 1300 && +m[1] <= 1499 ? jalaliToGregorian(+m[1],+m[2],+m[3]) : (validDateParts(+m[1], +m[2], +m[3]) ? m[1]+"-"+String(+m[2]).padStart(2,"0")+"-"+String(+m[3]).padStart(2,"0") : null);
  m = raw.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/);
  if (m) {
    const a=+m[1], b=+m[2], year=+m[3];
    // Afghan official notices often use Solar Hijri years (13xx/14xx).
    // Do not misinterpret those as Gregorian dates.
    if (year >= 1300 && year <= 1499) return jalaliToGregorian(year, b, a);
    if (year < 1900 || year > 2200) return null;
    let day, month;
    if (b <= 12 && a <= 31) { day=a; month=b; }
    else if (a <= 12 && b <= 31) { month=a; day=b; }
    else return null;
    return validDateParts(year,month,day) ? year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0") : null;
  }
  const afghanMonth = parseAfghanMonthDate(raw);
  if (afghanMonth) return afghanMonth;
  let day, monthName, year;
  m=raw.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})$/);
  if(m){day=+m[1];monthName=m[2];year=+m[3];}
  else {m=raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2})\s+(20\d{2})$/);if(m){monthName=m[1];day=+m[2];year=+m[3];}}
  if(monthName){
    const months={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
    const month=months[monthName.slice(0,3).toLowerCase()];
    if(month&&validDateParts(year,month,day))return year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
  }
  return null;
}
function findLabeledDate(text, kind) {
  const s=normalizeDateDigits(cleanHtml(text));
  const labels = kind === "deadline"
    ? /(?:application\s+deadline|deadline|closing\s+date|expired\s+on|apply\s+before|applications?\s+close|last\s+date(?:\s+to\s+apply)?|expires?|expiry\s+date|valid\s+(?:through|until)|مهلت\s+(?:نهایی|درخواست|ارسال)|آخرین\s+مهلت|تاریخ\s+(?:ختم|پایان)|تاریخ\s+آخرین\s+درخواست|تاریخ\s+انقضا|د\s+غوښتنلیک\s+وروستۍ\s+نېټه|د\s+پای\s+نېټه)/i
    : /(?:announcement\s+date|announce\s+date|date\s+announced|opening\s+date|date\s+of\s+announcement|date\s+of\s+advertisement|advertisement\s+date|date\s+of\s+posting|posting\s+date|publish\s+date|posted\s+date|date\s+posted|posted\s+on|posted|published\s+on|publication\s+date|issue\s+date|advertised\s+on|تاریخ\s+(?:نشر|اعلان|انتشار)|تاریخ\s+صدور|د\s+(?:اعلان|نشر)\s+نېټه)/i;
  const date = /((?:20|13|14)\d{2}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[/. -]\d{1,2}[/. -](?:20|13|14)\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+(?:20|13|14)\d{2}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+(?:20|13|14)\d{2}|\d{1,2}\s+[\u0600-\u06FF]+\s+(?:13|14)\d{2})/
  const re = new RegExp(labels.source + "[^\\n]{0,180}?" + date.source, "gi");
  for (const m of s.matchAll(re)) {
    const raw=m[0].match(date)?.[0];
    const parsed=parseDateValue(raw);
    if(parsed)return parsed;
  }
  return null;
}
function findDeadline(text) { return findLabeledDate(text,"deadline"); }
function findPublished(text) { return findLabeledDate(text,"published"); }
function extractHtmlDate(html, kind) {
  const source = String(html || "");
  const labels = kind === "deadline"
    ? /(?:application\s+deadline|closing\s+date|last\s+date\s+to\s+apply|apply\s+before|applications?\s+close|valid\s+through|valid\s+until|expiry\s+date|expires?|مهلت\s+(?:نهایی|درخواست)|آخرین\s+مهلت|تاریخ\s+(?:ختم|پایان|انقضا)|د\s+غوښتنلیک\s+وروستۍ\s+نېټه|د\s+پای\s+نېټه)/i
    : /(?:date\s+posted|posted\s+on|posting\s+date|published\s+on|publication\s+date|date\s+of\s+announcement|announcement\s+date|publish\s+date|advertisement\s+date|date\s+of\s+advertisement|advertised\s+on|date\s+issued|تاریخ\s+(?:نشر|اعلان|انتشار|صدور)|د\s+(?:اعلان|نشر)\s+نېټه)/i;
  const datePattern = /((?:20|13|14)\d{2}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[/. -]\d{1,2}[/. -](?:20|13|14)\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}\s+[\u0600-\u06FF]+\s+(?:13|14)\d{2})/;
  const metaNames = kind === "deadline"
    ? /(?:validthrough|valid_through|closingdate|closing_date|applicationdeadline|application_deadline|expires)/
    : /(?:datepublished|date_published|dateposted|date_posted|article:published_time|published_time)/;
  for (const m of source.matchAll(/<(?:meta|time)\b([^>]*)>/gi)) {
    const attrs = m[1];
    const key = (attrs.match(/(?:name|property|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1] || "").toLowerCase();
    const value = attrs.match(/(?:content|datetime)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (value && (metaNames.test(key) || (kind === "deadline" && /validThrough/i.test(attrs)))) {
      const parsed = parseDateValue(value.slice(0, 10)) || parseDateValue(value);
      if (parsed) return parsed;
    }
  }
  const text = cleanHtml(source);
  for (const m of text.matchAll(new RegExp(labels.source + "[^\\n.]{0,140}?" + datePattern.source, "gi"))) {
    const date = m[0].match(datePattern)?.[0];
    const parsed = parseDateValue(date, kind === "deadline" && /expires?|expiry|valid through/i.test(m[0]));
    if (parsed) return parsed;
  }
  const labeled = kind === "deadline" ? findDeadline(text) : findPublished(text);
  if (labeled) return labeled;
  return null;
}
function extractJobFacts(text) {
  const s=cleanHtml(text);
  const facts={province:null,employment_type:null,education:null,experience:null,languages:null,skills:null,salary:null,category:null,
    location_details:null,location_type:null,openings:null,work_hours:null,contract_duration:null,salary_currency:null,salary_period:null,
    benefits:null,responsibilities:null,qualifications:null,apply_instructions:null,apply_email:null};
  const type=s.match(/\b(full[ -]?time|part[ -]?time|contract(?:ual)?|internship|temporary|permanent)\b/i);
  if(type) facts.employment_type=/full[ -]?time/i.test(type[1])?"Full-time":/part[ -]?time/i.test(type[1])?"Part-time":/^contract/i.test(type[1])?"Contract":/^internship/i.test(type[1])?"Internship":type[1];
  const provinces=["Badakhshan","Badghis","Baghlan","Balkh","Bamyan","Daykundi","Farah","Faryab","Ghazni","Ghor","Helmand","Herat","Jowzjan","Kabul","Kandahar","Kapisa","Khost","Kunar","Kunduz","Laghman","Logar","Nangarhar","Nimroz","Nuristan","Paktia","Paktika","Panjshir","Parwan","Samangan","Sar-e Pol","Takhar","Uruzgan","Wardak","Zabul"];
  const provincePattern=provinces.slice().sort((a,b)=>b.length-a.length).join("|");
  const loc=s.match(new RegExp("\\b(?:location|duty station)\\s*[:：-]?\\s*("+provincePattern+")(?:\\s*,\\s*Afghanistan)?\\b","i"));
  if(loc){
    const found=provinces.find(p=>p.toLowerCase()===loc[1].trim().toLowerCase());
    if(found){facts.province=found;facts.location_details=found+", Afghanistan";}
  }
  const edu=s.match(/\b((?:a\s+)?(?:bachelor(?:['’]s)?|master(?:['’]s)?|bba|mba|b\.com|acca|diploma|degree|certified|certificate|high school|12th grade)[^.;]{0,160})/i);
  if(edu) facts.education=edu[1].trim();
  const exp=s.match(/\bexperience\b\s*[:：-]?\s*((?:at least\s*)?\d+(?:\s*[-–—]\s*\d+)?\+?\s*(?:years?|months?))/i)
    || s.match(/\b((?:at least\s*)?\d+(?:\s*[-–—]\s*\d+)?\+?\s*(?:years?|months?))\s+(?:of\s+)?(?:relevant\s+|professional\s+|work\s+)?experience\b/i);
  if(exp) facts.experience=(exp[1]||exp[0]).replace(/\s+/g," ").trim();
  const langs=s.match(/\blanguages?\s*[:：-]\s*([^.;]{2,120})/i); if(langs) facts.languages=langs[1].trim();
  const skills=s.match(/\bskills?\s*[:：-]\s*([^.;]{2,220})/i);
  const skillParts=[];
  if(skills) skillParts.push(skills[1].trim());
  const knowledge=s.match(/\bin-depth knowledge of\s+([^.;]{2,220})/i); if(knowledge) skillParts.push(knowledge[1].trim());
  const skillIn=s.match(/\b(?:advanced\s+)?skills?\s+in\s+([^.;]{2,220})/i); if(skillIn) skillParts.push(skillIn[1].trim());
  if(skillParts.length) facts.skills=[...new Set(skillParts)].join("; ");
  const salary=s.match(/\b(?:salary|compensation|remuneration)\s*[:：-]?\s*([^.;]{2,120})/i);
  if(salary) facts.salary=salary[1].split(/\s+(?:vacancy\s+number|what\s+you.?ll\s+do|responsibilities|requirements)\b/i)[0].trim();
  const cat=s.match(/\b(?:category|sector|department)\s*[:：-]\s*([^.;]{2,100})/i); if(cat) facts.category=cat[1].trim();
  const openings=s.match(/\b(?:vacancies|open\s+positions|number\s+of\s+positions|openings)\s*[:：-]?\s*(\d+)\s*(?:positions?|vacancies?)?/i);
  if(openings) facts.openings=+openings[1];
  const duration=s.match(/\bcontract\s+duration\s*[:：-]?\s*([^.;]{2,60})/i); if(duration) facts.contract_duration=duration[1].split(/\s+(?:salary|vacancy\s+number)\b/i)[0].trim();
  const hours=s.match(/\b(?:working\s+hours|work\s+hours|office\s+hours)\s*[:：-]?\s*([^.;]{2,80})/i); if(hours) facts.work_hours=hours[1].trim();
  const benefits=s.match(/\bbenefits?\s*[:：-]\s*([^.;]{2,220})/i); if(benefits) facts.benefits=benefits[1].trim();
  const currency=s.match(/\b(AFN|USD|EUR)\b/i); if(currency) facts.salary_currency=currency[1].toUpperCase();
  const period=s.match(/\b(monthly|per\s+month|daily|per\s+day|hourly|per\s+hour|annual|annually)\b/i);
  if(period) facts.salary_period=/month/i.test(period[1])?"Monthly":/day/i.test(period[1])?"Daily":/hour/i.test(period[1])?"Hourly":"Annual";
  facts.location_type=/\bremote\b/i.test(s)?"Remote":/\bhybrid\b/i.test(s)?"Hybrid":/\bon[- ]site\b/i.test(s)?"On-site":null;
  const responsibilities=s.match(/(?:what\s+you.?ll\s+do|key\s+responsibilities|responsibilities)\s*[:：-]?\s*([\s\S]{20,1800}?)(?=\s+(?:experience\s*&\s*requirements|experience\s+and\s+requirements|qualifications|your\s+next\s+step|how\s+to\s+apply)\b)/i);
  if(responsibilities) facts.responsibilities=responsibilities[1].trim().slice(0,4000);
  const qualifications=s.match(/(?:experience\s*&\s*requirements|experience\s+and\s+requirements|qualifications)\s*[:：-]?\s*([\s\S]{20,1800}?)(?=\s+(?:your\s+next\s+step|how\s+to\s+apply|part\s+of\s+team)\b)/i);
  if(qualifications) facts.qualifications=qualifications[1].trim().slice(0,4000);
  const instructions=s.match(/(?:how\s+to\s+apply|application\s+procedure|submit\s+your\s+application)\s*[:：-]?\s*([\s\S]{20,900}?)(?=\s+(?:part\s+of\s+team|back\s+to\s+all|related\s+vacancies)\b)/i);
  if(instructions) facts.apply_instructions=instructions[1].trim().slice(0,2000);
  return facts;
}
function findApplyEmail(text) {
  const raw=String(text||"");
  const mailto=raw.match(/href\s*=\s*["']mailto:([^"'?\s>]+)/i)?.[1];
  if(mailto && /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(mailto)) return mailto;
  const decodeCfEmail=hex=>{
    if(!/^[0-9a-f]{4,}$/i.test(hex)||hex.length%2) return null;
    const key=parseInt(hex.slice(0,2),16); let decoded="";
    for(let i=2;i<hex.length;i+=2) decoded+=String.fromCharCode(parseInt(hex.slice(i,i+2),16)^key);
    return /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(decoded)?decoded:null;
  };
  for(const m of raw.matchAll(/data-cfemail=["']([0-9a-f]{4,})["']/gi)){const email=decodeCfEmail(m[1]);if(email)return email;}
  for(const m of raw.matchAll(/email-protection#([0-9a-f]{4,})/gi)){const email=decodeCfEmail(m[1]);if(email)return email;}
  const s=cleanHtml(raw);
  const section=s.match(/(?:procedure\s+for\s+submission\s+of\s+applications|how\s+to\s+apply|application\s+procedure|submit\s+your\s+application)([\s\S]{0,1800})/i);
  const scope=section?section[1]:s;
  const matches=scope.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig)||[];
  return matches[0]||null;
}
async function scanOrg(env, org) {
  const started = new Date().toISOString();
  const log = (result, found, message, a = 0, u = 0, x = 0) => env.DB.prepare("INSERT INTO scan_logs (org_id,started_at,result,found,message,new_count,updated_count,expired_count) VALUES (?,?,?,?,?,?,?,?)").bind(org.id, started, result, found, message, a, u, x).run();
  const skipped = async message => {
    await env.DB.prepare("UPDATE organizations SET last_scan_at=? WHERE id=?").bind(started, org.id).run();
    return log("skipped", 0, message);
  };
  try {
    const url = new URL(org.careers_url);
    if (url.protocol !== "https:" || !sameOfficialHost(url.href, org.website || url.origin, org.careers_url))
      return skipped("Careers URL is not on the registered official domain");
    if (!(await robotsAllows(url.origin, url.pathname))) return skipped("Blocked by robots.txt");
    const r = await fetch(url, { headers: { "user-agent": "AIJobFinderAF/1.0 (+official vacancy index)" }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) { await env.DB.prepare("UPDATE organizations SET last_scan_at=? WHERE id=?").bind(started,org.id).run(); return log("failed", 0, "HTTP " + r.status); }
    const html = (await r.text()).slice(0, 1500000);
    if (/account\s+(?:has\s+been\s+)?suspended|suspendedpage\.cgi|this\s+account\s+has\s+been\s+suspended/i.test(html)) {
      await env.DB.prepare("UPDATE jobs SET status='source_unavailable',last_verified_at=? WHERE org_id=? AND status NOT IN ('filled','rejected')").bind(started,org.id).run();
      return log("failed", 0, "Official vacancy source is suspended or unavailable");
    }
    const candidates = new Map();
    const add = item => {
      if (!item.title || !item.url || !sameOfficialHost(item.url, org.website || url.origin, org.careers_url)) return;
      const title = cleanHtml(item.title).slice(0,240);
      const norm = v => cleanHtml(v).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      // Never index an employer/page heading as a vacancy title.
      const shortOrgName = norm(org.name).replace(/\bof afghanistan\b/g, "").trim();
      if (norm(title) === norm(org.name) || norm(title) === shortOrgName ||
          (/^(?:ministry|department|directorate|organization|organisation|about|home|opportunities)\b/i.test(title) && !/(officer|manager|assistant|coordinator|director|specialist|engineer|teacher|driver|accountant|consultant|intern|trainer|mobilizer|advisor|analyst|associate|administrator|technician|secretary|clerk|nurse|midwife|doctor|pharmacist|finance|procurement|logistics|data|monitoring|evaluation|supervisor|chief|member|expert|executive|وظیف|بست|کارمند|مدیر|استاد|انجنیر|معلم|آمر|متخصص|مشاور|حسابدار|پرستار)/i.test(title)) ||
          /^(?:all\s+)?(?:jobs?|vacancies?|careers?|open\s+positions)$/i.test(title) ||
          /^(?:vacancy|vacancies|job|jobs)\s*(?:\|\s*afgov)?$/i.test(title) ||
          /^the\s+un\s+resident\s+coordinator'?s\s+office\b/i.test(title) ||
          /(?:\b(?:exam(?:ination)?\s+results?|test\s+results?|shortlisted\s+candidates|interview\s+schedule)\b|ازموینې|ازموینو|امتحان|نتایج|نتیجه)/i.test(title) ||
          /(careers?\s*(and|&)\s*(job\s*)?announcements|careers?\s*(and|&)\s*vacancies|job\s*announcements|job\s+vacancies?|available jobs|vacancies?\s*page|link\s+for\s+vacancies|current\s+openings)/i.test(title)) return;
      if (title.length < 5 || !/(vacan|job|position|officer|manager|assistant|coordinator|director|specialist|engineer|teacher|driver|accountant|consultant|intern|trainer|mobilizer|advisor|analyst|associate|administrator|technician|secretary|clerk|nurse|midwife|doctor|pharmacist|psychologist|social worker|legal|procurement|logistics|human resources|\bhr\b|finance|accounting|data|information|communication|monitoring|evaluation|safeguarding|protection|outreach|community|agriculture|veterinary|laboratory|quality|supervisor|superintendent|head|chief|member|expert|executive|cfo|cto|ceo|board|professional|cleaner|cook|guard|security|warehouse|cashier|sales|marketing|support|representative|operator|translator|interpreter|researcher|lecturer|professor|وظیف|استخدام|بست|علمي غړي|ښوونک|آموزگار|مدیر|کارمند|متخصص|مشاور|انجنیر|قابل|داکتر|معلم|استاد|آمر|مسئول|همکار|مامور|کارشناس|حسابدار|پرستار)/i.test(title)) return;
      const candidateKey = item.rowOnly ? item.url.split("#")[0] + "#" + norm(title) : item.url.split("#")[0];
      candidates.set(candidateKey, { ...item, title });
    };
    // Ministry of Economy uses vacancy cards embedded on its homepage.
    // The dedicated /Vacancy-card index currently renders an empty list, while
    // homepage cards contain the individual detail URLs and full descriptions.
    const vacancyCardStarts=[...html.matchAll(/<div class="w-full animate-in fade-in duration-500"/gi)];
    for(let vi=0;vi<vacancyCardStarts.length;vi++){
      const start=vacancyCardStarts[vi].index;
      const end=vi+1<vacancyCardStarts.length?vacancyCardStarts[vi+1].index:Math.min(html.length,start+30000);
      const card=html.slice(start,end);
      const link=card.match(/href=["']([^"']*\/Vacancy-card\/[0-9a-f-]{36})["']/i);
      if(!link) continue;
      let target; try{target=new URL(link[1],url).href;}catch{continue;}
      const heading=card.match(/<h[2-5]\b[^>]*>([\s\S]*?)<\/h[2-5]>/i);
      const overlay=card.match(/<p[^>]*class=["'][^"']*truncate[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
      const imageAlt=card.match(/<img\b[^>]*alt=["']([^"']+)["']/i);
      const title=cleanHtml(heading?.[1]||overlay?.[1]||imageAlt?.[1]||"");
      if(!title || title.length<5) continue;
      add({title,url:target,description:cleanHtml(card),sectionHtml:card,structured:false,rowOnly:true,inline:true,apply:target});
    }
    for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      let data; try { data = JSON.parse(m[1]); } catch { continue; }
      const queue = [].concat(data);
      while (queue.length) {
        const n = queue.shift(); if (!n || typeof n !== "object") continue;
        if (n["@graph"]) queue.push(...[].concat(n["@graph"]));
        if ([].concat(n["@type"] || []).includes("JobPosting") && n.title) {
          let jobUrl; try { jobUrl = new URL(n.url || url.href,url).href; } catch { continue; }
          add({title:n.title,url:jobUrl,description:cleanHtml(n.description),deadline:n.validThrough?String(n.validThrough).slice(0,10):null,published:n.datePosted?String(n.datePosted).slice(0,10):null,structured:true});
        }
      }
    }
    for (const m of html.matchAll(/<a\b([^>]*?)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi)) {
      const href=m[2], label=cleanHtml(m[4]);
      if (href.includes("#") || /(application form|online application|apply now|active vacancies|job archive|careers? portal)/i.test(label)) continue;
      if (!/(job|vacan|career|position|officer|manager|assistant|coordinator|specialist|engineer|teacher|driver|وظیف|استخدام)/i.test(href+" "+label)) continue;
      let target; try { target=new URL(href,url).href; } catch { continue; }
      if (!sameOfficialHost(target,org.website||url.origin,org.careers_url)) continue;
      if (!candidates.has(target)) add({title:label,url:target,description:"",structured:false});
    }
    // Extract job headings with their own nearby text; headings are often not linked.
    const headings = [...html.matchAll(/<h[2-5]\b[^>]*>([\s\S]*?)<\/h[2-5]>/gi)];
    for (let hi = 0; hi < headings.length; hi++) {
      const title = cleanHtml(headings[hi][1]);
      if (title.length < 7 || title.length > 180 ||
          !/(officer|manager|assistant|coordinator|director|specialist|engineer|teacher|driver|accountant|consultant|intern|trainer|mobilizer|advisor|lead|analyst|associate|administrator|technician|secretary|clerk|nurse|midwife|doctor|pharmacist|expert|member|chief|procurement|logistics|finance|accounting|data|monitoring|evaluation|safeguarding|protection|outreach|community|agriculture|veterinary|laboratory|quality|supervisor|head|cleaner|cook|guard|security|warehouse|cashier|sales|marketing|support|representative|operator|translator|interpreter|researcher|lecturer|professor|وظیف|بست|کارمند|مدیر|استاد|انجنیر|معلم|آمر|متخصص|مشاور|حسابدار|پرستار)/i.test(title) ||
          /(application form|apply now|active opening|job archive|career|vacanc|organization of future society)/i.test(title)) continue;
      const start = headings[hi].index + headings[hi][0].length;
      const end = hi + 1 < headings.length ? headings[hi + 1].index : Math.min(html.length, start + 7000);
      const section = html.slice(start, Math.min(end, start + 7000));
      let sectionText = cleanHtml(section);
      // Some career pages place several vacancy cards inside one heading region.
      // Stop the current record at the next explicit vacancy reference so details
      // from the following job cannot leak into this job description.
      const vacancyRefs = [...sectionText.matchAll(/\bVA-[A-Z0-9-]+\b/gi)];
      if (vacancyRefs.length > 1) sectionText = sectionText.slice(0, vacancyRefs[1].index).trim();
      if (/(filled on|completed successfully|position filled)/i.test(sectionText)) continue;
      if (!/(open for applications|apply to|submit application|deadline|closing date|apply now|خالي\s+بست|بستونه|بست\s+اعلان|غوښتنلیک|درخواست|مهلت|وروستۍ\s+نېټه)/i.test(sectionText)) continue;
      const code = section.match(/\b(VA-[A-Z0-9-]+)\b/i)?.[1] || "heading-" + headings[hi].index;
      let detailUrl = url.href.split("#")[0];
      const titleTokens=normalizeVacancyTokens(title).filter(t=>t.length>2);
      const sectionAnchors=[...section.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)];
      let bestAnchor=null,bestScore=0;
      for(const a of sectionAnchors){
        try{
          const target=new URL(a[1],url);
          if(!sameOfficialHost(target.href,org.website||url.origin,org.careers_url)) continue;
          const pathTokens=target.pathname.toLowerCase().split(/[^a-z0-9]+/).filter(t=>t.length>2);
          const score=titleTokens.filter(t=>pathTokens.includes(t)).length;
          if(score>bestScore){bestScore=score;bestAnchor=target.href;}
        }catch{}
      }
      // Require at least two matching title words to avoid attaching a neighboring
      // vacancy detail page merely because it shares a generic word such as "officer".
      if(bestAnchor && bestScore>=2) detailUrl=bestAnchor;
      add({ title, url: detailUrl, detailUrl, description: sectionText, sectionHtml: section.slice(0, 7000), deadline: findDeadline(sectionText), structured: false, rowOnly: true, inline: true, vacancyCode: code });
    }
    // Parse table vacancy boards with their column headers so Posted / Expired On
    // dates are attached to the correct job row rather than lost in header markup.
    for (const tableMatch of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
      const tableHtml=tableMatch[1], rows=[...tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
      if (!rows.length) continue;
      let headers=[];
      const headerRow=rows.find(row=>/<th\b/i.test(row[1])) || rows[0];
      if(headerRow) headers=[...headerRow[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(x=>cleanHtml(x[1]).toLowerCase());
      const postedIndex=headers.findIndex(x=>/(posted|publish|announcement\s+date|date\s+announced|date\s+issued|نشر|اعلان|نشرېدو|اعلانېدو)/i.test(x));
      const deadlineIndex=headers.findIndex(x=>/(deadline|expired\s+on|closing|expiry|last\s+date|مهلت|ختم|پای)/i.test(x));
      for(const row of rows){
        const rowHtml=row[1], rowText=cleanHtml(rowHtml);
        if(!rowText || /(position filled|filled on|completed successfully)/i.test(rowText)) continue;
        const cells=[...rowHtml.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x=>cleanHtml(x[1]));
        const titleCell=cells.find(x=>x.length>=5 && /(officer|manager|assistant|coordinator|director|specialist|engineer|teacher|driver|accountant|consultant|intern|trainer|mobilizer|analyst|administrator|technician|secretary|clerk|nurse|doctor|finance|procurement|logistics|data|monitoring|evaluation|supervisor|کارمند|مدیر|انجنیر|استاد|متخصص|مشاور|بست|آموزگار|ښوونک|حسابدار|پرستار)/i.test(x));
        if(!titleCell) continue;
        const cellDate=(v,kind)=>parseDateValue(v||"")||(kind==="published"?findPublished(v||""):findDeadline(v||""));
        const published=postedIndex>=0?cellDate(cells[postedIndex],"published"):null;
        const deadline=(deadlineIndex>=0?cellDate(cells[deadlineIndex],"deadline"):null)||findDeadline(rowText);
        const link=rowHtml.match(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/i);
        let target=url.href; if(link){try{target=new URL(link[1],url).href;}catch{}}
        if(!sameOfficialHost(target,org.website||url.origin,org.careers_url)) continue;
        const key=target+"#"+titleCell.toLowerCase().replace(/[^a-z0-9]+/g,"-");
        add({title:titleCell,url:url.href.split("#")[0],detailUrl:target,description:rowText,sectionHtml:rowHtml,deadline,published,apply:target!==url.href?target:null,structured:false,rowOnly:true,inline:true,vacancyCode:key});
      }
    }
    let found=0,expired=0,added=0,updated=0,reviewed=0;
    const seenCandidates=new Set();
    const candidateList=[...candidates.values()].filter(item=>{
      // Deduplicate representations of the same official vacancy, not different
      // vacancies that happen to share a title or dates.
      const identity=(item.detailUrl||item.url||"").split("#")[0];
      const key=identity+"|"+cleanHtml(item.title).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      if(seenCandidates.has(key))return false;
      seenCandidates.add(key);return true;
    }).slice(0,10);
    for(let offset=0;offset<candidateList.length;offset+=4){
      await Promise.all(candidateList.slice(offset,offset+4).map(async item => {
      // UNHCR's linked Workday portal is global; only accept job-detail paths
      // explicitly located in Afghanistan, never unrelated country vacancies.
      if (/UNHCR/i.test(org.name)) {
        let jobPath = ""; try { jobPath = new URL(item.url).pathname; } catch {}
        if (!/Afghanistan/i.test(jobPath)) return;
      }
      let detailHtml=item.rowOnly ? (item.sectionHtml || html) : html;
      let detailUrl=item.rowOnly ? (item.detailUrl || (item.url !== url.href ? item.url : url.href)).split("#")[0] : item.url;
      const listingUrl=url.href.split("#")[0];
      // Table rows and vacancy cards often contain only a title and deadline.
      // Fetch their employer-hosted detail page to recover publication date,
      // full requirements and the real application instructions.
      const needsDetailFetch=item.rowOnly
        ? detailUrl!==listingUrl
        : (!item.inline && (!item.structured || item.url!==url.href));
      if (needsDetailFetch) {
        try {
          const du=new URL(detailUrl);
          if (!(await robotsAllows(du.origin,du.pathname))) { reviewed++; return; }
          const dr=await fetch(du,{headers:{"user-agent":"AIJobFinderAF/1.0"},signal:AbortSignal.timeout(6000)});
          if (!dr.ok) { reviewed++; return; }
          detailHtml=(await dr.text()).slice(0,1000000);
        } catch { reviewed++; return; }
      }
      // Only clip a listing-page teaser. Never truncate a fetched vacancy detail page.
      if (item.rowOnly && !needsDetailFetch) {
        const activeHtmlEnd = detailHtml.search(/open\s+for\s+applications\b/i);
        if (activeHtmlEnd >= 0) detailHtml = detailHtml.slice(0, activeHtmlEnd + "Open for Applications".length);
      }
      const body=cleanHtml(detailHtml), h1=detailHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i), titleTag=detailHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
      const title=cleanHtml(item.rowOnly ? item.title : item.structured?(h1?.[1]||titleTag?.[1]||item.title):(h1?.[1]||titleTag?.[1]||item.title)).slice(0,240);
      const hasSeparateDetail= item.rowOnly && detailUrl!==listingUrl;
      // Reject a listing card linked to a different vacancy detail page.
      if (item.rowOnly && hasSeparateDetail) {
        const detailHeading=cleanHtml(h1?.[1]||titleTag?.[1]||"").toLowerCase();
        const tokens=s=>s.replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).filter(t=>t.length>2&&!["the","and","for","with","from","career","careers","job","jobs","vacancy","vacancies","opportunity","opportunities","afghanistan","ghazanfar","bank"].includes(t));
        const expected=tokens(title), actual=tokens(detailHeading);
        if(expected.length>=2&&actual.length>=2){
          const overlap=expected.filter(t=>actual.includes(t)).length;
          if(overlap/Math.min(expected.length,actual.length)<0.5)return;
        }
      }
      let scopedDescription = hasSeparateDetail
        ? [item.description || "", body].filter(Boolean).join(" ")
        : (item.description || body);
      // Keep listing cards/rows scoped to their own vacancy; fetched detail pages
      // are already dedicated to one vacancy and must remain intact.
      if (item.rowOnly && !hasSeparateDetail) {
        const activeEnd = scopedDescription.search(/open\s+for\s+applications\b/i);
        if (activeEnd >= 0) scopedDescription = scopedDescription.slice(0, activeEnd + "Open for Applications".length);
        const nextRef = scopedDescription.search(/\bVA-[A-Z0-9-]+\b/i);
        if (nextRef >= 0) scopedDescription = scopedDescription.slice(0, nextRef).trim();
      }
      const description = scopedDescription.slice(0,4000);
      const scopedText = (item.inline || item.rowOnly) ? scopedDescription : body;
      const dateSource = hasSeparateDetail ? detailHtml : (item.rowOnly ? scopedDescription : detailHtml);
      let deadline=item.deadline||findDeadline(scopedDescription)||findDeadline(scopedText)||extractHtmlDate(dateSource,"deadline")||null;
      const normTitle = title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      const normOrg = cleanHtml(org.name).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      if (normTitle === normOrg || /(careers?\s*(and|&)\s*(job\s*)?announcements|careers?\s*(and|&)\s*vacancies|job\s*announcements|available jobs|vacancies?\s*page)/i.test(title)) return;
      const canonicalDetailUrl=detailUrl.toLowerCase().replace(/^https:\/\/www\./,"https://").replace(/\/+$/,"");
      const fp=String(org.id)+"|"+title+"|"+canonicalDetailUrl;
      const isExpired = !!(deadline && deadline < today());
      if (isExpired) expired++;
      const facts=extractJobFacts(description);
      const applicationEmail=findApplyEmail(description)||findApplyEmail(detailHtml)||findApplyEmail(body);
      const emailApplication=/\b(email|send)\b.{0,100}\b(cv|résumé|resume|application)\b|\b(cv|résumé|resume|application)\b.{0,100}\b(email|send)\b/i.test(scopedDescription+" "+description+" "+body);
      if(emailApplication && applicationEmail){
        facts.apply_email=applicationEmail;
        facts.apply_instructions=facts.apply_instructions || ("Email your CV or application to "+applicationEmail+". Follow the official vacancy notice for the subject line and required documents.");
      }
      // When the employer explicitly instructs applicants to email a CV, never
      // route the primary Apply action to a generic account/payment portal.
      // A generic contact email (for example info@...) must not override an
      // explicit Apply button. Use email only when the notice explicitly tells
      // applicants to email a CV/application.
      let apply=emailApplication && applicationEmail ? "mailto:"+applicationEmail : null;
      if (!apply) {
        for (const a of detailHtml.matchAll(/<a\b([^>]*?)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi)) {
          const anchorText=cleanHtml(a[0]).toLowerCase();
          if (!/(apply|application|submit|online form)/i.test(anchorText)) continue;
          try {
            const candidate=new URL(a[2],detailUrl).href;
            if (/^mailto:/i.test(candidate)) {
              if (!/^mailto:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(candidate)) continue;
            } else {
              if (!sameOfficialHost(candidate,org.website||url.origin,org.careers_url)) continue;
            }
            apply=candidate; break;
          } catch {}
        }
      }
      if (!apply) apply=emailApplication ? (applicationEmail ? "mailto:"+applicationEmail : detailUrl) : (item.apply||detailUrl||null);
      // Many employers publish the announcement date and closing date only on the
      // vacancy detail page linked by their Apply button, not on the careers listing.
      let applyBody="";
      if (apply && /^https:\/\//i.test(apply) && sameOfficialHost(apply,org.website||url.origin,org.careers_url)) {
        try {
          const au=new URL(apply), du=new URL(detailUrl);
          if (au.href.split("#")[0]!==du.href.split("#")[0] && await robotsAllows(au.origin,au.pathname)) {
            const ar=await fetch(au,{headers:{"user-agent":"AIJobFinderAF/1.0"},signal:AbortSignal.timeout(6000)});
            if(ar.ok) applyBody=cleanHtml((await ar.text()).slice(0,1000000));
          }
        } catch {}
      }
      if (!deadline) deadline=findDeadline(applyBody)||extractHtmlDate(applyBody,"deadline")||null;
      const published=item.published||findPublished(scopedDescription)||findPublished(scopedText)||extractHtmlDate(dateSource,"published")||findPublished(applyBody)||extractHtmlDate(applyBody,"published")||null;
      // If an official notice gives both a labeled closing date and a separate application-period range, do not guess which end date controls.
      if (deadline && /(?:له.{0,100}څخه.{0,140}تر.{0,60}نېټې|از.{0,100}تا.{0,140}تاریخ)/i.test(scopedDescription) &&
          /(?:غوښتنلیک|درخواست|اسناد|تطبیق)/i.test(scopedDescription)) deadline = null;
      const status=isExpired ? "expired" : (item.structured&&deadline&&org.verification_status==="verified"?"open":"under_verification");
      const ex=await env.DB.prepare("SELECT id FROM jobs WHERE fingerprint=? OR (org_id=? AND lower(title)=lower(?) AND rtrim(lower(replace(source_url,'https://www.','https://')),'/')=rtrim(lower(replace(?,'https://www.','https://')),'/')) ORDER BY id LIMIT 1")
        .bind(fp,org.id,title,detailUrl).first();
      ex?updated++:added++;
      if (ex) {
        await env.DB.prepare("UPDATE jobs SET title=?,category=COALESCE(?,category),province=COALESCE(?,province),employment_type=COALESCE(?,employment_type),education=COALESCE(?,education),experience=COALESCE(?,experience),languages=COALESCE(?,languages),skills=COALESCE(?,skills),salary=COALESCE(?,salary),location_details=COALESCE(?,location_details),location_type=COALESCE(?,location_type),openings=COALESCE(?,openings),work_hours=COALESCE(?,work_hours),contract_duration=COALESCE(?,contract_duration),salary_currency=COALESCE(?,salary_currency),salary_period=COALESCE(?,salary_period),benefits=COALESCE(?,benefits),responsibilities=COALESCE(?,responsibilities),qualifications=COALESCE(?,qualifications),apply_instructions=COALESCE(?,apply_instructions),apply_email=COALESCE(?,apply_email),published_at=COALESCE(?,published_at),deadline=?,description=?,apply_url=?,source_url=?,status=?,last_verified_at=?,fingerprint=? WHERE id=?")
          .bind(title,facts.category,facts.province,facts.employment_type,facts.education,facts.experience,facts.languages,facts.skills,facts.salary,facts.location_details,facts.location_type,facts.openings,facts.work_hours,facts.contract_duration,facts.salary_currency,facts.salary_period,facts.benefits,facts.responsibilities,facts.qualifications,facts.apply_instructions,facts.apply_email,published,deadline,description,apply,detailUrl,status,started,fp,ex.id).run();
      } else {
        await env.DB.prepare(`INSERT INTO jobs (org_id,title,category,province,employment_type,education,experience,languages,skills,salary,location_details,location_type,openings,work_hours,contract_duration,salary_currency,salary_period,benefits,responsibilities,qualifications,apply_instructions,apply_email,published_at,deadline,description,apply_url,source_url,status,last_verified_at,is_demo,fingerprint)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)
          ON CONFLICT(fingerprint) DO UPDATE SET deadline=excluded.deadline,status=excluded.status,
          description=excluded.description,published_at=COALESCE(excluded.published_at,jobs.published_at),apply_url=COALESCE(excluded.apply_url,jobs.apply_url),
          education=COALESCE(excluded.education,jobs.education),experience=COALESCE(excluded.experience,jobs.experience),skills=COALESCE(excluded.skills,jobs.skills),
          responsibilities=COALESCE(excluded.responsibilities,jobs.responsibilities),qualifications=COALESCE(excluded.qualifications,jobs.qualifications),
          apply_instructions=COALESCE(excluded.apply_instructions,jobs.apply_instructions),apply_email=COALESCE(excluded.apply_email,jobs.apply_email),
          last_verified_at=excluded.last_verified_at`)
          .bind(org.id,title,facts.category,facts.province,facts.employment_type,facts.education,facts.experience,facts.languages,facts.skills,facts.salary,facts.location_details,facts.location_type,facts.openings,facts.work_hours,facts.contract_duration,facts.salary_currency,facts.salary_period,facts.benefits,facts.responsibilities,facts.qualifications,facts.apply_instructions,facts.apply_email,published,deadline,description,apply,detailUrl,status,started,fp).run();
      }
      if(status==="pending_review") reviewed++;
      found++;
      }));
    }
    await env.DB.prepare("UPDATE jobs SET status='rejected' WHERE org_id=? AND lower(title) LIKE '%job vacancies%'").bind(org.id).run();
    await env.DB.prepare("UPDATE jobs SET status='rejected' WHERE org_id=? AND (lower(trim(title)) IN ('vacancy','vacancies','job','jobs','vacancy | afgov') OR lower(trim(title)) LIKE 'vacancy |%' OR lower(title) LIKE '%exam%result%' OR lower(title) LIKE '%test result%' OR lower(title) LIKE '%shortlisted candidate%' OR lower(title) LIKE '%interview schedule%' OR lower(title) LIKE '%resident coordinator%office%' OR title LIKE '%ازموینې%' OR title LIKE '%ازموینو%' OR title LIKE '%امتحان%' OR title LIKE '%نتایج%')").bind(org.id).run();
    // Retire stale records where the employer name itself was indexed as a vacancy.
    await env.DB.prepare("UPDATE jobs SET status='rejected' WHERE org_id=? AND source='scan' AND lower(trim(title))=lower(trim(replace(?, ?, ?)))")
      .bind(org.id,org.name," of Afghanistan","").run();
    // Canonicalize duplicate vacancy detail URLs across www/non-www host variants.
    await env.DB.prepare("DELETE FROM jobs WHERE org_id=? AND source='scan' AND source_url IS NOT NULL AND EXISTS (SELECT 1 FROM jobs d WHERE d.org_id=jobs.org_id AND d.source='scan' AND d.id<jobs.id AND lower(trim(d.title))=lower(trim(jobs.title)) AND rtrim(lower(replace(d.source_url,'https://www.','https://')),'/')=rtrim(lower(replace(jobs.source_url,'https://www.','https://')),'/'))").bind(org.id).run();
    // Prefer a specific employer vacancy detail URL over a duplicate indexed from the generic careers landing page.
    await env.DB.prepare("DELETE FROM jobs WHERE org_id=? AND source='scan' AND source_url=? AND EXISTS (SELECT 1 FROM jobs d WHERE d.org_id=jobs.org_id AND d.id<>jobs.id AND d.source='scan' AND lower(trim(d.title))=lower(trim(jobs.title)) AND COALESCE(d.published_at,'')=COALESCE(jobs.published_at,'') AND COALESCE(d.deadline,'')=COALESCE(jobs.deadline,'') AND length(COALESCE(d.source_url,''))>length(COALESCE(jobs.source_url,'')))")
      .bind(org.id,org.careers_url).run();
    await env.DB.prepare(`DELETE FROM jobs WHERE id IN (
       SELECT id FROM (
         SELECT id, ROW_NUMBER() OVER (
           PARTITION BY org_id, lower(trim(title)), COALESCE(published_at,''), COALESCE(deadline,''), COALESCE(province,'')
           ORDER BY CASE WHEN source='employer' THEN 0 ELSE 1 END,
             CASE WHEN source_url IS NULL OR lower(source_url) LIKE '%/jobs%' OR lower(source_url) LIKE '%/careers%' THEN 1 ELSE 0 END,
             id
         ) AS duplicate_rank
         FROM jobs WHERE org_id=? AND is_demo=0
       ) WHERE duplicate_rank>1
     )`).bind(org.id).run();
    // Remove scan records whose specific detail URL clearly belongs to a different vacancy title.
    const detailRecords=(await env.DB.prepare("SELECT id,title,source_url FROM jobs WHERE org_id=? AND source='scan' AND source_url IS NOT NULL").bind(org.id).all()).results;
    for(const record of detailRecords){
      try{
        const pathParts=new URL(record.source_url).pathname.split("/").filter(Boolean);
        const slug=pathParts[pathParts.length-1]||"";
        if(!slug || slug==="careers" || slug==="vacancies" || slug==="jobs") continue;
        const slugTokens=slug.toLowerCase().split(/[^a-z0-9]+/).filter(t=>t.length>2);
        const titleTokens=normalizeVacancyTokens(record.title).filter(t=>t.length>2);
        if(slugTokens.length>=2 && !slugTokens.some(t=>titleTokens.includes(t))){
          await env.DB.prepare("DELETE FROM jobs WHERE id=? AND source='scan'").bind(record.id).run();
        }
      }catch{}
    }
    await env.DB.prepare("UPDATE organizations SET last_scan_at=? WHERE id=?").bind(started,org.id).run();
    await log("success",found,`${found} official vacancy pages checked; ${reviewed} awaiting review; ${expired} expired`,added,updated,expired);
  } catch(e) {
    await env.DB.prepare("UPDATE organizations SET last_scan_at=? WHERE id=?").bind(started,org.id).run().catch(()=>{});
    await log("failed",0,String(e).slice(0,200));
  }
}
async function runScan(env, limit = 2) {
  // Keep each Worker invocation below the platform's outbound-request budget.
  // The hourly cron rotates through the full official-source registry.
  const safeLimit = Math.max(1, Math.min(2, Number(limit) || 2));
  const { results } = await env.DB.prepare(`SELECT * FROM organizations WHERE verification_status IN ('verified','unverified') AND careers_url IS NOT NULL AND is_demo=0
    ORDER BY CASE WHEN EXISTS (SELECT 1 FROM scan_logs s WHERE s.org_id=organizations.id AND s.result IN ('success','failed','skipped')) THEN 1 ELSE 0 END, COALESCE((SELECT MAX(s.started_at) FROM scan_logs s WHERE s.org_id=organizations.id AND s.result IN ('success','failed','skipped')),'') ASC LIMIT ?`).bind(safeLimit).all();
  for (const org of results) await scanOrg(env, org);
  return results.length;
}

async function runLogos(env, limit = 10) {
  const { results } = await env.DB.prepare("SELECT * FROM organizations WHERE is_demo=0 AND website IS NOT NULL AND logo_status IN ('placeholder','needs_verification','favicon') ORDER BY CASE logo_status WHEN 'placeholder' THEN 0 WHEN 'needs_verification' THEN 1 ELSE 2 END, id LIMIT ?").bind(limit).all();
  const outcomes = await Promise.all(results.map(async o => {
    const r = await discoverLogo(o.website);
    if (r.url) {
      await env.DB.prepare("UPDATE organizations SET logo_url=?, logo_status=? WHERE id=?").bind(r.url, r.status, o.id).run();
      return { found: 1, fallback: r.status === "favicon" ? 1 : 0, missing: 0 };
    }
    await env.DB.prepare("UPDATE organizations SET logo_status=CASE WHEN logo_url IS NOT NULL THEN 'favicon' ELSE 'placeholder' END WHERE id=?").bind(o.id).run();
    return { found: 0, fallback: 0, missing: 1 };
  }));
  return { checked: results.length, found: outcomes.reduce((n, x) => n + x.found, 0), fallback: outcomes.reduce((n, x) => n + x.fallback, 0), missing: outcomes.reduce((n, x) => n + x.missing, 0) };
}
const nextCron = () => { const d = new Date(); d.setUTCSeconds(0, 0); d.setUTCMinutes(Math.floor(d.getUTCMinutes() / 10) * 10 + 10); return d.toISOString(); };
const cap = (o, n = 500) => typeof o === "string" ? o.slice(0, n) : o;

function cleanProfileData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "invalid_profile" };
  const out = {};
  const str = (v, max) => {
    if (v == null) return "";
    if (typeof v !== "string" && typeof v !== "number") return null;
    return String(v).trim().slice(0, max);
  };
  for (const [key, max] of [["first_name",80],["last_name",80],["father_name",80],["original_province",80],["current_province",80],["address",300],["phone",40],["interests",1000]]) {
    const v = str(input[key], max);
    if (v === null) return { error: "invalid_" + key };
    if (v) out[key] = v;
  }
  const specs = {
    education: [["degree",80],["school",160],["field",120],["year",12]],
    languages: [["name",60],["level",20]],
    experience: [["org",160],["title",120],["start",7],["end",7],["desc",1200]]
  };
  for (const [key, fields] of Object.entries(specs)) {
    if (input[key] == null) { out[key] = []; continue; }
    if (!Array.isArray(input[key]) || input[key].length > 30) return { error: "invalid_" + key };
    out[key] = [];
    for (const item of input[key]) {
      if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "invalid_" + key };
      const row = {};
      for (const [field, max] of fields) {
        const v = str(item[field], max);
        if (v === null) return { error: "invalid_" + key };
        if (v) row[field] = v;
      }
      if (key === "languages" && row.level && !["Basic","Good","Fluent","Native"].includes(row.level)) return { error: "invalid_languages" };
      if (key === "experience") {
        row.current = item.current === true;
        for (const field of ["start","end"]) if (row[field] && !/^\d{4}-(0[1-9]|1[0-2])$/.test(row[field])) return { error: "invalid_experience_dates" };
      }
      out[key].push(row);
    }
  }
  const skills = input.skills == null ? {} : input.skills;
  if (!skills || typeof skills !== "object" || Array.isArray(skills)) return { error: "invalid_skills" };
  out.skills = {};
  for (const key of ["computer","technical","professional","ai"]) {
    const v = str(skills[key], 1000);
    if (v === null) return { error: "invalid_skills" };
    if (v) out.skills[key] = v;
  }
  return { data: out };
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.searchParams, path = u.pathname;
    try {
      if (path === "/api/jobs") {
        // Kick off the first source scan automatically after a fresh deployment/database seed.
        // A guarded timestamp prevents every visitor from starting a duplicate scan.
        if (ctx?.waitUntil) {
          const releaseKey = "scanner-release:2026-12-10-detail-fetch-dates-v22";
          const release = await env.DB.prepare("SELECT id FROM scan_logs WHERE message=? LIMIT 1").bind(releaseKey).first();
          if (!release) {
            const queuedAt = "queued:" + new Date().toISOString();
            await env.DB.prepare("UPDATE organizations SET last_scan_at=? WHERE careers_url IS NOT NULL AND is_demo=0 AND verification_status IN ('verified','unverified')").bind(queuedAt).run();
            await env.DB.prepare("INSERT INTO scan_logs (org_id,started_at,result,found,message) VALUES (0,?,'release',0,?)").bind(new Date().toISOString(),releaseKey).run();
            ctx.waitUntil(Promise.all([runScan(env, 2), runLogos(env, 5)]));
          } else {
            const queuedAt = new Date().toISOString();
            const queued = await env.DB.prepare("UPDATE organizations SET last_scan_at=? WHERE last_scan_at IS NULL AND careers_url IS NOT NULL AND is_demo=0").bind("queued:" + queuedAt).run();
            if ((queued.meta?.changes || 0) > 0) ctx.waitUntil(runScan(env, 25));
          }
        }
        return json(await listJobs(env, p));
      }
      let m;
      if ((m = path.match(/^\/api\/jobs\/(\d+)$/))) {
        const j = await env.DB.prepare("SELECT j.*, o.name AS org_name, o.logo_url, o.logo_status, o.website FROM jobs j JOIN organizations o ON o.id=j.org_id WHERE j.id=? AND j.is_demo=0 AND o.is_demo=0").bind(m[1]).first();
        return j && j.status !== "rejected" ? json({ ...j, published_at: j.published_at || findPublished(j.description || "") || null, deadline: j.deadline || findDeadline(j.description || "") || null, status: computeStatus(j) }) : json({ error: "Not found" }, 404);
      }
      if (path === "/api/organizations") {
        const { results } = await env.DB.prepare(`SELECT o.*, (SELECT COUNT(*) FROM jobs WHERE org_id=o.id AND is_demo=0) AS total_jobs,
          (SELECT COUNT(*) FROM jobs WHERE org_id=o.id AND is_demo=0 AND deadline IS NOT NULL AND deadline>=? AND status NOT IN ('expired','filled','rejected','source_unavailable')) AS open_jobs FROM organizations o WHERE o.is_demo=0 ORDER BY name`).bind(today()).all();
        return json(results);
      }
      if ((m = path.match(/^\/api\/organizations\/(\d+)$/))) {
        const o = await env.DB.prepare("SELECT * FROM organizations WHERE id=? AND is_demo=0").bind(m[1]).first();
        return o ? json(o) : json({ error: "Not found" }, 404);
      }
      if (path === "/api/stats") {
        const s = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM organizations WHERE is_demo=0) orgs, (SELECT COUNT(*) FROM jobs WHERE is_demo=0) jobs, (SELECT MAX(started_at) FROM scan_logs) last_scan,(SELECT COUNT(*) FROM scan_logs WHERE result='success') ok,(SELECT COUNT(*) FROM scan_logs WHERE result='failed') failed,(SELECT COUNT(*) FROM scan_logs WHERE result='skipped') skipped").first();
        const recent_scans = (await env.DB.prepare("SELECT l.started_at,l.result,l.found,l.message,o.name org_name FROM scan_logs l LEFT JOIN organizations o ON o.id=l.org_id ORDER BY l.id DESC LIMIT 12").all()).results;
        return json({ ...s, recent_scans });
      }
      if (path === "/api/auth/signup" && req.method === "POST") return signup(env, await req.json().catch(() => ({})));
      if (path === "/api/auth/login" && req.method === "POST") return login(env, await req.json().catch(() => ({})));
      if (path === "/api/auth/logout" && req.method === "POST") return logout(env, req);
      if (/^\/api\/(profile|saved|recommendations|applications)$/.test(path) || /^\/api\/jobs\/\d+\/save$/.test(path)) {
        const me = await authUser(env, req);
        if (!me) return json({ error: "Unauthorized" }, 401);
        if (path === "/api/profile") {
          if (!["GET", "PUT"].includes(req.method)) return json({ error: "Method not allowed" }, 405);
          if (req.method === "PUT") {
            const raw = await req.text();
            if (raw.length > 60000) return json({ error: "too_large" }, 413);
            let d; try { d = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400); }
            const cleaned = cleanProfileData(d);
            if (cleaned.error) return json({ error: cleaned.error }, 400);
            await env.DB.prepare("INSERT INTO profiles (user_id,data,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at").bind(me.id, JSON.stringify(cleaned.data), new Date().toISOString()).run();
          }
          const row = await env.DB.prepare("SELECT data FROM profiles WHERE user_id=?").bind(me.id).first();
          let prof = {};
          if (row) {
            try { const cleaned = cleanProfileData(JSON.parse(row.data)); prof = cleaned.data || {}; } catch {}
          }
          return json({ profile: prof, email: me.email, role: me.role, ...completeness(prof) });
        }
        if (path === "/api/recommendations") {
          if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
          const row = await env.DB.prepare("SELECT data FROM profiles WHERE user_id=?").bind(me.id).first();
          let prof = {};
          if (row) { try { const cleaned = cleanProfileData(JSON.parse(row.data)); prof = cleaned.data || {}; } catch {} }
          const { results } = await env.DB.prepare(`SELECT j.*, o.name AS org_name, o.logo_url, o.logo_status, o.website FROM jobs j JOIN organizations o ON o.id=j.org_id
            WHERE j.is_demo=0 AND o.is_demo=0 AND j.status NOT IN ('expired','filled','rejected','source_unavailable','pending_review') ORDER BY j.published_at DESC LIMIT 500`).all();
          const out = results.map(j => {
            const enriched = { ...j, deadline: j.deadline || findDeadline(j.description || "") || null };
            return { ...enriched, status: computeStatus(enriched), match: matchJob(prof, enriched) };
          }).filter(j => j.deadline && j.deadline >= today() && j.match.score !== null)
            .sort((a, b) => b.match.score - a.match.score).slice(0, 20);
          return json(out);
        }
        if (path === "/api/saved") {
          if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
          const { results } = await env.DB.prepare("SELECT j.*, o.name AS org_name, o.logo_url, o.website FROM saved_jobs s JOIN jobs j ON j.id=s.job_id JOIN organizations o ON o.id=j.org_id WHERE s.user_id=? AND j.is_demo=0 ORDER BY s.saved_at DESC").bind(me.id).all();
          return json(results.map(j => ({ ...j, status: computeStatus(j) })));
        }
        if (path === "/api/applications") {
          if (!["GET", "POST"].includes(req.method)) return json({ error: "Method not allowed" }, 405);
          if (req.method === "POST") {
            const b = await req.json().catch(() => ({}));
            const ST = ["applied", "interview", "offer", "rejected", "withdrawn"];
            if (!(+b.job_id > 0) || !ST.includes(b.status || "applied")) return json({ error: "invalid" }, 400);
            if (!(await env.DB.prepare("SELECT id FROM jobs WHERE id=?").bind(+b.job_id).first())) return json({ error: "Not found" }, 404);
            const now = new Date().toISOString();
            await env.DB.prepare("INSERT INTO applications (user_id,job_id,status,notes,created_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id,job_id) DO UPDATE SET status=excluded.status, notes=excluded.notes, updated_at=excluded.updated_at")
              .bind(me.id, +b.job_id, b.status || "applied", cap(b.notes, 1000) || null, now, now).run();
          }
          const { results } = await env.DB.prepare("SELECT a.*, j.title, o.name AS org_name FROM applications a JOIN jobs j ON j.id=a.job_id JOIN organizations o ON o.id=j.org_id WHERE a.user_id=? ORDER BY a.updated_at DESC").bind(me.id).all();
          return json(results);
        }
        const sm = path.match(/^\/api\/jobs\/(\d+)\/save$/);
        if (!sm || !["POST", "DELETE"].includes(req.method)) return json({ error: "Method not allowed" }, 405);
        if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM saved_jobs WHERE user_id=? AND job_id=?").bind(me.id, +sm[1]).run(); }
        else {
          if (!(await env.DB.prepare("SELECT id FROM jobs WHERE id=? AND is_demo=0").bind(+sm[1]).first())) return json({ error: "Not found" }, 404);
          await env.DB.prepare("INSERT OR IGNORE INTO saved_jobs (user_id,job_id,saved_at) VALUES (?,?,?)").bind(me.id, +sm[1], new Date().toISOString()).run();
        }
        return json({ ok: true });
      }
      if (path.startsWith("/api/employer/")) {
        const me = await authUser(env, req);
        if (!me) return json({ error: "Unauthorized" }, 401);
        if (me.role !== "employer") return json({ error: "Forbidden: employer account required" }, 403);
        return employer(env, req, path, me);
      }
      if (path.startsWith("/api/admin/")) {
        if (!env.ADMIN_TOKEN || req.headers.get("authorization") !== `Bearer ${env.ADMIN_TOKEN}`) return json({ error: "Unauthorized" }, 401);
        { const r = await adminClaims(env, req, path); if (r) return r; }
        if (path === "/api/admin/dashboard") {
          const d = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM organizations WHERE is_demo=0) orgs, (SELECT COUNT(*) FROM organizations WHERE verification_status='verified' AND is_demo=0) verified_orgs,
            (SELECT COUNT(*) FROM jobs WHERE is_demo=0) real_jobs, (SELECT COUNT(*) FROM scan_logs) scans, (SELECT COUNT(*) FROM scan_logs WHERE result='success') ok, (SELECT COUNT(*) FROM scan_logs WHERE result='failed') failed,
            (SELECT COALESCE(SUM(new_count),0) FROM scan_logs) new_jobs, (SELECT COALESCE(SUM(updated_count),0) FROM scan_logs) updated_jobs, (SELECT COALESCE(SUM(expired_count),0) FROM scan_logs) expired_jobs,
            (SELECT MAX(started_at) FROM scan_logs) last_scan`).first();
          return json({ ...d, next_scheduled_scan: nextCron() });
        }
        if (path === "/api/admin/jobs" && req.method === "GET") {
          const status = p.get("status");
          const allowed = ["open","under_verification","pending_review","expired","filled","source_unavailable","rejected"];
          const where = status && allowed.includes(status) ? "WHERE j.status=?" : "";
          const query = `SELECT j.*, o.name AS org_name, o.website AS org_website, o.careers_url AS org_careers_url, o.logo_url, o.verification_status AS org_verification_status
            FROM jobs j JOIN organizations o ON o.id=j.org_id ${where}
            ORDER BY CASE WHEN j.deadline IS NULL THEN 1 ELSE 0 END, j.deadline ASC, j.published_at DESC LIMIT 500`;
          const result = status && allowed.includes(status)
            ? await env.DB.prepare(query).bind(status).all()
            : await env.DB.prepare(query).all();
          return json(result.results.map(j => ({ ...j, status: computeStatus(j) })));
        }
        if (path === "/api/admin/logos/scan" && req.method === "POST") return json(await runLogos(env, 25));
        let am;
        if ((am = path.match(/^\/api\/admin\/organizations\/(\d+)$/)) && req.method === "POST") {
          const b = await req.json().catch(() => ({}));
          const OK = { name: 1, category: 1, website: 1, careers_url: 1, description: 1, hq: 1, verification_status: ["unverified", "verified", "inaccessible", "inactive"], logo_status: ["verified", "favicon", "placeholder", "needs_verification"], logo_url: 1 };
          const sets = [], vals = [];
          for (const k of Object.keys(OK)) if (k in b) {
            if (Array.isArray(OK[k]) && !OK[k].includes(b[k])) return json({ error: "invalid " + k }, 400);
            if (/website|careers_url|logo_url/.test(k) && b[k] && !/^https?:\/\//.test(b[k])) return json({ error: "invalid " + k }, 400);
            sets.push(k + "=?"); vals.push(b[k] ?? null);
          }
          if (!sets.length) return json({ error: "nothing to update" }, 400);
          await env.DB.prepare(`UPDATE organizations SET ${sets.join(",")} WHERE id=?`).bind(...vals, +am[1]).run();
          return json({ ok: true });
        }
        if ((am = path.match(/^\/api\/admin\/jobs\/(\d+)$/)) && req.method === "POST") {
          const b = await req.json().catch(() => ({}));
          if (!["open", "under_verification", "expired", "filled", "source_unavailable", "rejected", "pending_review"].includes(b.status)) return json({ error: "invalid status" }, 400);
          await env.DB.prepare("UPDATE jobs SET status=?, last_verified_at=? WHERE id=?").bind(b.status, new Date().toISOString(), +am[1]).run();
          return json({ ok: true });
        }
        if (path === "/api/admin/scan" && req.method === "POST") return json({ scanned: await runScan(env) });
        if (path === "/api/admin/logs") return json((await env.DB.prepare("SELECT * FROM scan_logs ORDER BY id DESC LIMIT 100").all()).results);
        if (path === "/api/admin/organizations" && req.method === "POST") {
          const b = await req.json();
          if (!b.name) return json({ error: "name required" }, 400);
          await env.DB.prepare("INSERT INTO organizations (name,category,website,careers_url,description,hq) VALUES (?,?,?,?,?,?)")
            .bind(b.name, b.category || null, b.website || null, b.careers_url || null, b.description || null, b.hq || null).run();
          return json({ ok: true }, 201);
        }
      }
      return json({ error: "Not found" }, 404);
    } catch (e) { return json({ error: "Server error" }, 500); }
  },
  async scheduled(_e, env, ctx) {
    ctx.waitUntil((async () => {
      const now = new Date().toISOString();
      const authFailCutoff = new Date(Date.now() - 7 * 864e5).toISOString();
      await env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now).run();
      await env.DB.prepare("DELETE FROM auth_fail WHERE ts<?").bind(authFailCutoff).run();
      await runScan(env, 10);
      await runLogos(env, 5);
    })());
  },
};
