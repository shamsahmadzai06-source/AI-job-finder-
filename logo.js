const UA = { "user-agent": "AIJobFinderAF/1.0" };
const host = h => h.replace(/^www\./, "");
// Only images served from the organization's OWN website are accepted, never third-party images.
export async function discoverLogo(website) {
  let base; try { base = new URL(website); } catch { return { error: "invalid_url" }; }
  const same = u => { const a = host(u.hostname), b = host(base.hostname); return a === b || a.endsWith("." + b) || b.endsWith("." + a); };
  const isImg = async u => { try { const r = await fetch(u, { headers: UA }); return r.ok && /^image\//.test(r.headers.get("content-type") || ""); } catch { return false; } };
  let html;
  try { const r = await fetch(base, { headers: UA }); if (!r.ok) return { error: `HTTP ${r.status}` }; html = await r.text(); }
  catch (e) { return { error: "unreachable" }; }
  const logos = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]).filter(t => /logo/i.test(t)).map(t => (t.match(/\bsrc=["']([^"']+)["']/i) || [])[1]).filter(Boolean).slice(0, 4);
  for (const c of logos) {
    let u; try { u = new URL(c, base); } catch { continue; }
    if (!same(u) || !/\.(svg|png|webp)$/i.test(u.pathname)) continue;
    if (await isImg(u)) return { url: u.href, status: "needs_verification" };
  }
  const icons = [...html.matchAll(/<link\b[^>]*rel=["'][^"']*icon[^"']*["'][^>]*>/gi)].map(m => (m[0].match(/href=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  for (const c of [...icons, "/favicon.ico"]) {
    let u; try { u = new URL(c, base); } catch { continue; }
    if (same(u) && await isImg(u)) return { url: u.href, status: "favicon" };
  }
  return { url: null, status: "placeholder" };
}
