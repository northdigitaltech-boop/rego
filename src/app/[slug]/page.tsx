import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LandingPageView } from "@/components/landing/landing-page-view";
import { cachedDestinations } from "@/lib/destinations-cached";
import { cachedAllListings } from "@/lib/home-feed-cached";
import { isValidLandingSlug, RESERVED_ROOT_SLUGS } from "@/lib/landing-pages";
import { cachedLandingCards, cachedLandingPage } from "@/lib/landing-pages-cached";
import { getLandingPageCards } from "@/lib/landing-pages-data";
import {
  landingMetadata,
  mergeDestinationCandidates,
  relatedLinks,
} from "@/lib/landing-pages-render";

/* ============================================================
 * /<slug> — keyword pages that are not a single destination:
 * /skardu-trip, /gilgit-baltistan-tourism, …
 *
 * Each is a row in `landing_pages` with kind = "page". There is no list
 * of them in the code; publish a row in the admin and its address works.
 *
 * ---------------------------------------------------------------------------
 * THIS ROUTE CATCHES EVERY UNKNOWN TOP-LEVEL ADDRESS
 *
 * /about, /map and the rest are real folders and always win. Everything
 * else at the top level arrives here — including the junk bots ask for
 * all day (/wp-login.php, /.env). So:
 *
 *   • anything that is not shaped like a slug is refused before the
 *     database is asked;
 *   • an unknown slug is a real 404. There is deliberately NO loading.tsx
 *     beside this file: a loading boundary makes Next.js send "200 OK"
 *     before the page has decided it does not exist, and Google then
 *     records the not-found page as a real one (a soft 404).
 * ============================================================ */

export const revalidate = 600;
export const dynamicParams = true;

/* Known pages are built ahead of time; a page published later is rendered
   on its first visit and cached from then on. */
export async function generateStaticParams() {
  const pages = await getLandingPageCards("page").catch(() => []);
  return pages.map((p) => ({ slug: p.slug }));
}

async function load(slug: string) {
  if (!isValidLandingSlug(slug) || RESERVED_ROOT_SLUGS.has(slug)) return null;
  return cachedLandingPage("page", slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) return { title: "Page not found", robots: { index: false, follow: false } };
  const listings = await cachedAllListings().catch(() => null);
  return landingMetadata(page, listings);
}

export default async function KeywordPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) notFound();

  const [listings, landingDestinations, legacyDestinations] = await Promise.all([
    cachedAllListings().catch(() => []),
    cachedLandingCards("destination").catch(() => []),
    cachedDestinations().catch(() => []),
  ]);

  return (
    <LandingPageView
      page={page}
      listings={listings}
      related={relatedLinks(
        page,
        mergeDestinationCandidates(landingDestinations, legacyDestinations)
      )}
    />
  );
}
