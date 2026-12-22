import Link from "next/link";
import { SectionHead } from "@/components/home/section-head";
import { Reveal } from "@/components/ui/reveal";
import { getPlatformStats } from "@/lib/platform-stats";
import { getRentalCounts, rentalTypeSlug, type RentalType } from "@/lib/rentals";
import {
  Building2,
  Mountain,
  Tent,
  Car,
  Sailboat,
  Home,
  Camera,
  Backpack,
  Bike,
  Fuel,
  Truck,
  CalendarDays,
  Music,
  Sparkles,
  Flag,
  type LucideIcon,
} from "lucide-react";

interface Item {
  title: string;
  desc: string;
  href: string;
  icon: LucideIcon;
}

function CuratedRow({
  title,
  subtitle,
  items,
  viewAllHref,
  viewAllNoun,
  tinted,
}: {
  title: string;
  subtitle?: string;
  items: Item[];
  viewAllHref: string;
  viewAllNoun: string;
  tinted?: boolean;
}) {
  return (
    <section className={tinted ? "bg-forest-50/40 py-10 sm:py-12" : "bg-background py-10 sm:py-12"}>
      <div className="container-px">
        <SectionHead title={title} sub={subtitle} href={viewAllHref} noun={viewAllNoun} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <Link
                prefetch={false}
                key={it.title}
                href={it.href}
                className="group flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 transition-colors duration-200 hover:border-forest-300 hover:bg-forest-50/50 sm:flex-row sm:items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-600 sm:h-11 sm:w-11">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold leading-snug text-forest-800 sm:text-[15px]">{it.title}</h3>
                  <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{it.desc}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ActivitiesSection() {
  return (
    <CuratedRow
      title="Activities"
      subtitle="Adventures across Gilgit-Baltistan"
      viewAllHref="/activities"
      viewAllNoun="activities"
      items={[
        { title: "Trekking", desc: "Multi-day Karakoram treks", href: "/activities?category=trekking", icon: Mountain },
        { title: "Camping", desc: "Overnight camps under the stars", href: "/activities?category=camping", icon: Tent },
        { title: "Jeep Safari", desc: "4x4 to remote valleys", href: "/activities?category=jeep-safari", icon: Car },
        { title: "Boating", desc: "Rides on turquoise lakes", href: "/activities?category=boating", icon: Sailboat },
      ]}
    />
  );
}

/* ------------------------------------------------------------------
   Homepage Rentals row.

   Every tile used to point at a category page that was only roughly
   related — Camera Rental went to the photographers list, Camping Kit
   went to Transport — because there was nowhere better to send them.
   They now go to the matching /rentals filter.

   The four shown are the four with the most listings, so the row
   follows what providers have actually listed instead of a fixed
   guess. Counts are real or absent: a tile with nothing behind it
   says what it is and nothing more, rather than "0 listings" or an
   invented number.
   ------------------------------------------------------------------ */
const RENTAL_TILES: { type: RentalType; title: string; desc: string; icon: LucideIcon }[] = [
  { type: "jeep_4x4", title: "Jeep & 4x4", desc: "High-clearance vehicles for rough roads", icon: Car },
  { type: "car", title: "Car Rental", desc: "Self-drive and chauffeured cars", icon: Car },
  { type: "bike", title: "Bike Rental", desc: "Motorbikes for the valleys", icon: Bike },
  { type: "camera", title: "Camera Rental", desc: "Bodies, lenses and drones", icon: Camera },
  { type: "camping_equipment", title: "Camping Kit", desc: "Tents, bags and trekking gear", icon: Backpack },
  { type: "house", title: "House Rental", desc: "Whole homes and holiday lets", icon: Home },
  { type: "coworking_space", title: "Co-working Space", desc: "Desks, offices and meeting rooms", icon: Building2 },
];

/* A homepage section is shown only once it has at least this many live
   items (launch review: hide categories with 0–1 items). */
export const MIN_LIVE_ITEMS = 2;

export async function RentalsSection() {
  const counts = await getRentalCounts().catch(() => ({} as Record<string, number>));
  /* Not shown at all while there is (almost) nothing to rent — every tile
     led to an empty page. Shown again automatically from two live rentals. */
  const total = Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
  if (total < MIN_LIVE_ITEMS) return null;

  const ranked = [...RENTAL_TILES].sort(
    (a, b) => (counts[b.type] ?? 0) - (counts[a.type] ?? 0)
  );

  const items: Item[] = ranked.slice(0, 4).map((t) => {
    const n = counts[t.type] ?? 0;
    return {
      title: t.title,
      desc: n > 0 ? `${n} listing${n === 1 ? "" : "s"} · ${t.desc}` : t.desc,
      href: `/rentals?type=${rentalTypeSlug(t.type)}`,
      icon: t.icon,
    };
  });

  return (
    <CuratedRow
      title="Rentals"
      subtitle="Rent what you need for the trip"
      viewAllHref="/rentals"
      viewAllNoun="rentals"
      tinted
      items={items}
    />
  );
}

export function RoadsideSection() {
  return (
    <CuratedRow
      title="Roadside assistance"
      subtitle="Help on the road, when you need it"
      viewAllHref="/roadside"
      viewAllNoun="services"
      items={[
        { title: "Bike puncture", desc: "Bike tyres fixed on the spot", href: "/roadside/bike-puncture", icon: Bike },
        { title: "Car puncture", desc: "Tyre repair and replacement", href: "/roadside/car-puncture", icon: Car },
        { title: "Fuel delivery", desc: "Petrol or diesel brought to you", href: "/roadside/fuel-delivery", icon: Fuel },
        { title: "Vehicle recovery", desc: "Towing after a breakdown", href: "/roadside/vehicle-recovery", icon: Truck },
      ]}
    />
  );
}

export function EventsSection() {
  return (
    <CuratedRow
      title="Events & Festivals"
      subtitle="Experience GB's culture and celebrations."
      viewAllHref="/destinations"
      viewAllNoun="events"
      tinted
      items={[
        { title: "Shandur Polo Festival", desc: "The world's highest polo ground", href: "/destinations", icon: Flag },
        { title: "Silk Route Festival", desc: "Culture along the Karakoram", href: "/destinations", icon: Sparkles },
        { title: "Spring Blossom", desc: "Cherry & apricot blossoms", href: "/destinations", icon: CalendarDays },
        { title: "Local Music Nights", desc: "Traditional GB performances", href: "/destinations", icon: Music },
      ]}
    />
  );
}

export async function PlatformStats() {
  // Real, live counts from the database — auto-updates as providers register
  // and bookings happen. Stats at 0 are hidden; if everything is 0 the band
  // is hidden entirely (never show fake or empty numbers).
  const stats = (await getPlatformStats()).filter((s) => s.value > 0);
  if (stats.length === 0) return null;

  const cols =
    stats.length >= 4 ? "lg:grid-cols-4" : stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";

  return (
    <section className="bg-forest-800 py-10 text-white sm:py-12">
      <div className="container-px">
        <Reveal className={`grid grid-cols-2 gap-6 ${cols}`}>
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <p className="font-display text-3xl font-semibold tabular-nums text-gold sm:text-4xl">
                {s.value.toLocaleString("en-GB")}
              </p>
              <p className="mt-1 text-sm font-medium text-white/80">{s.label}</p>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
