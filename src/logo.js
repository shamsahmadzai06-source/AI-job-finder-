const UA = { "user-agent": "AIJobFinderAF/2.0", "accept": "text/html,image/avif,image/webp,image/apng,*/*" };
const cleanHost = h => String(h || "").toLowerCase().replace(/^www\./, "");
const IMAGE = /^image\/(?:png|jpeg|webp|gif|svg\+xml|x-icon|vnd\.microsoft\.icon)/i;
const MAX_BYTES = 5 * 1024 * 1024;

function addCandidate(list, raw, score, base) {
  if (!raw || /^(data:|blob:|javascript:)/i.test(raw)) return;
  try {
    const u = new URL(raw, base);
    if (!/^https?:$/.test(u.protocol)) return;
    list.push({ url: u.href, score });
  } catch {}
}
function parseSrcset(value, list, base, score) {
  if (!value) return;
  for (const part of value.split(",")) addCandidate(list, part.trim().split(/\s+/)[0], score, base);
}

// Discover only images published by the organization's own official website.
export async function discoverLogo(website) {
  let base;
  try { base = new URL(website); } catch { return { url: null, status: "placeholder", error: "invalid_url" }; }
  if (!/^https?:$/.test(base.protocol)) return { url: null, status: "placeholder", error: "invalid_protocol" };
  const rootHost = cleanHost(base.hostname);
  const sameHost = u => {
    const h = cleanHost(u.hostname);
    return h === rootHost || h.endsWith("." + rootHost) || rootHost.endsWith("." + h);
  };
  let html = "";
  try {
    const response = await fetch(base.href, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(9000) });
    if (!response.ok) return { url: null, status: "placeholder", error: "HTTP " + response.status };
    const finalUrl = new URL(response.url);
    if (!sameHost(finalUrl)) return { url: null, status: "placeholder", error: "cross_host_redirect" };
    html = (await response.text()).slice(0, 2_000_000);
    base = finalUrl;
  } catch (e) {
    return { url: null, status: "placeholder", error: "unreachable" };
  }

  const candidates = [];
  // Explicit logo/brand images in page markup, including lazy-loaded and responsive images.
  for (const match of html.matchAll(/<(?:img|source)\b[^>]*>/gi)) {
    const tag = match[0], isLogo = /logo|brand|site-header|header-logo/i.test(tag);
    const score = isLogo ? 100 : 15;
    for (const attr of ["src", "data-src", "data-lazy-src", "data-original"]) {
      const value = (tag.match(new RegExp("\\b" + attr + "=[\"']([^\"']+)", "i")) || [])[1];
      addCandidate(candidates, value, score, base);
    }
    const srcset = (tag.match(/\bsrcset=["']([^"']+)/i) || [])[1];
    parseSrcset(srcset, candidates, base, score + 5);
  }
  // Official structured brand assets and social preview images.
  for (const match of html.matchAll(/<meta\b[^>]*(?:property|name)=["'](?:og:image|twitter:image|twitter:image:src)["'][^>]*>/gi)) {
    addCandidate(candidates, (match[0].match(/content=["']([^"']+)/i) || [])[1], 35, base);
  }
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (/icon|apple-touch/i.test(tag)) addCandidate(candidates, (tag.match(/href=["']([^"']+)/i) || [])[1], 55, base);
  }
  // JSON-LD organization.logo can be either a URL or an ImageObject.
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = value => {
        if (!value || typeof value !== "object") return;
        if (value.logo) {
          const logo = value.logo;
          addCandidate(candidates, typeof logo === "string" ? logo : (logo.url || logo.contentUrl), 110, base);
        }
        if (Array.isArray(value)) value.forEach(walk);
        else Object.values(value).forEach(walk);
      };
      walk(JSON.parse(match[1]));
    } catch {}
  }

  const unique = [...new Map(candidates.filter(c => sameHost(new URL(c.url))).sort((a,b) => b.score-a.score).map(c => [c.url, c])).values()];
  for (const candidate of unique.slice(0, 18)) {
    try {
      const response = await fetch(candidate.url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(5000) });
      const type = response.headers.get("content-type") || "";
      const size = Number(response.headers.get("content-length") || 0);
      const finalUrl = new URL(response.url);
      if (response.ok && IMAGE.test(type) && (!size || size <= MAX_BYTES) && sameHost(finalUrl)) {
        return { url: finalUrl.href, status: candidate.score >= 100 ? "verified" : "favicon" };
      }
    } catch {}
  }

  // Last resort: request the official domain's favicon from Google's favicon cache.
  try {
    const fallback = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(rootHost) + "&sz=128";
    const response = await fetch(fallback, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(5000) });
    if (response.ok && IMAGE.test(response.headers.get("content-type") || "")) {
      return { url: fallback, status: "favicon" };
    }
  } catch {}
  return { url: null, status: "placeholder", error: "logo_not_found" };
}
