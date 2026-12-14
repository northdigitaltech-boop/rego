/* ============================================================
 * Canonical URL for a blog article — never one that does not exist.
 *
 * The article editor has a free-text "Canonical URL" box. One live
 * article (skardu-road-update-today-latest-…) had
 * "/blog/skardu-road-update-today" typed into it: a path that was
 * never a page. The article told Google "the real version of me is
 * over there", and "over there" was a 404 — so neither URL could be
 * indexed (Dec 2026 audit).
 *
 * A canonical is only useful when it resolves. So an admin-typed
 * value is honoured only when it is:
 *   • this article's own URL, or
 *   • another PUBLISHED article (/blog-news/<slug>), or
 *   • an https URL on a different site (genuine syndication).
 * Anything else falls back to the article's own URL.
 *
 * Pure — the caller says which slugs are published — so it is
 * tested without a database (tests/blog-canonical.test.ts).
 * ============================================================ */

const OWN_HOSTS = new Set(["rego.services", "www.rego.services"]);

export function blogPath(slug: string): string {
  return `/blog-news/${slug}`;
}

/** "/blog-news/x/", "https://www.rego.services/blog-news/x?a=1" → "/blog-news/x"; off-site → null. */
function onSitePath(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (v.startsWith("/") && !v.startsWith("//")) {
    return v.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  }
  try {
    const u = new URL(v);
    if (!OWN_HOSTS.has(u.hostname.toLowerCase())) return null;
    return u.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return null;
  }
}

/** The other article an admin canonical points at, if it is a blog URL; else null. */
export function canonicalTargetSlug(canonical: string | null | undefined, ownSlug: string): string | null {
  const path = canonical ? onSitePath(canonical) : null;
  const m = path?.match(/^\/blog-news\/([^/]+)$/);
  return m && m[1] !== ownSlug ? m[1] : null;
}

/**
 * The canonical to emit for an article.
 *
 * @param isPublishedSlug  true when that slug is a visible article. Only
 *                         consulted when the admin value points at another
 *                         article.
 * Returns a site path ("/blog-news/x") or an absolute off-site https URL.
 */
export function resolveBlogCanonical(
  post: { slug: string; canonical_url?: string | null },
  isPublishedSlug: (slug: string) => boolean
): string {
  const self = blogPath(post.slug);
  const raw = post.canonical_url?.trim();
  if (!raw) return self;

  const path = onSitePath(raw);
  if (path === null) {
    /* Off-site: accept a well-formed https URL (the article is a copy of
       something published elsewhere). Anything else is a typo. */
    try {
      const u = new URL(raw);
      return u.protocol === "https:" ? u.toString() : self;
    } catch {
      return self;
    }
  }

  if (path === self) return self;
  const other = canonicalTargetSlug(raw, post.slug);
  if (other && isPublishedSlug(other)) return blogPath(other);
  /* On this site but not a live article: a path that would 404, or one that
     makes no sense for an article. Do not send search engines there. */
  return self;
}

/** Does this article's canonical point at itself? (Only those belong in the sitemap.) */
export function isSelfCanonical(
  post: { slug: string; canonical_url?: string | null },
  isPublishedSlug: (slug: string) => boolean
): boolean {
  return resolveBlogCanonical(post, isPublishedSlug) === blogPath(post.slug);
}
