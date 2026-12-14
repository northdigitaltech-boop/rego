/**
 * Pure helpers for scripts/seo-sitemap-audit.mjs — no network, so they are
 * unit-tested (tests/seo-audit-lib.test.ts).
 */

const decode = (s) =>
  String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .trim();

/** <loc> URLs of a sitemap (page URLs only — <image:loc> is ignored). */
export function sitemapUrls(xml) {
  return [...String(xml).matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? decode(m[2] ?? m[3]) : null;
}

function metaContent(html, key, value) {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    if ((attr(m[0], key) ?? "").toLowerCase() === value) return attr(m[0], "content");
  }
  return null;
}

/** The SEO-relevant parts of a page's HTML. */
export function parsePage(html) {
  const h = String(html ?? "");
  const title = decode((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ?? "");
  let canonical = null;
  for (const m of h.matchAll(/<link\b[^>]*>/gi)) {
    if ((attr(m[0], "rel") ?? "").toLowerCase() === "canonical") canonical = attr(m[0], "href");
  }
  const h1s = [...h.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) =>
    decode(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " "))
  );
  const jsonLd = [];
  let jsonLdInvalid = 0;
  for (const m of h.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      for (const node of Array.isArray(data) ? data : [data]) {
        const types = node?.["@graph"] ? node["@graph"].map((g) => g?.["@type"]) : [node?.["@type"]];
        jsonLd.push(...types.flat().filter(Boolean));
      }
    } catch {
      jsonLdInvalid++;
    }
  }
  return {
    title,
    description: metaContent(h, "name", "description"),
    robots: metaContent(h, "name", "robots"),
    canonical,
    h1s,
    jsonLd,
    jsonLdInvalid,
    ogImage: metaContent(h, "property", "og:image"),
  };
}

const SOFT_404_TITLE = /\b(not found|page not found|404)\b/i;

/**
 * Problems with one sitemap URL. `expectIndexable` is false when auditing a
 * preview deployment, where every page is noindex on purpose.
 */
export function pageProblems({ url, status, location, xRobots, page }, { expectIndexable = true } = {}) {
  const out = [];
  if (status >= 300 && status < 400) {
    out.push({ level: "error", code: "redirect", msg: `redirects (${status}) to ${location ?? "?"} — a sitemap URL must answer 200` });
    return out;
  }
  if (status !== 200) {
    out.push({ level: "error", code: "status", msg: `HTTP ${status}` });
    return out;
  }
  if (!page.title) out.push({ level: "error", code: "title-missing", msg: "no <title>" });
  else if (SOFT_404_TITLE.test(page.title)) out.push({ level: "error", code: "soft-404", msg: `200 but the title says "${page.title}"` });
  if (/undefined|null|\[object /i.test(page.title)) out.push({ level: "error", code: "title-placeholder", msg: `title contains a placeholder: "${page.title}"` });
  if (page.title.length > 65) out.push({ level: "warn", code: "title-long", msg: `title is ${page.title.length} characters` });

  if (!page.description) out.push({ level: "warn", code: "description-missing", msg: "no meta description" });
  else if (page.description.length > 165) out.push({ level: "warn", code: "description-long", msg: `description is ${page.description.length} characters` });

  const robots = `${page.robots ?? ""},${xRobots ?? ""}`.toLowerCase();
  if (expectIndexable && robots.includes("noindex")) {
    out.push({ level: "error", code: "noindex", msg: "page says noindex but is in the sitemap" });
  }

  if (!page.canonical) out.push({ level: "error", code: "canonical-missing", msg: "no canonical" });
  else if (expectIndexable) {
    const norm = (u) => {
      try {
        const x = new URL(u);
        return `${x.protocol}//${x.hostname.replace(/^www\./, "")}${x.pathname.replace(/\/+$/, "")}`;
      } catch {
        return u;
      }
    };
    if (!/^https:\/\//.test(page.canonical)) out.push({ level: "error", code: "canonical-not-https", msg: `canonical is ${page.canonical}` });
    else if (norm(page.canonical) !== norm(url)) out.push({ level: "error", code: "canonical-elsewhere", msg: `canonical points at ${page.canonical}` });
  }

  if (page.h1s.length === 0) out.push({ level: "warn", code: "h1-missing", msg: "no <h1>" });
  else if (page.h1s.length > 1) out.push({ level: "warn", code: "h1-multiple", msg: `${page.h1s.length} <h1> elements` });

  if (page.jsonLdInvalid > 0) out.push({ level: "error", code: "jsonld-invalid", msg: `${page.jsonLdInvalid} JSON-LD block(s) do not parse` });
  if (!page.ogImage) out.push({ level: "warn", code: "og-image-missing", msg: "no og:image" });
  return out;
}

/** Titles / descriptions shared by more than one URL. */
export function duplicates(rows, field) {
  const by = new Map();
  for (const r of rows) {
    const v = r.page?.[field];
    if (!v) continue;
    by.set(v, [...(by.get(v) ?? []), r.url]);
  }
  return [...by.entries()].filter(([, urls]) => urls.length > 1).map(([value, urls]) => ({ value, urls }));
}
