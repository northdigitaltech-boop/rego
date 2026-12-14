import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingsSkeleton } from "@/components/ui/listings-skeleton";
import { notFound, redirect } from "next/navigation";

import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ListingsBrowser } from "@/components/listings/listings-browser";
import { HotelCategoryView } from "@/components/listings/hotel-category-view";
import { CompanyCategoryView } from "@/components/listings/company-category-view";
import {
  TransportCategoryView,
  type TransportCardItem,
} from "@/components/listings/transport-category-view";
import { GuideCategoryView } from "@/components/listings/guide-category-view";
import { MediaCategoryView } from "@/components/listings/media-category-view";
import {
  getApprovedMediaProviders,
  type MediaProviderRow,
} from "@/lib/media";
import { RestaurantCategoryView } from "@/components/listings/restaurant-category-view";
import {
  getApprovedRestaurants,
  type RestaurantRow,
} from "@/lib/restaurants";
import { allCategories, getCategory } from "@/lib/data";
import { cachedAllListings } from "@/lib/home-feed-cached";
import { getHotels } from "@/lib/hotels";
import { getHomestays } from "@/lib/homestays";
import { getHostels } from "@/lib/hostels";
import { categoryDescription, categoryTitle } from "@/lib/seo-copy";
import {
  categoryHasOwnPage,
  categoryIsEmpty,
  categoryRedirect,
} from "@/lib/category-routing";
import { CategoryIntro } from "@/components/categories/category-intro";
import {
  getApprovedPackages,
  getApprovedTransports,
  getApprovedGuides,
  getApprovedCompanies,
  packageToListing,
  type TourCompanyRow,
  type TourGuideRow,
} from "@/lib/tour-companies";
import {
  getApprovedServices,
  getApprovedRentals,
  getApprovedProviders,
} from "@/lib/transport";
import {
  getPublicTeamMembers,
  type CompanyStaffGuide,
} from "@/lib/expeditions";
import { siteConfig } from "@/lib/site";

/* Twenty of the forty-one category slugs do nothing but redirect into
   /roadside, /events or /activities. Pre-rendering them spent build CPU
   producing pages whose entire job is to bounce — the same reasoning
   that already keeps them out of sitemap.xml, using the same helper so
   the two cannot disagree.

   dynamicParams stays on by default, so a slug that is not listed here
   still renders on demand: the redirect keeps working, it just is not
   built ahead of time. */
export function generateStaticParams() {
  return allCategories
    .filter((c) => categoryHasOwnPage(c.slug))
    .map((c) => ({ slug: c.slug }));
}

/* ISR window. Marketplace content changes when a provider lists or an
   admin approves — a few times a day, not every minute. At 60s every
   path regenerated up to 60 times an hour whether anything had changed
   or not, which was the main driver of Vercel Fluid Active CPU.

   This is ISR, not static: the first request after the window still
   serves instantly from cache and refreshes behind it, so nobody waits.
   The visible cost is that a newly approved listing can take this long
   to appear. */
export const revalidate = 600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) return { title: "Category not found" };
  /* "Hotels & Resorts" alone told a search engine nothing about where these
     are. The region belongs in the title — it is the whole point of the
     page. */
  const description = categoryDescription(category.name, category.tagline);

  /* A category with nothing in it is a dead end for a searcher and a drag on
     the whole site's quality. Keep it out of the index while it is empty —
     it comes back on its own as soon as somebody lists in it. Only the
     catch-all categories are ever eligible, and a failed count leaves the
     page indexed. */
  const empty = await categoryIsEmpty(slug, () =>
    cachedAllListings().catch(() => null)
  );

  return {
    title: categoryTitle(category.name),
    description,
    /* "More" is a catch-all with no topic of its own: never indexed. */
    robots: empty || slug === "more" ? { index: false, follow: true } : undefined,
    alternates: { canonical: `/categories/${slug}` },
    openGraph: {
      title: `${categoryTitle(category.name)} — Rego`,
      description,
      url: `/categories/${slug}`,
      type: "website",
      /* A page-level openGraph object replaces the layout's, image included —
         so without this line the share card had no picture at all. */
      images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: categoryTitle(category.name) }],
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const query = (Array.isArray(sp.location) ? sp.location[0] : sp.location) ?? "";
  /* Same rule the sitemap uses, so the two can never disagree about which
     of these URLs is a real page. */
  const redirectTo = categoryRedirect(slug);
  if (redirectTo) redirect(redirectTo);
  const category = getCategory(slug);
  if (!category) notFound();

  // Hotels and homestays are served live from the Supabase database.
  let dbHotels = null;
  if (category.slug === "hotels") {
    const hotels = await getHotels();
    if (hotels.length > 0) dbHotels = hotels;
  } else if (category.slug === "homestays") {
    const stays = await getHomestays();
    if (stays.length > 0) dbHotels = stays;
  } else if (category.slug === "hostels") {
    const stays = await getHostels();
    if (stays.length > 0) dbHotels = stays;
  } else if (category.slug === "tours") {
    const x = await getApprovedPackages();
    if (x.length > 0) dbHotels = x.map(packageToListing);
  }

  /* Tour guides render with their own filtered card grid — plus expedition
     company staff, who are mountain guides a traveller should find here.
     They keep their own card shape; see GuideCategoryView for why they are
     not converted into TourGuideRow. */
  let dbGuides: TourGuideRow[] | null = null;
  let staffGuides: CompanyStaffGuide[] = [];
  if (category.slug === "guides") {
    const [g, s] = await Promise.all([getApprovedGuides(), getPublicTeamMembers()]);
    staffGuides = s;
    /* The grid opens if EITHER source has rows. Before, an empty tour_guides
       table meant the whole view was skipped and expedition staff would have
       had nowhere to appear. */
    if (g.length > 0 || s.length > 0) dbGuides = g;
  }

  // Photographers & videographers render with their own filtered grid.
  let dbMedia: MediaProviderRow[] | null = null;
  if (category.slug === "photographers") {
    const m = await getApprovedMediaProviders();
    if (m.length > 0) dbMedia = m;
  }

  // Restaurants render with their own filtered grid + menu pages.
  let dbRestaurants: RestaurantRow[] | null = null;
  if (category.slug === "restaurants") {
    const x = await getApprovedRestaurants();
    if (x.length > 0) dbRestaurants = x;
  }

  // Tour companies render as their own card grid.
  let dbCompanies: TourCompanyRow[] | null = null;
  if (category.slug === "travel-companies") {
    const c = await getApprovedCompanies();
    if (c.length > 0) dbCompanies = c;
  }

  /* ------------------------------------------------------------------
     Transport and Vehicle Rental are two categories over one card view.

     Transport is somebody driving you: route services from dedicated
     providers, plus the vehicles a tour company runs. Vehicle Rental is
     the traveller driving themselves. They share TransportCardItem and
     the same grid because a vehicle card is a vehicle card — but they
     no longer share a page, a URL or a filter.

     `rentalsOnly` is the only difference between the two branches, so
     the two lists cannot drift apart as either side changes.
     ------------------------------------------------------------------ */
  let dbTransport: TransportCardItem[] | null = null;
  if (category.slug === "transport" || category.slug === "vehicle-rental") {
    const rentalsOnly = category.slug === "vehicle-rental";

    const [services, rentals, tourVehicles, providers, companies] =
      await Promise.all([
        rentalsOnly ? Promise.resolve([]) : getApprovedServices(),
        getApprovedRentals(),
        rentalsOnly ? Promise.resolve([]) : getApprovedTransports(),
        getApprovedProviders(),
        getApprovedCompanies(),
      ]);
    const providerVerified = new Map(providers.map((p) => [p.id, p.verified]));
    const companyVerified = new Map(companies.map((c) => [c.id, c.verified]));

    const items: TransportCardItem[] = [
      ...services.map((s) => ({
        id: s.id,
        title: s.title,
        listingType: "service" as const,
        vehicleType: s.vehicle_type || "Vehicle",
        seats: s.seats,
        price: s.price_per_day || s.price_per_trip || 0,
        unit: s.price_per_day ? "day" : "trip",
        location: s.location || s.route || "Gilgit Baltistan",
        provider: s.provider_name,
        verified: !!(s.provider_id && providerVerified.get(s.provider_id)),
        featured: s.featured,
        order: s.featured_order ?? null,
        rating: Number(s.rating),
        reviews: s.reviews,
        image: s.image || "",
        transmission: s.transmission,
        ac: s.ac,
        fuelType: s.fuel_type,
        luggage: s.luggage_capacity || s.luggage,
        driverIncluded: s.driver_included,
      })),
      ...tourVehicles.map((t) => ({
        id: t.id,
        title: t.name,
        listingType: "service" as const,
        vehicleType: t.vehicle_type || "Vehicle",
        seats: t.seats,
        price: t.price_per_day || t.price_per_trip || 0,
        unit: t.price_per_day ? "day" : "trip",
        location: t.location || "Gilgit Baltistan",
        provider: t.company_name,
        verified: !!(t.company_id && companyVerified.get(t.company_id)),
        featured: false,
        rating: Number(t.rating),
        reviews: t.reviews,
        image: t.image || "",
        transmission: t.transmission,
        ac: t.ac,
        fuelType: t.fuel_type,
        luggage: t.luggage_capacity,
        driverIncluded: t.driver_included,
      })),
      // Transport is driven-for-you, so rentals belong only to the other page.
      ...(rentalsOnly ? rentals : []).map((r) => ({
        id: r.id,
        title: r.title,
        listingType: "rental" as const,
        vehicleType: r.vehicle_type || "Vehicle",
        seats: r.seats,
        price: r.price_per_day,
        unit: "day",
        location: r.location || r.pickup_location || "Gilgit Baltistan",
        provider: r.provider_name,
        verified: !!(r.provider_id && providerVerified.get(r.provider_id)),
        featured: r.featured,
        order: r.featured_order ?? null,
        rating: Number(r.rating),
        reviews: r.reviews,
        image: r.image || "",
        transmission: r.transmission,
        ac: r.ac,
        fuelType: r.fuel_type,
        luggage: r.luggage_capacity,
        // Self-drive rentals: say so explicitly rather than leaving it blank.
        driverIncluded: false,
      })),
    ].sort((a, b) => Number(b.featured) - Number(a.featured));
    if (items.length > 0) dbTransport = items;
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen">
        {dbRestaurants ? (
          <RestaurantCategoryView
            restaurants={dbRestaurants}
            heading={category.name}
            subheading={category.tagline}
            query={query}
          />
        ) : dbMedia ? (
          <MediaCategoryView
            providers={dbMedia}
            heading={category.name}
            subheading={category.tagline}
            query={query}
          />
        ) : dbGuides ? (
          <GuideCategoryView
            guides={dbGuides}
            staff={staffGuides}
            heading={category.name}
            subheading={category.tagline}
            query={query}
          />
        ) : dbTransport ? (
          <TransportCategoryView
            items={dbTransport}
            heading={category.name}
            subheading={category.tagline}
            query={query}
          />
        ) : dbCompanies ? (
          <CompanyCategoryView
            companies={dbCompanies}
            heading={category.name}
            subheading={category.tagline}
            query={query}
          />
        ) : dbHotels ? (
          <HotelCategoryView
            hotels={dbHotels}
            heading={category.name}
            subheading={category.tagline}
            query={query}
          />
        ) : (
          <Suspense
            fallback={<ListingsSkeleton />}
          >
            <ListingsBrowser
              items={await cachedAllListings()}
              initialCategory={category.slug}
              initialLocation={query || undefined}
              heading={category.name}
              subheading={category.tagline}
            />
          </Suspense>
        )}

        {/* Written copy, under whichever grid was rendered above. Returns
            null for categories with nothing written yet. */}
        <CategoryIntro slug={category.slug} />
      </main>
      <Footer />
    </>
  );
}
