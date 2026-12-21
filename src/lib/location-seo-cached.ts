import {
  getLocationSeo,
  getNearbyLocations,
  getOpenServices,
  getPublicLocationBySlug,
} from "@/lib/location-seo";
import { sharedCache } from "@/lib/shared-cache";

/* Server components only. The market lookups a destination page makes,
   shared between requests for five minutes (see shared-cache.ts).

   The location itself is stored only when found. The three reads that hang
   off it are stored whatever they return: "no SEO text", "no nearby places"
   and "no services open" are ordinary answers for most places, and asking
   the database for them again on every request is most of what made these
   pages slow. If one of them is briefly wrong after a failed read, the page
   is missing an optional block for a few minutes — it is still the page. */

const TAGS = ["locations"];
const always = () => true;

export const cachedPublicLocationBySlug = sharedCache(getPublicLocationBySlug, "location-by-slug-v1", {
  tags: TAGS,
});

export const cachedLocationSeo = sharedCache(getLocationSeo, "location-seo-v1", {
  tags: TAGS,
  keep: always,
});

export const cachedNearbyLocations = sharedCache(getNearbyLocations, "location-nearby-v1", {
  tags: TAGS,
  keep: always,
});

export const cachedOpenServices = sharedCache(getOpenServices, "location-services-v1", {
  tags: TAGS,
  keep: always,
});
