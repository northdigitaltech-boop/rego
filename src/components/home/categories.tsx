/* Server component. Nothing here needs the browser — no state, no
   effects, no handlers. Reveal carries its own "use client" for the
   scroll fade, which a server parent may render. Marking this file
   client shipped its markup to the browser to be hydrated for nothing.
   See service-cards.tsx for the same reasoning at greater scale. */

import Link from "next/link";
import { KeyRound, type LucideIcon } from "lucide-react";

import { categories } from "@/lib/data";
import { SectionHead } from "@/components/home/section-head";
import { Reveal } from "@/components/ui/reveal";

const bySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));

/* One plain line per tile, about what is behind it. */
const NOTES: Record<string, string> = {
  hotels: "Rooms by the night",
  homestays: "Stay with a local family",
  tours: "Trips run by local operators",
  transport: "Jeeps and cars with a driver",
  "travel-companies": "Operators who plan it all",
  guides: "Guides by the day",
  restaurants: "Places to eat on the way",
};

const TOP8: { name: string; note: string; href: string; Icon: LucideIcon }[] = [
  /* "Rentals" used to be a hand-written eighth tile pointing at the
     transport page, because there was nowhere else for it to go. It has
     its own category now, so it comes from the same list as the rest —
     one less place for the label and the destination to disagree. The
     key icon is kept: it reads as "rent" better than a car does next to
     Transport's bus. */
  ...["hotels", "homestays", "tours", "transport", "travel-companies", "guides", "restaurants"]
    .map((s) => bySlug[s])
    .filter(Boolean)
    .map((c) => ({ name: c.name, note: NOTES[c.slug] ?? "", href: `/categories/${c.slug}`, Icon: c.icon as LucideIcon })),
  ...(bySlug["vehicle-rental"]
    ? [
        {
          name: bySlug["vehicle-rental"].name,
          note: "By the hour, day or month",
          href: "/rentals",
          Icon: KeyRound,
        },
      ]
    : []),
];

export function Categories() {
  return (
    <section id="categories" className="bg-background pb-10 pt-2 sm:pb-12">
      <div className="container-px">
        <SectionHead title="Browse by service" href="/listings" noun="services" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {TOP8.map((cat, i) => {
            const Icon = cat.Icon;
            return (
              /* Icon and name on one line, so the tile is as tall as its
                 content instead of a box with a small label in the middle. */
              <Reveal key={cat.name} index={i}>
                <Link
                  prefetch={false}
                  href={cat.href}
                  className="group flex h-full items-center gap-2.5 rounded-2xl border border-border/80 bg-card p-2.5 transition-colors duration-200 hover:border-forest-300 hover:bg-forest-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 sm:gap-3 sm:p-4"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-600 sm:h-11 sm:w-11">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold leading-snug text-forest-800 sm:text-[15px]">{cat.name}</span>
                    <span className="mt-0.5 hidden text-xs leading-snug text-muted-foreground sm:block">{cat.note}</span>
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
