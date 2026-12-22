"use client";

import Link from "next/link";
import { WishlistHeart } from "@/components/ui/wishlist-heart";
import {
  Star, Clock, Users, CalendarDays, Car, Fuel, Gauge, Luggage,
} from "lucide-react";

import { type Listing, type ListingFact } from "@/lib/data";
import { useWishlist } from "@/lib/wishlist";
import { VerifiedName } from "@/components/ui/verified-name";
import { ListingBadges } from "@/components/ui/listing-badges";
import { tidyName, tidyPlace } from "@/lib/display-text";
import { cn, formatPrice, photo } from "@/lib/utils";

/** Icon names on ListingFact map to real icons here (they can't cross the
 *  server boundary as components). */
const FACT_ICONS: Record<ListingFact["icon"], typeof Clock> = {
  clock: Clock,
  users: Users,
  calendar: CalendarDays,
  car: Car,
  fuel: Fuel,
  gauge: Gauge,
  luggage: Luggage,
};

export function ListingCard({
  listing,
  hidePrice = false,
  hideFeatured = false,
  className,
}: {
  listing: Listing;
  hidePrice?: boolean;
  /** Rows made only of featured listings leave the label off: when every
      card carries it, it says nothing. */
  hideFeatured?: boolean;
  className?: string;
}) {
  const { isWished, toggle } = useWishlist();
  const wished = isWished(listing.id);
  return (
    <article
      className={cn("motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1", 
        /* Press feedback for the whole card (the link is an overlay, so the
           card reacts when that overlay is pressed). Restrained: 1.5%. */
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card transition-[box-shadow,transform] duration-base ease-out hover:shadow-premium [&:has(>a:active)]:scale-[0.985] [&:has(>a:active)]:duration-press motion-reduce:transform-none",
        className
      )}
    >
      <Link
        href={`/listings/${listing.id}`}
        className="absolute inset-0 z-10"
        aria-label={listing.title}
      />
      <div className="relative h-44 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo(listing.image, 500)}
          alt={`${tidyName(listing.title)}${listing.location ? ` in ${tidyPlace(listing.location)}` : ""}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3">
          {listing.featured && !hideFeatured && (
            <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-forest-700">
              Featured
            </span>
          )}
          <WishlistHeart
            saved={wished}
            onToggle={() => toggle(listing)}
            className="-m-1.5 ml-auto"
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-base font-semibold leading-snug text-forest">
          <VerifiedName name={tidyName(listing.title)} />
        </h3>

        {listing.provider && (
          <p className="mt-0.5 text-xs font-medium text-forest-600">
            by {listing.provider}
          </p>
        )}

        {/* Earned badges only. Featured already shows on the image,
            so it is not repeated here. */}
        <ListingBadges
          className="mt-1.5"
          rating={listing.rating}
          reviews={listing.reviews}
          createdAt={listing.createdAt}
        />

        {/* No real reviews yet: nothing at all — never an invented score, not a
            "No reviews yet" pill, and no empty row where one would have been. */}
        {listing.reviews > 0 && listing.rating > 0 && (
          <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-forest-800">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" />
            {listing.rating.toFixed(1)}
            <span className="font-normal text-muted-foreground">
              ({listing.reviews} {listing.reviews === 1 ? "review" : "reviews"})
            </span>
          </p>
        )}

        {/* At-a-glance facts — duration, group size, seats. Lets people
            compare two cards without opening either. Wraps rather than
            truncating, so it works down to the narrowest phone. */}
        {listing.facts && listing.facts.length > 0 && (
          <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {listing.facts.slice(0, 3).map((f, i) => {
              const Icon = FACT_ICONS[f.icon] ?? Clock;
              return (
                <li
                  key={i}
                  className="flex items-center gap-1 text-xs font-medium text-forest/80"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-forest-600" />
                  {f.label}
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-1 text-sm text-muted-foreground">{tidyPlace(listing.location)}</p>

        {/* Price and button sat on one row at every width. In a two-up grid on
            a phone the card is barely 150px wide, so a price like
            "PKR 3,000 / shoot" ate the row and pushed the button off the
            card's edge. Below sm they stack: price on its own line, then a
            full-width button — which also gives a thumb something reasonable
            to hit. From sm up the original side-by-side row is unchanged. */}
        <div className="mt-auto flex flex-col gap-2 pt-3 sm:flex-row sm:items-end sm:justify-between">
          {!hidePrice && listing.price > 0 && (
            <div className="flex flex-wrap items-baseline gap-x-1">
              <span className="whitespace-nowrap font-display text-base font-semibold tabular-nums text-forest-800 sm:text-lg">
                {formatPrice(listing.price)}
              </span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                / {listing.unit}
              </span>
            </div>
          )}
          <Link
            href={`/listings/${listing.id}`}
            aria-label={`View ${tidyName(listing.title)}`}
            /* sm:ml-auto keeps the button hard right on wider cards even when
               there is no price for justify-between to push against. */
            className="relative z-20 w-full shrink-0 rounded-lg bg-forest-50 px-3 py-2 text-center text-xs font-semibold text-forest-700 transition-colors hover:bg-forest-600 hover:text-white group-hover:bg-forest-600 group-hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 sm:ml-auto sm:w-auto sm:py-1.5"
          >
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
