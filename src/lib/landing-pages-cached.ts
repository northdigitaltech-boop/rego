import { getLandingPage, getLandingPageCards } from "@/lib/landing-pages-data";
import { sharedCache } from "@/lib/shared-cache";

/* Server components only — same naming as home-feed-cached.ts.

   Shared between requests for five minutes (see shared-cache.ts for why).
   A page that does not exist is never stored, so publishing a new page
   works at once; an edit to an existing page is cleared by the admin's
   save (revalidateTag below) rather than waiting out the five minutes. */

export const LANDING_PAGES_TAG = "landing-pages";

export const cachedLandingPage = sharedCache(getLandingPage, "landing-page-v1", {
  tags: [LANDING_PAGES_TAG],
});

export const cachedLandingCards = sharedCache(getLandingPageCards, "landing-cards-v1", {
  tags: [LANDING_PAGES_TAG],
});
