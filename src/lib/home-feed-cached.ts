import { cache } from "react";
import { unstable_cache } from "next/cache";

import { feedAllListings } from "@/lib/home-feed";
import type { Listing } from "@/lib/data";

/* ============================================================
 * Request-scoped deduplication for the expensive feed.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS IS A SEPARATE FILE
 *
 * React's cache() is a Server Component API. It cannot be called from
 * a client component, and src/lib/home-feed.ts is imported by one —
 * admin-dashboard.tsx is "use client" and calls feedAllListings().
 * Putting cache() in home-feed.ts would pull a server-only import into
 * that client bundle.
 *
 * So the wrapper lives here instead, and only server pages import it.
 * The suffix in the filename is the signal: -cached means server-side
 * only.
 *
 * ---------------------------------------------------------------------------
 * WHAT IT ACTUALLY FIXES
 *
 * feedAllListings() runs ELEVEN parallel Supabase queries — one per
 * listing table — and flattens them into one array.
 *
 * /categories/[slug] calls it twice in a single request: once inside
 * generateMetadata, to decide whether an empty category should be
 * noindexed, and once in the page body to fill the browser. Next.js
 * runs metadata and body in the same request, so that is 22 queries
 * where 11 would do, on the most-crawled route family on the site.
 *
 * cache() memoises per REQUEST, not across requests. The second caller
 * in the same render gets the first caller's result; the next visitor
 * gets fresh data. Nothing can go stale, no revalidate window changes,
 * and a page that calls it once behaves exactly as before.
 * ============================================================ */

/* ---------------------------------------------------------------------------
 * AND ACROSS REQUESTS, FOR FIVE MINUTES (added after the Dec 2026 audit)
 *
 * The audit measured the destination pages at ~60 ms to first byte and
 * 1.5–1.8 s to finish: the page shell arrives at once and then waits for
 * these eleven queries, on every request, for every visitor and crawler.
 * Those pages cannot be static (they read ?category=), so the feed itself
 * is what has to be kept.
 *
 * unstable_cache keeps the result in Next's data cache and shares it between
 * requests. A listing approved in the admin can therefore take up to five
 * minutes to appear on these pages — the static pages already wait ten.
 *
 * Two guards:
 *   • An EMPTY feed is never stored. The getters return [] when the database
 *     is unreachable, and caching that would show "no listings" everywhere —
 *     and mark empty categories noindex — for five minutes after a blip that
 *     lasted a second.
 *   • If the data cache is unavailable for any reason, the feed is read
 *     directly, exactly as before.
 * ------------------------------------------------------------------------ */
const FEED_TTL_SECONDS = 300;

class EmptyFeed extends Error {}

const sharedFeed = unstable_cache(
  async (): Promise<Listing[]> => {
    const all = await feedAllListings();
    if (all.length === 0) throw new EmptyFeed();
    return all;
  },
  ["all-listings-v1"],
  { revalidate: FEED_TTL_SECONDS, tags: ["listings"] }
);

export const cachedAllListings = cache(async (): Promise<Listing[]> => {
  try {
    return await sharedFeed();
  } catch {
    return feedAllListings();
  }
});
