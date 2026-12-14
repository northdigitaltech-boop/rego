import { describe, expect, it } from "vitest";

// Plain .mjs helper shared with scripts/seo-sitemap-audit.mjs.
import { duplicates, pageProblems, parsePage, sitemapUrls } from "../scripts/lib/seo-audit-lib.mjs";

const HTML = (o: { title?: string; desc?: string; robots?: string; canonical?: string; h1?: string[]; ld?: string } = {}) => `
<html><head>
<title>${o.title ?? "Hotels in Skardu | Compare &amp; Book Stays — Rego"}</title>
${o.desc === "" ? "" : `<meta name="description" content="${o.desc ?? "Hotels in Skardu, Gilgit-Baltistan."}"/>`}
${o.robots ? `<meta name="robots" content="${o.robots}"/>` : ""}
${o.canonical === "" ? "" : `<link rel="canonical" href="${o.canonical ?? "https://rego.services/destinations/skardu/hotels"}"/>`}
<meta property="og:image" content="https://rego.services/og-image.png"/>
<script type="application/ld+json">${o.ld ?? '{"@context":"https://schema.org","@type":"BreadcrumbList"}'}</script>
</head><body>${(o.h1 ?? ["Hotels in Skardu"]).map((h) => `<h1 class="x">${h}</h1>`).join("")}</body></html>`;

const URL_ = "https://rego.services/destinations/skardu/hotels";
const check = (html: string, extra: Record<string, unknown> = {}, opts = {}) =>
  pageProblems({ url: URL_, status: 200, location: null, xRobots: null, page: parsePage(html), ...extra }, opts).map(
    (p: { code: string }) => p.code
  );

describe("sitemapUrls", () => {
  it("reads page URLs and ignores image URLs", () => {
    const xml = `<urlset><url><loc>https://rego.services/</loc><image:image><image:loc>https://res.cloudinary.com/x.jpg</image:loc></image:image></url>
      <url><loc>https://rego.services/a?x=1&amp;y=2</loc></url></urlset>`;
    expect(sitemapUrls(xml)).toEqual(["https://rego.services/", "https://rego.services/a?x=1&y=2"]);
  });
});

describe("parsePage", () => {
  it("extracts the head and headings", () => {
    const p = parsePage(HTML());
    expect(p.title).toBe("Hotels in Skardu | Compare & Book Stays — Rego");
    expect(p.canonical).toBe(URL_);
    expect(p.h1s).toEqual(["Hotels in Skardu"]);
    expect(p.jsonLd).toEqual(["BreadcrumbList"]);
    expect(p.ogImage).toMatch(/og-image/);
  });
});

describe("pageProblems", () => {
  it("passes a healthy page", () => {
    expect(check(HTML())).toEqual([]);
  });

  it("catches the Dec 2026 failures", () => {
    // 200 with a not-found title (five listing URLs)
    expect(check(HTML({ title: "Listing not found — Rego", canonical: "", h1: [], robots: "noindex, nofollow" }))).toEqual(
      expect.arrayContaining(["soft-404", "noindex", "canonical-missing"])
    );
    // noindex page in the sitemap (two companies)
    expect(check(HTML({ robots: "noindex, follow" }))).toContain("noindex");
    // canonical pointing at another URL (the road-update article)
    expect(check(HTML({ canonical: "https://rego.services/blog/skardu-road-update-today" }))).toContain("canonical-elsewhere");
    // no H1 (/about)
    expect(check(HTML({ h1: [] }))).toContain("h1-missing");
  });

  it("reads noindex from the X-Robots-Tag header too", () => {
    expect(check(HTML(), { xRobots: "noindex" })).toContain("noindex");
  });

  it("treats a redirect or an error status as a sitemap error", () => {
    expect(check(HTML(), { status: 308, location: "/rentals" })).toEqual(["redirect"]);
    expect(check(HTML(), { status: 500 })).toEqual(["status"]);
  });

  it("accepts www and trailing-slash forms of the same canonical", () => {
    expect(check(HTML({ canonical: "https://www.rego.services/destinations/skardu/hotels/" }))).toEqual([]);
  });

  it("flags broken JSON-LD and placeholder titles", () => {
    expect(check(HTML({ ld: "{not json" }))).toContain("jsonld-invalid");
    expect(check(HTML({ title: "undefined in Skardu — Rego" }))).toContain("title-placeholder");
  });

  it("in preview mode, noindex and canonical host are expected", () => {
    const codes = check(HTML({ robots: "noindex, nofollow" }), {}, { expectIndexable: false });
    expect(codes).toEqual([]);
  });
});

describe("duplicates", () => {
  it("groups URLs that share a title", () => {
    const rows = [
      { url: "a", page: { title: "Same" } },
      { url: "b", page: { title: "Same" } },
      { url: "c", page: { title: "Other" } },
    ];
    expect(duplicates(rows, "title")).toEqual([{ value: "Same", urls: ["a", "b"] }]);
  });
});
