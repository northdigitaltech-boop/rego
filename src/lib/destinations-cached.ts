import { cache } from "react";

import { getDestinationBySlug } from "@/lib/destinations";

/**
 * getDestinationBySlug, once per request.
 *
 * The destination layout (existence check), generateMetadata and the page
 * body all need the same row, and Supabase calls are not de-duplicated the
 * way fetch() is. Kept out of lib/destinations.ts because that module is
 * also imported by client components (site search, admin), and cache() is a
 * server-side API.
 */
export const cachedDestinationBySlug = cache(getDestinationBySlug);
