import { getDestinationBySlug, getDestinations } from "@/lib/destinations";
import { sharedCache } from "@/lib/shared-cache";

/**
 * getDestinationBySlug, once per request.
 *
 * The destination layout (existence check), generateMetadata and the page
 * body all need the same row, and Supabase calls are not de-duplicated the
 * way fetch() is. Kept out of lib/destinations.ts because that module is
 * also imported by client components (site search, admin), and cache() is a
 * server-side API.
 */
/* Shared between requests for five minutes as well — see shared-cache.ts.
   A slug that is not a destination is never stored. */
export const cachedDestinationBySlug = sharedCache(getDestinationBySlug, "destination-by-slug-v1", {
  tags: ["destinations"],
});

/** Every destination, for cards and related links. */
export const cachedDestinations = sharedCache(getDestinations, "destinations-v1", {
  tags: ["destinations"],
});
