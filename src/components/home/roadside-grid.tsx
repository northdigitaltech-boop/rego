/* Server component. Nothing here needs the browser — no state, no
   effects, no handlers. Reveal carries its own "use client" for the
   scroll fade, which a server parent may render. Marking this file
   client shipped its markup to the browser to be hydrated for nothing.
   See service-cards.tsx for the same reasoning at greater scale. */

import Link from "next/link";
import {
  MapPin,
  BadgeCheck,
  ShieldCheck,
  Clock,
  LifeBuoy,
  Wrench,
} from "lucide-react";

import { type RoadsideCard } from "@/lib/home-feed";
import { SectionHead } from "@/components/home/section-head";
import { Reveal } from "@/components/ui/reveal";
import { formatPrice } from "@/lib/utils";
import { Rating } from "@/components/ui/rating";

/** Homepage Roadside Assistance section — real approved provider cards. */
export function RoadsideProviderGrid({ items }: { items: RoadsideCard[] }) {
  if (!items || items.length === 0) return null;
  const shown = items.slice(0, 4);
  const cols = "lg:grid-cols-4";

  return (
    <section className="bg-forest-50/40 py-10 sm:py-12">
      <div className="container-px">
        <SectionHead
          title="Roadside assistance"
          sub="Verified help on the road, when you need it"
          href="/roadside"
          noun="providers"
        />

        <div className={`grid grid-cols-2 gap-3 sm:gap-5 ${cols}`}>
          {shown.map((p, i) => (
            <Reveal key={p.id} index={i}>
              <article
              className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1 group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft transition-shadow hover:shadow-premium"
              >
              <Link
              prefetch={false}
              href={`/roadside/provider/${p.id}`}
              className="absolute inset-0 z-10 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              aria-label={p.name}
              />
              <div className="relative h-40 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
              src={p.image}
              alt={p.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
              />
              <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3">
              {p.is247 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow">
              <ShieldCheck className="h-3 w-3" /> 24/7
              </span>
              ) : (
              <span />
              )}
              {p.verified && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[10px] font-bold text-forest-600 backdrop-blur">
              <BadgeCheck className="h-3 w-3 text-gold" /> Verified
              </span>
              )}
              </div>
              </div>

              <div className="flex flex-1 flex-col p-4">
              <h3 className="font-display text-base font-semibold leading-snug text-forest">
              {p.name}
              </h3>

              <div className="mt-1.5 flex items-center gap-1.5">
              <Rating value={p.rating} reviews={p.reviews} showCount className="text-xs" />
              <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" /> {p.location}
              </span>
              </div>

              {/* Service badges */}
              {p.services.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
              {p.services.slice(0, 2).map((s) => (
              <span
              key={s}
              className="inline-flex items-center gap-0.5 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-forest"
              >
              <Wrench className="h-2.5 w-2.5" /> {s}
              </span>
              ))}
              {p.services.length > 2 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              +{p.services.length - 2}
              </span>
              )}
              </div>
              )}

              <div className="mt-2 flex items-center justify-between">
              {p.responseTime && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> {p.responseTime}
              </span>
              )}
              {p.startingPrice > 0 && (
              <span className="ml-auto font-display text-sm font-bold text-forest">
              {formatPrice(p.startingPrice)}
              </span>
              )}
              </div>

              <span className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-forest-600 px-3 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-forest-700">
              <LifeBuoy className="h-4 w-4" /> Get Help
              </span>
              </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
