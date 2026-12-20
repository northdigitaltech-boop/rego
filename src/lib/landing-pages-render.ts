import type { Metadata } from "next";

import { buildMetadata } from "@/lib/seo";
import type { Listing } from "@/lib/data";
import {
  decideLandingIndex,
  exactListingCount,
  landingContentChars,
  landingDescription,
  landingHeroAlt,
  landingPath,
  landingTitle,
  type LandingPage,
} from "@/lib/landing-pages";

/* ============================================================
 * Server-side glue shared by the two routes that render a keyword
 * page (/destinations/<slug> and /<slug>), so they cannot drift.
 * ============================================================ */

/**
 * <head> for a keyword page.
 *
 * Canonical is always the page's own address. Whether it says index or
 * noindex is decideLandingIndex() — the same function the sitemap calls.
 * `listings` may be null when the feed failed to load; then only the
 * written content is counted, which errs towards noindex, never towards
 * indexing a page that might be thin.
 */
export function landingMetadata(page: LandingPage, listings: Listing[] | null): Metadata {
  const decision = decideLandingIndex({
    status: page.status,
    robotsIndex: page.robots_index,
    exactListings: listings ? exactListingCount(page, listings) : 0,
    contentChars: landingContentChars(page),
  });

  const title = landingTitle(page);
  return {
    ...buildMetadata({
      absoluteTitle: title,
      description: landingDescription(page),
      path: landingPath(page),
      image: page.hero_image || undefined,
      imageAlt: landingHeroAlt(page),
      noindex: !decision.index,
      keywords: page.keyword ? [page.keyword] : undefined,
    }),
    /* `absolute`, not a plain string: the root layout's "%s — Rego" template
       is applied to every plain title below it. This one is written to the
       character (keyword first, under 60), so nothing may be appended. */
    title: { absolute: title },
  };
}

export interface RelatedCandidate {
  slug: string;
  name: string;
}

/**
 * Links for "Related destinations", most relevant first:
 *   1. the slugs an admin chose for this page, in that order;
 *   2. then the other destinations, in their display order.
 * The page itself is never in its own list.
 */
export function relatedLinks(
  page: Pick<LandingPage, "slug" | "kind" | "related_slugs">,
  candidates: RelatedCandidate[],
  limit = 8
): { href: string; name: string }[] {
  const bySlug = new Map<string, RelatedCandidate>();
  for (const c of candidates) {
    if (!c.slug || bySlug.has(c.slug)) continue;
    if (page.kind === "destination" && c.slug === page.slug) continue;
    bySlug.set(c.slug, c);
  }
  const ordered: RelatedCandidate[] = [];
  for (const s of page.related_slugs) {
    const c = bySlug.get(s);
    if (c) {
      ordered.push(c);
      bySlug.delete(s);
    }
  }
  ordered.push(...bySlug.values());
  return ordered.slice(0, limit).map((c) => ({
    href: `/destinations/${c.slug}`,
    /* "Attabad Lake, Hunza" → "Attabad Lake": a chip, not a title. */
    name: c.name.split(",")[0].trim(),
  }));
}

/** Landing destinations first (they are the curated pages), then the rest. */
export function mergeDestinationCandidates(
  landing: { slug: string; name: string }[],
  legacy: { slug: string; name: string }[]
): RelatedCandidate[] {
  const seen = new Set<string>();
  const out: RelatedCandidate[] = [];
  for (const c of [...landing, ...legacy]) {
    if (!c?.slug || seen.has(c.slug)) continue;
    seen.add(c.slug);
    out.push({ slug: c.slug, name: c.name });
  }
  return out;
}
