#!/usr/bin/env node
/**
 * Sitemap audit — fetches every URL in the sitemap and checks it.
 *
 *   npm run seo:audit                                  # https://rego.services
 *   node scripts/seo-sitemap-audit.mjs https://rego.services --limit 50
 *   node scripts/seo-sitemap-audit.mjs https://rego-git-seo-audit-dec-….vercel.app --preview
 *
 * For each URL: HTTP status, redirects, <title>, meta description, canonical,
 * robots (meta and X-Robots-Tag), <h1>, JSON-LD validity, soft-404 wording.
 * Across the set: duplicate titles and descriptions. Then it asks for a few
 * URLs that must NOT exist and checks they answer a real 404.
 *
 * --preview   Audit a preview deployment: the sitemap there lists production
 *             URLs, so they are fetched from the preview host instead, and
 *             "noindex" / canonical-host are not treated as errors (a preview
 *             is noindex on purpose).
 * --limit N   Check only the first N URLs.
 * --json F    Also write the full result to file F.
 *
 * Polite by design: 4 requests at a time with a short pause, so it never
 * loads the site more than a handful of visitors would. Exit code 1 when any
 * error-level problem is found, so it can gate a deploy.
 */
import fs from "node:fs";
import { duplicates, pageProblems, parsePage, sitemapUrls } from "./lib/seo-audit-lib.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

const BASE = (args.find((a) => /^https?:\/\//.test(a)) || "https://rego.services").replace(/\/$/, "");
const PREVIEW = flag("--preview");
const LIMIT = Number(opt("--limit")) || Infinity;
const JSON_OUT = opt("--json");
const CONCURRENCY = 4;
const PAUSE_MS = 150;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  try {
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "user-agent": "rego-seo-audit (+https://rego.services)" },
      signal: AbortSignal.timeout(25_000),
    });
    const body = res.status === 200 || res.status === 404 ? await res.text() : "";
    return { status: res.status, location: res.headers.get("location"), xRobots: res.headers.get("x-robots-tag"), body };
  } catch (e) {
    return { status: 0, location: null, xRobots: null, body: "", error: String(e?.message ?? e) };
  }
}

/** Fetch a production sitemap URL from the host being audited. */
const onBase = (u) => {
  try {
    const x = new URL(u);
    return BASE + x.pathname + x.search;
  } catch {
    return u;
  }
};

const sm = await get(`${BASE}/sitemap.xml`);
if (sm.status !== 200) {
  console.error(`sitemap.xml answered ${sm.status || sm.error}`);
  process.exit(1);
}
const all = sitemapUrls(sm.body);
const urls = all.slice(0, LIMIT);
console.log(`\n${BASE}/sitemap.xml — ${all.length} URLs${urls.length < all.length ? ` (checking ${urls.length})` : ""}${PREVIEW ? "  [preview mode]" : ""}\n`);

const notHttps = all.filter((u) => !u.startsWith("https://"));
const dupUrls = all.filter((u, i) => all.indexOf(u) !== i);

const rows = [];
let next = 0;
async function worker() {
  while (next < urls.length) {
    const url = urls[next++];
    const r = await get(onBase(url));
    const page = parsePage(r.body);
    rows.push({
      url,
      status: r.status,
      page,
      problems: r.status === 0
        ? [{ level: "error", code: "fetch", msg: r.error }]
        : pageProblems({ url, status: r.status, location: r.location, xRobots: r.xRobots, page }, { expectIndexable: !PREVIEW }),
    });
    await sleep(PAUSE_MS);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
rows.sort((a, b) => urls.indexOf(a.url) - urls.indexOf(b.url));

let errors = 0;
let warnings = 0;
for (const r of rows) {
  for (const p of r.problems) {
    if (p.level === "error") errors++;
    else warnings++;
    console.log(`${p.level === "error" ? "ERROR" : "warn "}  ${new URL(r.url).pathname}\n        ${p.msg}`);
  }
}

for (const field of ["title", "description"]) {
  for (const d of duplicates(rows.filter((r) => r.status === 200), field)) {
    warnings++;
    console.log(`warn   duplicate ${field} on ${d.urls.length} pages: "${d.value.slice(0, 70)}"\n        ${d.urls.map((u) => new URL(u).pathname).join("  ")}`);
  }
}
if (notHttps.length) { errors += notHttps.length; console.log(`ERROR  ${notHttps.length} sitemap URL(s) are not https`); }
if (dupUrls.length) { errors += dupUrls.length; console.log(`ERROR  ${dupUrls.length} duplicate URL(s) in the sitemap`); }

/* URLs that must not exist: each has to answer a real 404, not a 200 page
   that merely says "not found". */
console.log("\nMissing pages must answer 404:");
for (const p of [
  "/listings/00000000-0000-4000-8000-000000000000",
  "/destinations/no-such-place",
  "/destinations/skardu/no-such-service",
  "/categories/no-such-category",
  "/blog-news/no-such-article",
  "/no-such-page",
]) {
  const r = await get(BASE + p);
  const okay = r.status === 404;
  if (!okay) errors++;
  console.log(`${okay ? "ok    " : "ERROR "} ${p} → ${r.status}${okay ? "" : "  (soft 404: search engines will index this as a page)"}`);
  await sleep(PAUSE_MS);
}

const clean = rows.filter((r) => r.problems.every((p) => p.level !== "error")).length;
console.log(`\n${rows.length} checked · ${clean} without errors · ${errors} error(s) · ${warnings} warning(s)\n`);

if (JSON_OUT) {
  fs.writeFileSync(JSON_OUT, JSON.stringify({ base: BASE, checkedAt: new Date().toISOString(), total: all.length, rows }, null, 2));
  console.log(`full result written to ${JSON_OUT}\n`);
}
process.exit(errors ? 1 : 0);
