/* ------------------------------------------------------------------
   NOT a client component, and that is the point.

   This file had "use client" at the top, so all five card variants —
   PersonCard, BrandCard, SpecCard, JourneyCard, FoodCard — were
   shipped to the browser and hydrated. The homepage renders 59 cards.
   None of this file needs the client: no state, no effects, no event
   handlers, nothing touching window or localStorage. It is markup.

   The two client pieces it renders stay client and are unaffected:
   Reveal (its scroll fade) and ListingCard (the wishlist heart) carry
   their own "use client". A server component rendering a client child
   is fine — only the reverse is not.

   Anything that genuinely needs interactivity belongs in its own small
   client component, the way ListingCard already does, rather than
   pulling the whole card system across the boundary with it.
   ------------------------------------------------------------------ */

import Link from "next/link";
import { Star, MapPin } from "lucide-react";

import { type Listing } from "@/lib/data";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { VerifiedName } from "@/components/ui/verified-name";
import { ListingCard } from "@/components/home/listing-card";
import { cardLabel, tidyName, tidyPlace } from "@/lib/display-text";
import { cn, formatPrice, photo } from "@/lib/utils";
import { Reveal } from "@/components/ui/reveal";

/* ============================================================
 * Per-service card styles. Same visual family (radius, shadows, palette),
 * different FORM per service so each homepage section has its own rhythm:
 *  - person   → tour guides (people, portrait-led)
 *  - brand    → travel companies (logo-led trust cards)
 *  - spec     → transport & rentals (compact spec rows)
 *  - journey  → tour packages (wide image itinerary cards)
 *  - food     → restaurants (image-forward tiles)
 * ============================================================ */

import { type ServiceCardVariant } from "@/components/home/service-card-variants";

/* Wrap used to compute a framer-motion delay from index. Reveal takes the
   same index and staggers with a CSS transition-delay instead. */
function Wrap({ index, children, className }: { index: number; children: React.ReactNode; className?: string }) {
  return (
    <Reveal index={index} className="h-full">
      <article
        className={cn(
          "motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1",
          "group relative h-full",
          className
        )}
      >
        {children}
      </article>
    </Reveal>
  );
}

function Rating({ rating, reviews, light = false }: { rating: number; reviews?: number; light?: boolean }) {
  // No real reviews yet → show "New" instead of an invented score.
  const hasReviews = (reviews ?? 0) > 0 && rating > 0;
  /* Nothing at all until there is a real review. "No reviews yet" on every
     card (34 times on the homepage) only advertised that nobody had rated
     anything. */
  if (!hasReviews) return null;
  return (
    <span className={cn("flex items-center gap-1 text-xs font-semibold", light ? "text-white" : "text-forest")}>
      <Star className="h-3.5 w-3.5 fill-gold text-gold" />
      {rating.toFixed(1)}
      {typeof reviews === "number" && (
        <span className={cn("font-normal", light ? "text-white/75" : "text-muted-foreground")}>({reviews})</span>
      )}
    </span>
  );
}

/* ---------- Tour guides — person card ---------- */
function PersonCard({ listing: l, index }: { listing: Listing; index: number }) {
  return (
    <Wrap index={index} className="flex flex-col items-center p-4 text-center sm:p-5 rounded-2xl border border-border/80 bg-card transition-shadow duration-200 hover:shadow-premium">
      <Link prefetch={false} href={`/listings/${l.id}`} className="absolute inset-0 z-10" aria-label={tidyName(l.title)} />
      <span className="grid h-24 w-24 place-items-center overflow-hidden rounded-full bg-forest-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(l.image, 300)} alt={tidyName(l.title)} loading="lazy" decoding="async" className="h-full w-full object-cover " />
      </span>
      <h3 className="mt-3 font-display text-base font-semibold leading-snug text-forest">
        <VerifiedName name={tidyName(l.title)} />
      </h3>
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /> {tidyPlace(l.location)}</p>
      <div className="mt-1.5"><Rating rating={l.rating} reviews={l.reviews} /></div>
      {l.price > 0 && (
        <p className="mt-auto pt-3 font-display text-base font-semibold tabular-nums text-forest-800">
          {formatPrice(l.price)} <span className="whitespace-nowrap text-xs font-normal text-muted-foreground">/ {l.unit}</span>
        </p>
      )}
    </Wrap>
  );
}

/* ---------- Travel companies — brand card ---------- */
function BrandCard({ listing: l, index }: { listing: Listing; index: number }) {
  return (
    <Wrap index={index} className="flex flex-col items-center p-4 text-center sm:p-5 rounded-2xl border border-border/80 bg-card transition-shadow duration-200 hover:shadow-premium">
      <Link prefetch={false} href={`/listings/${l.id}`} className="absolute inset-0 z-10" aria-label={tidyName(l.title)} />
      <span className="grid h-20 w-20 place-items-center overflow-hidden rounded-2xl border border-border bg-white p-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(l.image, 300)} alt={tidyName(l.title)} loading="lazy" decoding="async" className="h-full w-full rounded-xl object-cover " />
      </span>
      <h3 className="mt-3 font-display text-base font-semibold leading-snug text-forest">
        <VerifiedName name={tidyName(l.title)} />
      </h3>
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /> {tidyPlace(l.location)}</p>
      <div className="mt-1.5"><Rating rating={l.rating} reviews={l.reviews} /></div>
      <span className="mt-auto pt-3"><span className="inline-block rounded-lg bg-forest-50 px-3.5 py-1.5 text-xs font-semibold text-forest-700 transition-colors group-hover:bg-forest-600 group-hover:text-white">View profile</span></span>
    </Wrap>
  );
}

/* ---------- Transport — compact spec row ---------- */
function SpecCard({ listing: l, index, hidePrice }: { listing: Listing; index: number; hidePrice?: boolean }) {
  const label = cardLabel(l.categoryLabel);
  return (
    <Wrap index={index} className="flex items-stretch gap-4 p-3 sm:gap-5 rounded-2xl border border-border/80 bg-card transition-shadow duration-200 hover:shadow-premium">
      <Link prefetch={false} href={`/listings/${l.id}`} className="absolute inset-0 z-10" aria-label={tidyName(l.title)} />
      {/* Image is a flexible share of the card (never a fixed width), so the
          text column always has room and can't spill outside the card. */}
      <span className="h-32 w-[38%] max-w-[224px] shrink-0 overflow-hidden rounded-xl sm:h-40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(l.image, 500)} alt={tidyName(l.title)} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col py-1">
        {label && <p className="mb-1 truncate text-xs font-medium text-muted-foreground">{label}</p>}
        <h3 className="line-clamp-2 font-display text-base font-semibold text-forest sm:text-lg">
          <VerifiedName name={tidyName(l.title)} />
        </h3>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{tidyPlace(l.location)}</span>
        </p>
        <div className="mt-1.5"><Rating rating={l.rating} reviews={l.reviews} /></div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-2 pt-3">
          <span className="rounded-lg bg-forest-50 px-3.5 py-1.5 text-xs font-semibold text-forest-700 transition-colors group-hover:bg-forest-600 group-hover:text-white">
            View details
          </span>
          {!hidePrice && l.price > 0 && (
            <span className="whitespace-nowrap font-display text-base font-semibold tabular-nums text-forest-800 sm:text-lg">
              {formatPrice(l.price)} <span className="text-xs font-normal text-muted-foreground">/ {l.unit}</span>
            </span>
          )}
        </div>
      </div>
    </Wrap>
  );
}

/* ---------- Tour packages — wide journey card ---------- */
function JourneyCard({ listing: l, index, hidePrice }: { listing: Listing; index: number; hidePrice?: boolean }) {
  const label = cardLabel(l.categoryLabel);
  return (
    <Wrap index={index} className="overflow-hidden rounded-2xl bg-forest-900 transition-shadow duration-200 hover:shadow-premium-lg">
      <Link prefetch={false} href={`/listings/${l.id}`} className="absolute inset-0 z-10" aria-label={tidyName(l.title)} />
      <div className="relative h-56 sm:h-64">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(l.image, 800)} alt={tidyName(l.title)} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-900/85 via-forest-900/30 to-transparent" />
        {label && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-forest-700">
            {label}
          </span>
        )}
        {/* ------------------------------------------------------------
            This block is anchored to the BOTTOM of a fixed-height card,
            so anything it cannot fit grows upwards — out of the card,
            over the category badge and off the image.

            An unclamped title is all it takes: one provider pasted a
            whole itinerary into the title field and it rendered as
            twenty lines across the artwork. Clamping is the fix, but
            the badge is deliberately a sibling of the clamped text
            rather than inside it, or a long title would clip the
            verified mark away with the overflow.
            ------------------------------------------------------------ */}
        {/* Title on its own full-width line, place and price under it. Side by
            side, the price pill left a phone about 100px for the title and
            every tour read "5 Days Skardu…". */}
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
            <h3 className="flex items-start gap-1.5 font-display text-lg font-semibold leading-snug text-white">
              <span className="line-clamp-2">{tidyName(l.title)}</span>
              <VerifiedBadge className="mt-1 h-4 w-4" />
            </h3>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            {/* Wraps rather than squeezing the rating out of view when the
                place name is long — "SWAT VALLEY — KALAM & MALAM JABBA"
                is one line on a laptop and two on a phone. */}
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-white/85">
              <span className="flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tidyPlace(l.location)}</span>
              </span>
              <Rating rating={l.rating} reviews={l.reviews} light />
            </p>
            {!hidePrice && l.price > 0 && (
              <span className="shrink-0 font-display text-base font-semibold tabular-nums text-white">
                {formatPrice(l.price)} <span className="text-xs font-normal text-white/80">/ {l.unit}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </Wrap>
  );
}

/* ---------- Restaurants — image-forward food tile ---------- */
function FoodCard({ listing: l, index, hidePrice }: { listing: Listing; index: number; hidePrice?: boolean }) {
  return (
    <Wrap index={index} className="overflow-hidden rounded-2xl bg-forest-900 transition-shadow duration-200 hover:shadow-premium-lg">
      <Link prefetch={false} href={`/listings/${l.id}`} className="absolute inset-0 z-10" aria-label={tidyName(l.title)} />
      <div className="relative h-52 sm:h-60">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(l.image, 500)} alt={tidyName(l.title)} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-900/80 via-transparent to-transparent" />
        {!hidePrice && l.price > 0 && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold tabular-nums text-forest-800">
            {formatPrice(l.price)} / {l.unit}
          </span>
        )}
        {/* Same bottom-anchored overlay, same clamp — see JourneyCard above. */}
        <div className="absolute inset-x-0 bottom-0 p-4">
          <h3 className="flex items-start gap-1 font-display text-base font-semibold leading-snug text-white">
            <span className="line-clamp-2">{tidyName(l.title)}</span>
            <VerifiedBadge className="mt-0.5 h-4 w-4" />
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/85">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tidyPlace(l.location)}</span>
            </span>
            <Rating rating={l.rating} reviews={l.reviews} light />
          </p>
        </div>
      </div>
    </Wrap>
  );
}

/* ---------- Switcher ---------- */

/** The homepage picks a variant per section; browse pages pick per category. */
export function variantForCategory(category: Listing["category"]): ServiceCardVariant {
  if (category === "guides") return "person";
  if (category === "travel-companies") return "brand";
  // A rental is still a vehicle — same spec card, different category.
  if (category === "transport" || category === "vehicle-rental") return "spec";
  if (category === "tours") return "journey";
  if (category === "restaurants") return "food";
  return "default";
}

export function ServiceCard({
  listing,
  index = 0,
  hidePrice = false,
  variant,
  hideFeatured = false,
}: {
  listing: Listing;
  index?: number;
  hidePrice?: boolean;
  variant?: ServiceCardVariant;
  /** For rows where every card is featured — see ListingCard. */
  hideFeatured?: boolean;
}) {
  const v = variant ?? variantForCategory(listing.category);
  if (v === "person") return <PersonCard listing={listing} index={index} />;
  if (v === "brand") return <BrandCard listing={listing} index={index} />;
  if (v === "spec") return <SpecCard listing={listing} index={index} hidePrice={hidePrice} />;
  if (v === "journey") return <JourneyCard listing={listing} index={index} hidePrice={hidePrice} />;
  if (v === "food") return <FoodCard listing={listing} index={index} hidePrice={hidePrice} />;
  return <ListingCard listing={listing} hidePrice={hidePrice} hideFeatured={hideFeatured} className="h-full" />;
}

/* gridForVariant and ServiceCardVariant moved to ./service-card-variants,
   which has no "use client" — a server component cannot import a function
   from a client module. Re-exported here so existing imports keep working. */
export { gridForVariant, type ServiceCardVariant } from "@/components/home/service-card-variants";
