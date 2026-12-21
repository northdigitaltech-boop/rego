import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site";
import { allCategories, roadsideCategories } from "@/lib/data";
import { getPublishedJobs } from "@/lib/jobs";
import { getAllPublishedPosts } from "@/lib/blog";
import { getHotels } from "@/lib/hotels";
import { getHomestays } from "@/lib/homestays";
import { getHostels } from "@/lib/hostels";
import { getApprovedActivities } from "@/lib/activities";
import { getPublishedEvents } from "@/lib/events";
import { getApprovedRestaurants } from "@/lib/restaurants";
import { getApprovedCompanies, getApprovedPackages, getApprovedGuides, getApprovedTransports } from "@/lib/tour-companies";
import { getApprovedServices, getApprovedRentals } from "@/lib/transport";
import { sitemapListings } from "@/lib/sitemap-listings";
import { isSelfCanonical } from "@/lib/blog-canonical";
import { getApprovedMediaProviders } from "@/lib/media";
import { getApprovedCoworking } from "@/lib/coworking";
import { getApprovedRoadsideProviders } from "@/lib/roadside";
import { getApprovedStories } from "@/lib/safarnama";
import { legalPolicies } from "@/lib/legal";
import { getApprovedCompanies as getExpeditionCompanies, getApprovedPros as getExpeditionPros, getPublicTeamMembers } from "@/lib/expeditions";
import { categoryHasOwnPage, categoryIsEmpty } from "@/lib/category-routing";
import { cachedAllListings } from "@/lib/home-feed-cached";
import { getDestinations } from "@/lib/destinations";
import { getPublishedLandingPages } from "@/lib/landing-pages-data";
import {
  decideLandingIndex,
  exactListingCount,
  landingContentChars,
  landingPath,
} from "@/lib/landing-pages";
import { isStockPhoto } from "@/lib/utils";

// Re-generate the sitemap at most hourly.
export const revalidate = 3600;

/** Never let one failing data source break the whole sitemap. */
async function safe<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return (await fn()) ?? [];
  } catch {
    return [];
  }
}

/**
 * A Date that is definitely serializable.
 *
 * ---------------------------------------------------------------------------
 * THIS IS WHY A SITEMAP BUILD FAILS
 *
 * `new Date("not a date")` does not throw — it returns Invalid Date, quietly.
 * Next then calls .toISOString() on it while writing the XML, and THAT throws
 * RangeError: Invalid time value. The build fails on /sitemap.xml with no clue
 * which of twenty tables held the bad timestamp.
 *
 * One null, one empty string or one malformed timestamp anywhere in jobs,
 * blog posts, hotels, guides, stories or SEO content was enough to stop a
 * deployment. That is far too much power for a single cell in a table an
 * admin can edit.
 * ---------------------------------------------------------------------------
 */
function toDate(value: unknown, fallback?: Date): Date | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? fallback : value;
  if (typeof value !== "string" || !value.trim()) return fallback;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

type Row = { id: string; updated_at?: string | null; created_at?: string | null };
const when = (r: Row, fallback?: Date) =>
  toDate(r.updated_at ?? r.created_at, fallback);

/* ------------------------------------------------------------------
   PHOTOS, FOR TWO REASONS

   1. Image sitemap. Each URL carries its real photograph, so the
      pictures providers upload can be found in image search — a large
      share of travel discovery. Only absolute http(s) URLs that are not
      stock filler.

   2. Agreement with the page. A listing with no real photo is noindex
      (listingIndexability in lib/listing-seo.ts). Offering that URL here
      asks Google to crawl a page that then says "do not index me".

   The ten listing getters return ten different row shapes (cover_image,
   logo, image, profile_image, gallery…), so the photo is found by
   scanning every image-like field rather than by naming one per table.
   That makes the exclusion conservative on purpose: a URL is dropped only
   when NO image-like field holds a real photo — and then the page, which
   reads one of those same fields, certainly has none either.
   ------------------------------------------------------------------ */
const IMAGE_KEY = /image|photo|logo|cover|avatar|gallery|picture/i;

const isRealPhotoUrl = (v: unknown): v is string =>
  typeof v === "string" && /^https?:\/\//i.test(v.trim()) && !isStockPhoto(v);

/* Next writes <image:loc> verbatim, without XML-escaping. One uploaded URL
   carrying "&" (a signed URL, a query string) would make the whole sitemap
   invalid XML and Google would read none of it. Escape here. */
const xmlSafe = (u: string) =>
  u.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Real photos on a row, best candidate first (scalar fields, then arrays). */
function rowPhotos(r: unknown): string[] {
  if (!r || typeof r !== "object") return [];
  const scalars: string[] = [];
  const lists: string[] = [];
  for (const [k, v] of Object.entries(r as Record<string, unknown>)) {
    if (!IMAGE_KEY.test(k)) continue;
    if (isRealPhotoUrl(v)) scalars.push(v.trim());
    else if (Array.isArray(v)) for (const x of v) if (isRealPhotoUrl(x)) lists.push(x.trim());
  }
  return [...new Set([...scalars, ...lists])].map(xmlSafe);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  /* ------------------------------------------------------------------
     NO lastmod IS BETTER THAN A FAKE ONE.

     Every static page, and every listing whose row carried no date, was
     stamped with the time the sitemap was generated — so their lastmod
     moved forward every hour although nothing on them had changed.
     Google's guidance is explicit: it uses lastmod only when it is
     "consistently and verifiably accurate", and a site that cries wolf
     gets its lastmod ignored everywhere, including on the pages where it
     is true (blog posts, listings with a real updated_at).

     So `now` is gone. A URL with a real content date carries it; a URL
     without one carries no lastmod at all, which the protocol allows.
     ------------------------------------------------------------------ */
  const now: Date | undefined = undefined;
  const urls: MetadataRoute.Sitemap = [];
  const add = (path: string, opts: Partial<MetadataRoute.Sitemap[number]> = {}) =>
    urls.push({ url: absoluteUrl(path), lastModified: now, changeFrequency: "weekly", priority: 0.6, ...opts });

  // --- Static, indexable marketing/landing pages ---
  add("/", { changeFrequency: "daily", priority: 1 });
  for (const p of ["/listings", "/destinations", "/safarnama", "/events", "/activities", "/roadside", "/coworking", "/connect", "/expeditions", "/rentals", "/about", "/how-it-works", "/contact", "/partner", "/careers", "/jobs", "/editorial-policy", "/blog-news"]) {
    add(p, { changeFrequency: "weekly", priority: 0.7 });
  }
  /* Indexable pages the Dec 2026 audit found missing from this file: the
     flights search, the map, the road-status page and the five roadside
     service pages. Each is a real page in the navigation. */
  for (const p of ["/flights", "/map", "/roadside/updates"]) {
    add(p, { changeFrequency: "weekly", priority: 0.7 });
  }
  for (const c of roadsideCategories) {
    add(`/roadside/${c.slug}`, { changeFrequency: "weekly", priority: 0.6 });
  }
  /* No /rentals?type= URLs: they are filters of /rentals, canonical to it
     and noindex (GSC 24 Nov flagged all 8 as duplicates). */
  /* Twenty of the category slugs redirect straight into /roadside,
     /events or /activities. Listing them here asked Google to crawl
     twenty URLs that immediately bounce — so only real pages go in. */
  for (const c of allCategories) {
    if (!categoryHasOwnPage(c.slug)) continue;
    /* "More" is a catch-all with no topic of its own; never offered. */
    if (c.slug === "more") continue;
    /* The same test the category page uses to mark itself noindex. Listing
       a noindex page here asks Google to crawl something it is then told
       to drop. Only three catch-all slugs can be empty; for the rest this
       returns false without loading anything. */
    if (await categoryIsEmpty(c.slug, () => cachedAllListings().catch(() => null))) continue;
    add(`/categories/${c.slug}`, { changeFrequency: "daily", priority: 0.8 });
  }
  // --- Legal & policy pages (static, cannot fail) ---
  add("/legal", { changeFrequency: "monthly", priority: 0.4 });
  for (const p of legalPolicies) add(`/legal/${p.slug}`, { changeFrequency: "monthly", priority: 0.3 });

  /* ------------------------------------------------------------------
     Everything below this line reads the database.

     WHY IT IS ALL INSIDE ONE try
       safe() already catches a failing QUERY. It does not catch anything
       that goes wrong AFTER the rows come back — a bad timestamp, a row
       shaped differently than expected, a slug that is not a string. Those
       threw straight out of this function, and a sitemap that throws does
       not become an empty sitemap: it fails the route, which fails
       `next build`, which fails the deployment. The entire site stops
       shipping because one cell in one table is malformed.

       The header of this file already said a sitemap must never 500. It
       could, until now.

       On failure the static pages above are still returned — a smaller
       sitemap, which crawlers handle fine, instead of no deployment.
     ------------------------------------------------------------------ */
  try {
    await addDatabaseUrls(urls, now);
  } catch {
    /* Intentionally silent: there is nothing a crawler or a visitor can do
       about it, and the static half of the sitemap is still correct. */
  }

  /* Deduplicate, and drop anything that cannot be serialized.

     A destination present both in the hardcoded list in lib/data.ts and in
     the locations table would otherwise appear twice, and a duplicated URL
     in a sitemap is a signal that the site does not know its own structure.

     The validity check is the belt to toDate()'s braces: it guarantees that
     whatever any future code path pushes, this function returns something
     Next can write out. */
  const seen = new Set<string>();
  return urls.filter((u) => {
    const key = String(u.url);
    if (!key || seen.has(key)) return false;
    if (u.lastModified instanceof Date && Number.isNaN(u.lastModified.getTime())) return false;
    seen.add(key);
    return true;
  });
}

/** Everything that needs the database. Pushes into `urls`; may throw. */
async function addDatabaseUrls(urls: MetadataRoute.Sitemap, now: Date | undefined): Promise<void> {
  const add = (path: string, opts: Partial<MetadataRoute.Sitemap[number]> = {}) =>
    urls.push({ url: absoluteUrl(path), lastModified: now, changeFrequency: "weekly", priority: 0.6, ...opts });

  /* --- Keyword pages (Admin → Keyword Pages) ---
     Listed only when decideLandingIndex() says the page may be indexed —
     the same function the page's own robots tag uses, so the sitemap never
     offers a page that then says noindex. A keyword page that has taken
     over an older destination's address also takes over its sitemap entry
     (see the skip in the destinations loop below): the page that is served
     is the one whose rule decides. */
  const landingDestinationSlugs = new Set<string>();
  {
    const pages = await safe(getPublishedLandingPages);
    const feed = await cachedAllListings().catch(() => null);
    for (const p of pages) {
      if (p.kind === "destination") landingDestinationSlugs.add(p.slug);
      const decision = decideLandingIndex({
        status: p.status,
        robotsIndex: p.robots_index,
        exactListings: feed ? exactListingCount(p, feed) : 0,
        contentChars: landingContentChars(p),
      });
      if (!decision.index) continue;
      urls.push({
        url: absoluteUrl(landingPath(p)),
        lastModified: toDate(p.updated_at ?? undefined, now),
        changeFrequency: "weekly",
        priority: 0.8,
        images: isRealPhotoUrl(p.hero_image) ? [xmlSafe(p.hero_image)] : undefined,
      });
    }
  }

  /* From the database, not the built-in list — otherwise a destination added
     in the admin never gets crawled, and one deleted there is still offered
     to Google. getDestinations() falls back to the built-in list on its own
     when the table is empty. */
  const dests = (await safe(getDestinations)) as { slug?: string; name?: string; location?: string; image?: string }[];
  for (const d of dests) {
    if (!d?.slug) continue;
    if (landingDestinationSlugs.has(d.slug)) continue;
    const images = isRealPhotoUrl(d.image) ? [xmlSafe(d.image)] : undefined;
    add(`/destinations/${d.slug}`, { changeFrequency: "weekly", priority: 0.7, images });
  }

  // --- Published jobs (SEO-friendly /jobs/[slug] routes) ---
  const jobs = await safe(getPublishedJobs);
  for (const j of (jobs as { slug?: string | null; updated_at?: string }[])) {
    if (!j?.slug) continue;
    urls.push({
      url: absoluteUrl(`/jobs/${j.slug}`),
      lastModified: toDate(j.updated_at, now),
      changeFrequency: "daily",
      priority: 0.7,
    });
  }

  // --- Blog & News. RLS already limits this to visible posts, so a
  //     scheduled article cannot leak into the sitemap before it is live. ---
  const posts = (await safe(getAllPublishedPosts)) as unknown as {
    slug?: string;
    updated_at?: string;
    published_at?: string;
    featured_image_url?: string | null;
    canonical_url?: string | null;
  }[];
  const publishedSlugs = new Set(posts.map((p) => p?.slug).filter(Boolean) as string[]);
  for (const post of posts) {
    if (!post?.slug) continue;
    /* An article whose canonical is ANOTHER page is a declared duplicate;
       only self-canonical articles are offered. Same resolver as the page. */
    if (!isSelfCanonical({ slug: post.slug, canonical_url: post.canonical_url }, (s) => publishedSlugs.has(s))) continue;
    urls.push({
      images: isRealPhotoUrl(post.featured_image_url) ? [xmlSafe(post.featured_image_url)] : undefined,
      url: absoluteUrl(`/blog-news/${post.slug}`),
      // Content date, not build date — a lastmod that moves every deploy
      // teaches crawlers to ignore it.
      lastModified: toDate(post.updated_at || post.published_at, now),
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }

  // --- Dynamic, APPROVED/PUBLISHED listings (only 200-status public URLs) ---
  const [
    hotels, homestays, hostels, activities, events, restaurants,
    companies, packages, guides, tourTransports, transportServices, rentals,
    media, coworking, roadside, stories, expeditionCos, expeditionPros,
  ] = await Promise.all([
    safe(getHotels), safe(getHomestays), safe(getHostels), safe(getApprovedActivities), safe(getPublishedEvents), safe(getApprovedRestaurants),
    safe(getApprovedCompanies), safe(getApprovedPackages), safe(getApprovedGuides), safe(getApprovedTransports), safe(getApprovedServices), safe(getApprovedRentals),
    safe(getApprovedMediaProviders), safe(getApprovedCoworking), safe(getApprovedRoadsideProviders), safe(getApprovedStories),
    safe(getExpeditionCompanies), safe(getExpeditionPros),
  ]);

  /* Listing-detail routes (all resolve through /listings/[id]).

     Every row goes through sitemapListings(), which asks the SAME
     listingIndexability() the page asks, on the same columns. A listing
     the page marks noindex is therefore never offered here.

     Transport PROVIDERS are not in this list on purpose: /listings/[id]
     has no provider page (a provider appears on its services' pages), so
     their ids were five "Listing not found" URLs. Transport services and
     tour-company vehicles, which DO have pages, are now included. */
  for (const l of sitemapListings({
    stays: [...hotels, ...homestays, ...hostels],
    companies,
    packages,
    tourTransports,
    guides,
    transportServices,
    rentals,
    media,
    restaurants,
  })) {
    /* The page's own photo first. Only absolute URLs go in an image sitemap. */
    const photos = [...new Set([...(isRealPhotoUrl(l.image) ? [xmlSafe(l.image)] : []), ...rowPhotos(l.row)])];
    urls.push({
      url: absoluteUrl(`/listings/${l.id}`),
      lastModified: when(l.row as Row, now),
      changeFrequency: "weekly",
      priority: 0.6,
      // Google reads up to 1,000 per URL; a handful is what matters.
      images: photos.length ? photos.slice(0, 5) : undefined,
    });
  }

  // Dedicated public routes.
  const dedicated: [Row[], string, number][] = [
    [activities as Row[], "activities", 0.6],
    [events as Row[], "events", 0.6],
    [coworking as Row[], "coworking", 0.6],
    [roadside as Row[], "roadside/provider", 0.6],
    [stories as Row[], "safarnama", 0.7],
    [expeditionCos as Row[], "expeditions/company", 0.6],
    [expeditionPros as Row[], "expeditions/pro", 0.6],
    /* Company staff with a public profile — indexable pages the Dec 2026
       audit found linked from the guides list but missing here. */
    [(await safe(getPublicTeamMembers)) as unknown as Row[], "expeditions/staff", 0.5],
  ];
  for (const [group, prefix, priority] of dedicated) {
    for (const r of group) {
      if (!r?.id) continue;
      urls.push({ url: absoluteUrl(`/${prefix}/${r.id}`), lastModified: when(r, now), changeFrequency: "weekly", priority });
    }
  }

  /* ---- "<Service> in <Place>" pages ----------------------------------
     e.g. /destinations/skardu/hotels. Each candidate is judged by
     decideServicePage(), the SAME function the page's generateMetadata
     calls, on the same listings — so a page that says noindex is never
     offered here, and one that says index always is. ------------------ */
  for (const p of await safeServicePages(dests)) {
    urls.push({
      url: absoluteUrl(p.path),
      lastModified: p.lastModified,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }
}

/**
 * Location+service URLs whose own page says "index".
 *
 * Walks the destinations the site links to, asks which services are open
 * in each (the same RPC that decides whether the page exists at all), and
 * applies the page's own index rule. Returns [] on any failure — a sitemap
 * must never 500, and a smaller sitemap is better than no deployment.
 *
 * WHY NOT seo_page_candidates() ANY MORE
 *   That RPC required the area's seo_enabled flag and the old "an admin
 *   must have switched indexing on" rule, neither of which the page checks.
 *   So /destinations/skardu/hotels said "index" while the sitemap left it
 *   out (Dec 2026 audit). Enumerating the way the page resolves itself
 *   removes the second opinion.
 */
async function safeServicePages(
  dests: { slug?: string; name?: string; location?: string }[]
): Promise<{ path: string; lastModified: Date | undefined }[]> {
  try {
    const { getPublicLocationBySlug, getOpenServices, getLocationSeoRows, locationPath, safeLocationCanonical } =
      await import("@/lib/location-seo");
    const { decideServicePage, fallbackServices, serviceListingsAt, servicePlaceTerm } = await import(
      "@/lib/location-service-page"
    );

    const all = await cachedAllListings().catch(() => null);
    /* No listings to count means no way to tell a full page from an empty
       one. Offer nothing rather than guess. */
    if (!all) return [];

    const out: { path: string; lastModified: Date | undefined }[] = [];

    /* Three round trips per destination, one after another. Stop after
       DEADLINE_MS and return what has been collected: a sitemap missing a
       few area pages until the next revalidation is a smaller problem than
       a build that times out. */
    const DEADLINE_MS = 20_000;
    const startedAt = Date.now();

    for (const d of dests) {
      if (Date.now() - startedAt > DEADLINE_MS) break;
      if (!d?.slug || !d.name) continue;

      const location = await getPublicLocationBySlug(d.slug).catch(() => null);
      const placeTerm = servicePlaceTerm({ name: d.name, location: d.location }, location?.name ?? d.name);

      /* Same two cases as the page: an area set up in Market & Area
         Management (the admin's open services and saved SEO rows), or a
         destination without one (services that have real listings here). */
      let open: { slug: string; name: string }[];
      let seoRows: Map<string, import("@/lib/location-seo").LocationSeoRow>;
      if (location) {
        const [o, rows] = await Promise.all([
          getOpenServices(location.id).catch(() => []),
          getLocationSeoRows(location.id).catch(() => null),
        ]);
        /* SEO rows unreadable: an admin's "noindex" might be among them, so
           nothing for this area is offered until they can be read. */
        if (!rows) continue;
        open = o;
        seoRows = rows;
      } else {
        open = fallbackServices(all, placeTerm);
        seoRows = new Map();
      }

      for (const svc of open) {
        const seo = seoRows.get(svc.slug) ?? null;
        const count = serviceListingsAt(all, svc.slug, placeTerm).length;
        if (!decideServicePage({ seo, serviceListingCount: count }).index) continue;
        /* An admin canonical pointing elsewhere means this URL is not the
           one to index. */
        const path = locationPath(d.slug, svc.slug);
        if (safeLocationCanonical(seo?.canonical_url, path) !== path) continue;
        out.push({ path, lastModified: toDate(seo?.content_updated_at) });
      }
    }

    return out;
  } catch {
    return [];
  }
}
