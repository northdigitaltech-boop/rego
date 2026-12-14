import { describe, expect, it } from "vitest";

import { canonicalTargetSlug, isSelfCanonical, resolveBlogCanonical } from "@/lib/blog-canonical";

/* Dec 2026 audit: one article's admin-typed canonical was
   "/blog/skardu-road-update-today" — a URL that 404s. A canonical that does
   not resolve takes the article out of the index. */

const live = new Set(["skardu-road-status-today", "skardu-tour-packages"]);
const isLive = (s: string) => live.has(s);
const SLUG = "skardu-road-update-today-latest-road-conditions-travel-alerts";

describe("resolveBlogCanonical", () => {
  it("is the article's own URL when nothing was typed", () => {
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: null }, isLive)).toBe(`/blog-news/${SLUG}`);
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "   " }, isLive)).toBe(`/blog-news/${SLUG}`);
  });

  it("ignores the audited broken value (/blog/... does not exist)", () => {
    for (const bad of [
      "/blog/skardu-road-update-today",
      "https://rego.services/blog/skardu-road-update-today",
      "https://www.rego.services/blog/skardu-road-update-today/",
    ]) {
      expect(resolveBlogCanonical({ slug: SLUG, canonical_url: bad }, isLive)).toBe(`/blog-news/${SLUG}`);
    }
  });

  it("ignores a canonical to an article that is not published", () => {
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "/blog-news/deleted-post" }, isLive)).toBe(`/blog-news/${SLUG}`);
  });

  it("honours a canonical to another published article", () => {
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "/blog-news/skardu-road-status-today" }, isLive)).toBe(
      "/blog-news/skardu-road-status-today"
    );
    expect(
      resolveBlogCanonical({ slug: SLUG, canonical_url: "https://www.rego.services/blog-news/skardu-road-status-today?x=1" }, isLive)
    ).toBe("/blog-news/skardu-road-status-today");
  });

  it("normalises its own URL written in full, with www or a trailing slash", () => {
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: `https://www.rego.services/blog-news/${SLUG}/` }, isLive)).toBe(
      `/blog-news/${SLUG}`
    );
  });

  it("never points an article at a non-article page on this site", () => {
    for (const odd of ["/", "/destinations/skardu", "/blog-news", "//evil.example/x"]) {
      expect(resolveBlogCanonical({ slug: SLUG, canonical_url: odd }, isLive)).toBe(`/blog-news/${SLUG}`);
    }
  });

  it("allows an https canonical on another site, and nothing insecure", () => {
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "https://example.org/original" }, isLive)).toBe(
      "https://example.org/original"
    );
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "http://example.org/original" }, isLive)).toBe(`/blog-news/${SLUG}`);
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "javascript:alert(1)" }, isLive)).toBe(`/blog-news/${SLUG}`);
    expect(resolveBlogCanonical({ slug: SLUG, canonical_url: "not a url" }, isLive)).toBe(`/blog-news/${SLUG}`);
  });
});

describe("sitemap helpers", () => {
  it("only self-canonical articles belong in the sitemap", () => {
    expect(isSelfCanonical({ slug: SLUG, canonical_url: "/blog/skardu-road-update-today" }, isLive)).toBe(true);
    expect(isSelfCanonical({ slug: SLUG, canonical_url: "/blog-news/skardu-road-status-today" }, isLive)).toBe(false);
    expect(isSelfCanonical({ slug: SLUG, canonical_url: "https://example.org/original" }, isLive)).toBe(false);
  });

  it("finds the other article a canonical points at", () => {
    expect(canonicalTargetSlug("/blog-news/other", SLUG)).toBe("other");
    expect(canonicalTargetSlug(`/blog-news/${SLUG}`, SLUG)).toBeNull();
    expect(canonicalTargetSlug("/blog/other", SLUG)).toBeNull();
    expect(canonicalTargetSlug(null, SLUG)).toBeNull();
  });
});
