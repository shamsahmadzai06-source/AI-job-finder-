const BASE = "https://www.acbar.org";
const UA = { "user-agent": "AIJobFinderAF/1.0 (+https://ai-job-finder-af.shamsahmadzai06.workers.dev)", "accept": "text/html,application/xhtml+xml" };
const PROVINCES = ["Badakhshan","Badghis","Baghlan","Balkh","Bamyan","Daykundi","Farah","Faryab","Ghazni","Ghor","Helmand","Herat","Jowzjan","Kabul","Kandahar","Kapisa","Khost","Kunar","Kunduz","Laghman","Logar","Nangarhar","Nimruz","Nuristan","Paktia","Paktika","Panjshir","Parwan","Samangan","Sar-e Pol","Takhar","Uruzgan","Wardak"];
const decode = s => String(s || "").replace(/&amp;/g,"&").replace(/&nbsp;/g," ").replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
const plain = s => decode(String(s || "").replace(/<script\b[\s\S]*?<\/script>/gi," ").replace(/<style\b[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim();
const today = () => new Date().toISOString().slice(0,10);
async function get(url) {
  const r = await fetch(url,{headers:UA,redirect:"follow",signal:AbortSignal.timeout(12000)});
  if (!r.ok) throw new Error("HTTP "+r.status+" for "+url);
  const html = await r.text();
  if (html.length > 5000000) throw new Error("page_too_large");
  return html;
}
function findCardMeta(html, start, end) {
  const from = Math.max(0,start-1400), context = html.slice(from,Math.min(html.length,end+1400));
  const text = plain(context), anchorPos = plain(context.slice(0,start-from)).length;
  const patterns = [...text.matchAll(/([^•|]{2,130}?)\s*[•|]\s*(Full[\s-]?Time|Part[\s-]?Time|Contract|Internship|Daily|Temporary)/gi)];
  const nearest = list => list.sort((a,b)=>Math.abs(a.index-anchorPos)-Math.abs(b.index-anchorPos))[0];
  const match = nearest(patterns);
  const provinceMatches = PROVINCES.map(p=>({p,index:text.toLowerCase().indexOf(p.toLowerCase())})).filter(x=>x.index>=0);
  const province = nearest(provinceMatches)?.p || null;
  const dates = [...text.matchAll(/\b20\d{2}-\d{2}-\d{2}\b/g)];
  const deadline = nearest(dates)?.[0] || null;
  return {org:match?.[1]?.trim()||null,province,deadline,type:match?.[2]?.replace(/[\s-]+/g,"-").toLowerCase()||null};
}
function parseDetail(html, fallbackTitle) {
  const title = plain((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||[])[1]) ||
    plain((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)||[])[1]).replace(/^ACBAR:\s*/i,"") || fallbackTitle;
  const main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)||[])[1] || html;
  const description = plain(main).slice(0,4000) || null;
  const urls = [...html.matchAll(/(?:href|content)=["'](https?:\/\/[^"']+)["']/gi)].map(m=>decode(m[1]));
  const rawUrls = [...plain(main).matchAll(/https?:\/\/[^\s<>"')]+/g)].map(m=>m[0].replace(/[.,;]+$/,""));
  const applyUrl = [...urls,...rawUrls].find(u=>/forms\.gle|\/apply\b|\/application\b|careers|jobs\.lever\.co|greenhouse\.io/i.test(u) && !/acbar\.org/i.test(u)) || null;
  const email = (plain(main).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)||[])[0] || null;
  return {title,description,applyUrl,email};
}
export async function scanAcbar(env) {
  const started = new Date().toISOString();
  let found = 0, added = 0, updated = 0, expired = 0, skipped = 0;
  try {
    const listingPages = [BASE+"/en/jobs",BASE+"/en/jobs?page=2"];
    const seen = new Map();
    for (const pageUrl of listingPages) {
      const html = await get(pageUrl);
      const re = /<a\b[^>]*href=["']([^"']*\/en\/jobs\/details\/(\d+)\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m=re.exec(html)) && seen.size<40) {
        const href = new URL(decode(m[1]),BASE);
        if (href.hostname !== "www.acbar.org" && href.hostname !== "acbar.org") continue;
        const id = m[2], title = plain(m[3]);
        if (!seen.has(id) && title) seen.set(id,{id,url:href.href,title,meta:findCardMeta(html,m.index,re.lastIndex)});
      }
    }
    for (const item of seen.values()) {
      try {
        const html = await get(item.url);
        const detail = parseDetail(html,item.title);
        const title = detail.title || item.title;
        const orgName = item.meta.org;
        if (!orgName || !title || title.length > 240) { skipped++; continue; }
        let org = await env.DB.prepare("SELECT id FROM organizations WHERE lower(name)=lower(?) AND is_demo=0 ORDER BY id LIMIT 1").bind(orgName).first();
        if (!org) {
          const ins = await env.DB.prepare("INSERT INTO organizations (name,category,verification_status,hq,is_demo) VALUES (?, 'Employer','unverified','Afghanistan',0)").bind(orgName).run();
          org = {id:ins.meta.last_row_id};
        }
        const deadline = item.meta.deadline && !isNaN(Date.parse(item.meta.deadline)) ? item.meta.deadline : null;
        if (deadline && deadline < today()) {
          await env.DB.prepare("UPDATE jobs SET deadline=?,status='expired',last_verified_at=? WHERE fingerprint=?").bind(deadline,started,"acbar-"+item.id).run();
          expired++; continue;
        }
        const status = deadline ? "open" : "under_verification";
        const old = await env.DB.prepare("SELECT id FROM jobs WHERE fingerprint=?").bind("acbar-"+item.id).first();
        const sql = "INSERT INTO jobs (org_id,title,province,employment_type,published_at,deadline,description,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,source) " +
          "VALUES (?,?,?,?,NULL,?,?,?,?,?,?,?,0,?,'acbar') " +
          "ON CONFLICT(fingerprint) DO UPDATE SET org_id=excluded.org_id,title=excluded.title," +
          "province=COALESCE(excluded.province,jobs.province),employment_type=COALESCE(excluded.employment_type,jobs.employment_type)," +
          "deadline=COALESCE(excluded.deadline,jobs.deadline),description=COALESCE(excluded.description,jobs.description)," +
          "apply_url=COALESCE(excluded.apply_url,jobs.apply_url),apply_email=COALESCE(excluded.apply_email,jobs.apply_email)," +
          "source_url=excluded.source_url,status=excluded.status,last_verified_at=excluded.last_verified_at";
        await env.DB.prepare(sql).bind(org.id,title,item.meta.province,item.meta.type,deadline,detail.description,detail.applyUrl,detail.email,item.url,status,started,"acbar-"+item.id).run();
        if (old) updated++; else added++;
        found++;
      } catch { skipped++; }
    }
    await env.DB.prepare("INSERT INTO scan_logs (org_id,started_at,result,found,message,new_count,updated_count,expired_count) VALUES (NULL,?,'success',?,?,?,?,?)")
      .bind(started,found,"ACBAR scanned "+seen.size+" listings; "+skipped+" skipped",added,updated,expired).run();
    return {source:"ACBAR",listings:seen.size,found,added,updated,expired,skipped};
  } catch (e) {
    await env.DB.prepare("INSERT INTO scan_logs (org_id,started_at,result,found,message,new_count,updated_count,expired_count) VALUES (NULL,?,'failed',0,?,0,0,0)")
      .bind(started,String(e).slice(0,200)).run();
    return {source:"ACBAR",error:String(e).slice(0,160),found,added,updated,expired,skipped};
  }
}
