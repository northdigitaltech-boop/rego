import type { Listing } from "@/lib/data";
import { destinationFilterTerm, matchesDestination } from "@/lib/destination-counts";
import { contentLength, decideIndexable, type IndexDecision, type LocationSeoRow } from "@/lib/location-seo";

/* ============================================================
 * "Hotels in Skardu" — what the page shows and whether it may be
 * indexed. Pure (no database), shared by:
 *
 *   • /destinations/[slug]/[service]  (the page and its <head>)
 *   • /sitemap.xml
 *   • the admin SEO editor's verdict
 *
 * so the three can never disagree about which of these pages is
 * worth crawling. Tested in tests/location-service-page.test.ts.
 * ============================================================ */

/**
 * Service slugs whose listings are in the shared listings feed, i.e. the
 * ones this page can actually show a filtered list for. The slug equals
 * Listing.category for all of them.
 *
 * Activities, events, co-working, roadside and expeditions live in their
 * own modules with their own tables; the feed has none of them, so a page
 * for those cannot earn indexing from listings (only from written content
 * an admin adds and switches on).
 */
const FEED_SERVICES = new Set([
  "hotels",
  "homestays",
  "hostels",
  "travel-companies",
  "tours",
  "transport",
  "guides",
  "photographers",
  "restaurants",
]);

/** Display names for the feed services, in the order they are offered. */
const FEED_SERVICE_NAMES: [slug: string, name: string][] = [
  ["hotels", "Hotels"],
  ["homestays", "Homestays"],
  ["hostels", "Hostels"],
  ["tours", "Tour Packages"],
  ["transport", "Transport"],
  ["travel-companies", "Travel Companies"],
  ["guides", "Tour Guides"],
  ["photographers", "Photographers"],
  ["restaurants", "Restaurants"],
];

/**
 * Service pages for a destination that has NO area set up in Market & Area
 * Management (only Skardu had one in Dec 2026, so "Hotels in Hunza" did not
 * exist as a page at all).
 *
 * A page is offered only for a service with at least one real listing in
 * that place — nothing is created for an empty combination — and it is
 * still noindex until it has enough listings (decideServicePage). Once an
 * admin makes the area public, the admin's own list of open services takes
 * over and this is no longer consulted.
 */
export function fallbackServices(all: Listing[], placeTerm: string): { slug: string; name: string }[] {
  return FEED_SERVICE_NAMES.filter(([slug]) => serviceListingsAt(all, slug, placeTerm).length > 0).map(
    ([slug, name]) => ({ slug, name })
  );
}

/** The Listing.category this service page filters by, or null. */
export function serviceCategory(service: string): string | null {
  return FEED_SERVICES.has(service) ? service : null;
}

/** The place word listings are matched against — same rule as the destination page. */
export function servicePlaceTerm(
  destination: { name: string; location?: string | null } | null | undefined,
  locationName: string
): string {
  return destination ? destinationFilterTerm(destination) : locationName;
}

/** Listings of this service in this place — exactly what the page lists. */
export function serviceListingsAt(all: Listing[], service: string, placeTerm: string): Listing[] {
  const category = serviceCategory(service);
  if (!category) return [];
  return all.filter((l) => l.category === category && matchesDestination(l.location, placeTerm));
}

/** May "<service> in <place>" be indexed? */
export function decideServicePage(input: {
  /** The saved SEO row for this exact page, or null if none was ever saved. */
  seo: Pick<LocationSeoRow, "robots_index" | "intro" | "body" | "faq"> | null;
  /** serviceListingsAt(...).length */
  serviceListingCount: number;
}): IndexDecision {
  return decideIndexable({
    // The callers only reach here for an active, public area with the service open.
    locationIsActive: true,
    locationIsPublic: true,
    seoEnabled: true,
    serviceAvailable: true,
    comingSoon: false,
    hasSeoRow: input.seo !== null,
    robotsIndex: input.seo?.robots_index ?? false,
    listingCount: input.serviceListingCount,
    contentChars: contentLength(input.seo),
  });
}

/* ------------------------------------------------------------------ */
/* Real numbers for the page's own summary line                        */
/* ------------------------------------------------------------------ */

export interface ServiceSummary {
  count: number;
  /** Lowest real price among the listings, or null when none is priced. */
  priceFrom: number | null;
  /** Unit of that lowest price ("night", "day"), when every priced listing agrees. */
  unit: string | null;
}

/** Count and lowest price, from the listings themselves. Nothing is estimated. */
export function summarizeListings(listings: Pick<Listing, "price" | "unit">[]): ServiceSummary {
  const priced = listings.filter((l) => Number.isFinite(Number(l.price)) && Number(l.price) > 0);
  if (priced.length === 0) return { count: listings.length, priceFrom: null, unit: null };
  const lowest = priced.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
  const units = new Set(priced.map((l) => (l.unit ?? "").trim().toLowerCase()).filter(Boolean));
  return {
    count: listings.length,
    priceFrom: Number(lowest.price),
    unit: units.size === 1 ? [...units][0] : null,
  };
}

/**
 * "6 listings, from PKR 4,500 per night" — only real figures, or null when
 * there is nothing to count. Worded around the number so it reads correctly
 * for every service name ("Travel Companies", "Transport & Rentals").
 */
export function summaryPhrase(s: ServiceSummary): string | null {
  if (s.count <= 0) return null;
  const head = `${s.count} listing${s.count === 1 ? "" : "s"}`;
  if (s.priceFrom === null) return head;
  return `${head}, from PKR ${s.priceFrom.toLocaleString("en-PK")}${s.unit ? ` per ${s.unit}` : ""}`;
}
