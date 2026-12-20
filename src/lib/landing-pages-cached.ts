import { cache } from "react";

import {
  getLandingPage,
  getLandingPageCards,
} from "@/lib/landing-pages-data";

/* Request-scoped deduplication, server components only — same reason and
   same naming as home-feed-cached.ts. generateMetadata and the page body
   both need the row; this makes that one query instead of two. */

export const cachedLandingPage = cache(getLandingPage);
export const cachedLandingCards = cache(getLandingPageCards);
