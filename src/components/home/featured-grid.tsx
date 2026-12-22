/* NOT a client component — it has no state, no effects and no handlers.
   It was marked "use client" only because it imports three components that
   are, and that is not a reason: a server component may render client ones.

   The cost of the old marking: this file appears eight times on the
   homepage, and every one of those instances was a client boundary the
   browser had to hydrate before the page settled. The interactive parts —
   Reveal, ServiceCard, HotelCarousel — are still client components and still
   hydrate. The wrapper around them no longer needs to. */

import { HotelCarousel } from "@/components/home/hotel-carousel";
import { ServiceCard } from "@/components/home/service-cards";
/* From the neutral module, not service-cards — that one is "use client", and
   a server component cannot call a function exported from a client module. */
import {
  gridForVariant,
  type ServiceCardVariant,
} from "@/components/home/service-card-variants";
import { SectionHead } from "@/components/home/section-head";
import { type Listing } from "@/lib/data";
import { cn } from "@/lib/utils";

/** Presentational top-N grid. Data is fetched server-side and passed in. */
export function FeaturedGrid({
  title,
  subtitle,
  items,
  viewAllHref,
  viewAllNoun,
  hidePrice = false,
  carousel = false,
  alt = false,
  variant = "default",
}: {
  title: string;
  subtitle?: string;
  items: Listing[];
  viewAllHref: string;
  /** What "View all" shows: "hotels", "guides". */
  viewAllNoun: string;
  hidePrice?: boolean;
  /** Opt-in horizontal carousel (used for the Featured Hotels section). */
  carousel?: boolean;
  /** Soft off-white background for alternating section rhythm. */
  alt?: boolean;
  /** Per-service card style (person / brand / spec / journey / food). */
  variant?: ServiceCardVariant;
}) {
  if (!items || items.length === 0) return null;
  // Grid sections show at most 4 cards; the carousel slides through more.
  const shown = carousel ? items.slice(0, 12) : items.slice(0, 4);

  return (
    <section className={cn("py-10 sm:py-12", alt ? "bg-forest-50/40" : "bg-background")}>
      <div className="container-px">
        <SectionHead title={title} sub={subtitle} href={viewAllHref} noun={viewAllNoun} />
        {carousel ? (
          <HotelCarousel items={shown} hidePrice={hidePrice} label={title} />
        ) : (
          <div className={gridForVariant(variant, shown.length)}>
            {shown.map((l, i) => (
              <ServiceCard key={l.id} listing={l} index={i} hidePrice={hidePrice} variant={variant} hideFeatured />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
