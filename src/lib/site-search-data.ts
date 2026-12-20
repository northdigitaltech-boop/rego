"use client";

import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { landingPath } from "@/lib/landing-pages";
import {
  STATIC_SEARCH_ITEMS,
  dedupeItems,
  listingToSearchItem,
  type SearchItem,
} from "@/lib/site-search";

/* ============================================================
 * Site search — loading what can be searched.
 *
 * Loaded once per visit and shared by every search box (a module-level
 * promise), and only when somebody shows they are about to search —
 * focusing or hovering a search box, or opening the navbar search. The
 * homepage does not pay for eleven listing queries on behalf of visitors
 * who never search.
 *
 * Every source is allowed to fail by itself: if the blog cannot be read,
 * hotels are still found.
 * ============================================================ */

let pending: Promise<SearchItem[]> | null = null;

async function blogItems(): Promise<SearchItem[]> {
  if (!isSupabaseConfigured) return [];
  /* Row-level security already limits this to published posts. */
  const { data } = await supabase
    .from("blog_posts")
    .select("slug,title,excerpt,featured_image_url")
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(300);
  type Row = { slug?: string; title?: string; excerpt?: string | null; featured_image_url?: string | null };
  return ((data as Row[] | null) ?? [])
    .filter((p) => p.slug && p.title)
    .map((p) => ({
      href: `/blog-news/${p.slug}`,
      label: p.title as string,
      sub: "Blog & News",
      group: "article" as const,
      image: p.featured_image_url?.trim() || undefined,
      summary: p.excerpt?.trim() || undefined,
    }));
}

async function build(): Promise<SearchItem[]> {
  const safe = <T,>(p: Promise<T[]>): Promise<T[]> => p.catch(() => [] as T[]);

  /* Imported here, not at the top of the file. The listings feed drags in
     the code for all eleven listing tables; a static import would put that
     in the homepage's first JavaScript for every visitor. This way it is
     downloaded only when a search is about to happen. */
  const [{ feedAllListings }, { getDestinations }, { getLandingPageCards }] = await Promise.all([
    import("@/lib/home-feed"),
    import("@/lib/destinations"),
    import("@/lib/landing-pages-data"),
  ]);

  const [listings, destinations, pages, posts] = await Promise.all([
    safe(feedAllListings()),
    safe(getDestinations()),
    safe(getLandingPageCards()),
    safe(blogItems()),
  ]);

  /* A keyword page that has no photo of its own yet borrows the older
     destination's — the same thing the page itself does. */
  const legacyImage = new Map(destinations.map((d) => [`/destinations/${d.slug}`, d.image]));

  const pageItems: SearchItem[] = pages.map((p) => ({
    href: landingPath(p),
    label: p.name,
    sub: p.kind === "destination" ? "Destination" : "Guide",
    group: "destination",
    place: p.filter_places.join(" "),
    /* Only the page's keyword. Its short line reads "Hotels, tours, guides
       and cars for …" on every destination, which made all of them answer
       a search for "hotel". */
    keywords: p.keyword,
    image: p.hero_image || legacyImage.get(landingPath(p)) || undefined,
    summary: p.short_line ?? undefined,
  }));

  const destinationItems: SearchItem[] = destinations.map((d) => ({
    href: `/destinations/${d.slug}`,
    label: d.name,
    sub: "Destination",
    group: "destination",
    place: d.location,
    image: d.image || undefined,
    summary: d.tagline || undefined,
  }));

  /* Order matters only for duplicates: a keyword page and an older
     destination can share an address, and the keyword page's name is the
     better one to show. */
  return dedupeItems([
    ...STATIC_SEARCH_ITEMS,
    ...pageItems,
    ...destinationItems,
    ...listings.map(listingToSearchItem),
    ...posts,
  ]);
}

/** The whole index. Safe to call often; the work happens once. */
export function loadSearchIndex(): Promise<SearchItem[]> {
  pending ??= build().catch(() => {
    /* A failed load is not cached, so the next attempt can succeed. */
    pending = null;
    return STATIC_SEARCH_ITEMS;
  });
  return pending;
}
