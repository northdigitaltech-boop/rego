import Link from "next/link";

import type { Destination } from "@/lib/data";
import { tidyPlace } from "@/lib/display-text";
import { cn, photo } from "@/lib/utils";
import { SectionHead } from "@/components/home/section-head";
import { Reveal } from "@/components/ui/reveal";

/* The list now arrives from the server (app/page.tsx calls getDestinations()).
   It used to start from the built-in list and swap in the real one after
   hydration — so the HTML a search engine read carried the built-in list:
   links to /destinations/hunza, /naran, /deosai (all 404) and invented
   "120+ Stays" counts. Now the first HTML is the real list. */
export function Destinations({ initial }: { initial: Destination[] }) {
  const destinations = initial;
  if (destinations.length === 0) return null;

  /* Five tiles: the first leads at double size, so the row has a shape
     instead of four equal boxes. With fewer than five the lead tile would
     leave a hole, so it falls back to an even row. */
  const lead = destinations.length >= 5;
  const shown = destinations.slice(0, lead ? 5 : 4);

  return (
    <section id="destinations" className="bg-background py-10 sm:py-12">
      <div className="container-px">
        <SectionHead title="Popular destinations" href="/destinations" noun="destinations" />

        <div className="grid auto-rows-[9.5rem] grid-cols-2 gap-3 sm:auto-rows-[11rem] sm:gap-4 lg:grid-cols-4">
          {shown.map((d, i) => {
            const big = lead && i === 0;
            return (
              <Reveal
                key={d.slug}
                index={i}
                className={cn(big && "col-span-2 row-span-1 sm:row-span-2")}
              >
                <Link
                  prefetch={false}
                  href={`/destinations/${d.slug}`}
                  className="group relative block h-full overflow-hidden rounded-2xl bg-forest-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo(d.image, big ? 1000 : 500)}
                    alt={`${tidyPlace(d.name)}, Gilgit-Baltistan`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-forest-900/85 via-forest-900/15 to-transparent" />
                  <div className={cn("absolute inset-x-0 bottom-0 p-4", big && "sm:p-6")}>
                    {/* Clamped: the text is anchored to the bottom, so a long
                        name would otherwise grow upward out of the tile. */}
                    <h3
                      className={cn(
                        "line-clamp-2 font-display text-base font-semibold leading-snug text-white sm:text-lg",
                        big && "text-xl sm:text-3xl"
                      )}
                    >
                      {tidyPlace(d.name)}
                    </h3>
                    {d.stays && <p className="mt-0.5 text-xs font-medium text-white/80 sm:text-[13px]">{d.stays}</p>}
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
