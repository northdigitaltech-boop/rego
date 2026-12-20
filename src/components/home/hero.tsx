"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  MapPin,
  Calendar,
  UserRound,
  CheckCircle2,
  MoreHorizontal,
  RotateCcw,
  PlaneTakeoff, Star, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SiteSearch } from "@/components/ui/site-search";
import { allResultsHref, rankItems } from "@/lib/site-search";
import { loadSearchIndex } from "@/lib/site-search-data";
import { HeroWeather } from "@/components/home/hero-weather";
import { searchTabs, type CategorySlug } from "@/lib/data";
import { cn } from "@/lib/utils";
import { DEFAULT_HERO, type HeroImage } from "@/lib/hero-image";
import {
  getSavedFilters,
  saveFilters,
  clearSavedFilters,
  addRecentSearch,
} from "@/lib/search-memory";
import { gaEvent } from "@/lib/ga-events";

const trustBadges = [
  /* Only claims the site can back: there is no price-match policy and no
     staffed 24/7 desk, so "Best Price Guarantee" and "24/7 Support" went. */
  "Verified Local Partners",
  "SECP-Registered Company",
  "Local Helpline",
];

// Maps each hero search tab to the category it should filter by.
const tabToCategory: Record<string, CategorySlug> = {
  Stays: "hotels",
  "Tour Packages": "tours",
  Transport: "transport",
  "Tour Guides": "guides",
  Homestays: "homestays",
  Photographers: "photographers",
  "Travel Companies": "travel-companies",
  "Drone Camera Pilot": "drone-pilots",
  Restaurants: "restaurants",
  Activities: "activities",
  "Visa & Travel Services": "visa",
};

/** How many service tabs appear before the Flights shortcut. */
const FLIGHTS_AFTER = 4;

// Extra services revealed by the "More" button (not shown as primary tabs).
const moreServices: { name: string; slug: CategorySlug }[] = [
  { name: "Drone Camera Pilot", slug: "drone-pilots" },
  { name: "Restaurants", slug: "restaurants" },
  { name: "Activities", slug: "activities" },
  { name: "Visa & Travel Services", slug: "visa" },
];

// Each tab shows only the fields relevant to that service.
type Dates = "range" | "single" | "none";
interface TabConfig {
  destLabel: string;
  destPlaceholder: string;
  dates: Dates;
  dateLabel: string;
  peopleLabel: string | null;
}
const tabConfig: Record<string, TabConfig> = {
  Stays: {
    destLabel: "Where are you going?",
    destPlaceholder: "Destination or hotel name",
    dates: "range",
    dateLabel: "Check-in",
    peopleLabel: "Guests",
  },
  Homestays: {
    destLabel: "Where are you going?",
    destPlaceholder: "Destination or homestay",
    dates: "range",
    dateLabel: "Check-in",
    peopleLabel: "Guests",
  },
  "Tour Packages": {
    destLabel: "Destination",
    destPlaceholder: "Where do you want to explore?",
    dates: "single",
    dateLabel: "Tour date",
    peopleLabel: "Persons",
  },
  Transport: {
    destLabel: "Pickup location",
    destPlaceholder: "City or area",
    dates: "single",
    dateLabel: "Pickup date",
    peopleLabel: "Passengers",
  },
  "Tour Guides": {
    destLabel: "Area",
    destPlaceholder: "Where do you need a guide?",
    dates: "single",
    dateLabel: "Date",
    peopleLabel: "Persons",
  },
  Photographers: {
    destLabel: "Shoot location",
    destPlaceholder: "City or venue",
    dates: "single",
    dateLabel: "Shoot date",
    peopleLabel: "People",
  },
};
// Generic fields for "More" services that aren't one of the primary tabs.
const GENERIC_CFG: TabConfig = {
  destLabel: "Where?",
  destPlaceholder: "City, area or name",
  dates: "single",
  dateLabel: "Date",
  peopleLabel: "People",
};

/**
 * @param image  The hero to paint. Defaults to the one that ships with the
 *   app, so this stays a drop-in for any caller that does not set one.
 */
export function Hero({ image }: { image?: HeroImage } = {}) {
  const hero = image ?? DEFAULT_HERO;
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState(searchTabs[0].name);
  const [destination, setDestination] = React.useState("");
  const [pickedHref, setPickedHref] = React.useState("");
  const [checkIn, setCheckIn] = React.useState("");
  const [checkOut, setCheckOut] = React.useState("");
  const [guests, setGuests] = React.useState(1);

  const [moreOpen, setMoreOpen] = React.useState(false);
  const [fieldError, setFieldError] = React.useState<
    null | { field: "dates"; message: string }
  >(null);
  const cfg = tabConfig[activeTab] ?? GENERIC_CFG;

  const today = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  /* Bring back what they searched last time — but only if it's still
     sensible (see getSavedFilters: past dates are dropped). */
  React.useEffect(() => {
    const saved = getSavedFilters();
    if (!saved) return;
    if (saved.service && (tabConfig[saved.service] || moreServices.some((m) => m.name === saved.service))) {
      setActiveTab(saved.service);
    }
    if (saved.destination) setDestination(saved.destination);
    if (saved.checkIn) setCheckIn(saved.checkIn);
    if (saved.checkOut) setCheckOut(saved.checkOut);
    if (saved.guests && saved.guests > 1) setGuests(saved.guests);
  }, []);

  const hasInput =
    destination.trim() !== "" || checkIn !== "" || checkOut !== "" || guests > 1;

  const resetSearch = () => {
    setDestination("");
    setPickedHref("");
    setCheckIn("");
    setCheckOut("");
    setGuests(1);
    setFieldError(null);
    clearSavedFilters();
  };

  const dateParams = () => {
    const p = new URLSearchParams();
    if (checkIn) p.set("checkin", checkIn);
    if (cfg.dates === "range" && checkOut) p.set("checkout", checkOut);
    if (cfg.peopleLabel && guests > 1) p.set("guests", String(guests));
    return p;
  };

  // Typing clears any previously picked target.
  const handleDestChange = (v: string) => {
    setDestination(v);
    setPickedHref("");
  };

  // Runs when the Search button is clicked, or Enter is pressed in the field.
  const handleSearch = async () => {
    // Validate beside the field rather than in a banner at the top.
    setFieldError(null);
    if (cfg.dates === "range" && checkIn && checkOut && checkOut <= checkIn) {
      setFieldError({
        field: "dates",
        message: "Check-out must be after check-in.",
      });
      return;
    }

    saveFilters({
      service: activeTab,
      destination: destination.trim() || undefined,
      checkIn: checkIn || undefined,
      checkOut: checkOut || undefined,
      guests,
    });
    if (destination.trim()) {
      addRecentSearch({ label: destination.trim(), service: activeTab });
    }
    /* Which tab was searched and whether a place was given — not what was typed. */
    gaEvent("search", { search_category: activeTab, has_destination: Boolean(destination.trim()) });

    const p = dateParams();
    const qs = p.toString();
    // Picked a specific suggestion → go straight to it.
    if (pickedHref) {
      router.push(
        qs ? `${pickedHref}${pickedHref.includes("?") ? "&" : "?"}${qs}` : pickedHref
      );
      return;
    }
    /* Free text that was not picked from the list. If it names a place
       ("skardu", "hunz") it is a destination and the search below filters the
       chosen service by it. If it does not ("hotel", "prado", a company's
       name) it is a search of everything, and the listings page runs it with
       the same matching as the suggestions — instead of looking for a place
       called "hotel" and finding nothing. */
    const typed = destination.trim();
    if (typed) {
      const top = rankItems(await loadSearchIndex(), typed)[0];
      if (!top || top.item.group !== "destination") {
        router.push(allResultsHref(typed));
        return;
      }
    }
    if (destination.trim()) p.set("location", destination.trim());
    const cat = tabToCategory[activeTab];
    // Send the search to the selected service's live category page, filtered by
    // the destination — so only that service at that place is shown.
    if (cat) {
      const all = p.toString();
      router.push(all ? `/categories/${cat}?${all}` : `/categories/${cat}`);
      return;
    }
    const all = p.toString();
    router.push(all ? `/listings?${all}` : "/listings");
  };

  return (
    <section className="relative isolate overflow-hidden">
      {/* Background — static & light on mobile; slow Ken Burns motion on
          desktop via cheap CSS (no JS animation on the critical path). */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="hero-kenburns relative h-full w-full">
          {/* LCP element. Deliberately a plain <img> instead of next/image:
              `/_next/image` transforms on demand, and that per-region
              cold-start was costing seconds on the first view. The built-in
              hero is a set of pre-sized WebP files served straight from the
              CDN; an admin-set one comes through Cloudinary already sized per
              breakpoint. Either way the browser gets a finished image. */}
          {/* <picture> so a phone can be given a different photograph, not a
              cropped one. The source is only rendered when a mobile hero has
              been set; without it the browser falls straight through to the
              <img> and behaves exactly as it did before. */}
          <picture>
            {hero.mobile && (
              <source
                media="(max-width: 640px)"
                srcSet={hero.mobile.srcSet}
                sizes="100vw"
              />
            )}
            <img
              src={hero.src}
              srcSet={hero.srcSet}
              /* Not 100vw. At 100vw a 375px phone at dpr2 asks for 750px and
                 the browser takes hero-1024 — 95 KB, on the one request that
                 decides LCP. At 70vw it takes hero-640 instead, 42 KB, for an
                 effective 1.2x pixel density.

                 That is a real trade and it is made deliberately: this photo
                 sits behind a dark green wash with white text over it, at the
                 back of the page. Nobody inspects it. Fifty kilobytes off the
                 critical path is worth more here than density no one can see.
                 Desktop is unchanged. */
              sizes="(max-width: 768px) 70vw, 100vw"
              alt={hero.alt}
              width={1536}
              height={1024}
              fetchPriority="high"
              loading="eager"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          </picture>
        </div>
        {/* Soft wash on the left only — keeps the headline readable while the
            photo stays clean and bright. */}
        <div className="absolute inset-0 bg-gradient-to-r from-forest-900/55 via-forest-900/15 to-transparent" />
      </div>

      <div className="container-px relative pb-12 pt-16 lg:pb-36 lg:pt-20">
        <div className="rise max-w-2xl">
          <p className="flex items-center gap-2 font-script text-3xl text-gold sm:text-4xl">
            Your complete
            {/* A gold star icon rather than the ⭐ emoji: emoji render
                differently on every platform and go blurry at this size,
                while this matches the gold stars used for ratings. */}
            <Star className="h-6 w-6 shrink-0 fill-gold text-gold sm:h-7 sm:w-7" />
          </p>
          {/* Sized down from 5xl/7xl — the previous headline was two words,
              this one is four, and at the old size it swallowed the hero.
              leading and tracking are loosened rather than tight: a long
              all-caps line set tight reads as a solid block, and the words
              stop being separable at a glance. */}
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.12] tracking-[0.01em] sm:text-6xl sm:leading-[1.08]">
            <span className="text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
              GILGIT BALTISTAN TOURISM MARKETPLACE
            </span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-white/85 sm:text-lg">
            Hotels, tours, transport, guides and homestays across Gilgit-Baltistan
            — booked in one place.
          </p>

          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-3">
            {trustBadges.map((badge) => (
              <span
                key={badge}
                className="flex items-center gap-2 text-sm font-medium text-white"
              >
                <CheckCircle2 className="h-5 w-5 text-gold" />
                {badge}
              </span>
            ))}
          </div>

          {/* ----------------------------------------------------------------
              The supply-side way in.

              Until now the only route for a provider was a "Become a Partner"
              link in the FOOTER — so a hotel owner in Skardu who heard about
              Rego landed here with no visible way to join.

              Deliberately quiet, and deliberately not gold. Gold is the
              Search button below, and this hero has one job: get a traveller
              into that box. Two gold buttons compete, and travellers
              outnumber providers by orders of magnitude — so this reads as
              an aside to the few people it is for, not a second headline.

              The question above it is what makes it work. "List your
              business" alone is a phrase a traveller skims past; naming the
              actual businesses is what makes a jeep owner stop.
              ---------------------------------------------------------------- */}
          <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-sm text-white/75">
              Own a hotel, jeep, guesthouse or tour company?
            </span>
            <Link
              /* Straight into partner signup, not the /partner brochure.
                 Someone who clicks this has already decided; ?role=partner
                 opens the form on the category picker rather than the
                 traveller fields. */
              href="/signup?role=partner"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition-colors hover:border-white hover:bg-white hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
            >
              List your business
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Live weather for key GB destinations */}
          <HeroWeather />
        </div>
      </div>

      {/* Search card — overlaps the hero on large screens, sits below it on mobile */}
      <div className="container-px relative mt-2 pb-12 lg:-mt-24 lg:pb-16">
        <div className="rise rise-delay rounded-3xl border border-white/60 bg-white/95 p-4 shadow-premium-lg backdrop-blur-xl sm:p-5">
          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pb-3">
            {/* Stays leads — it's what most people come for. Flights sits
                after the fourth service because it leaves Rego for its own
                search page, so it shouldn't be the first thing on offer. */}
            {searchTabs.map((tab, i) => {
              const Icon = tab.icon;
              const active = tab.name === activeTab;
              return (
                <React.Fragment key={tab.name}>
                  <button
                    onClick={() => setActiveTab(tab.name)}
                    aria-pressed={active}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600",
                      active
                        ? "bg-gradient-forest text-white shadow-soft"
                        : "text-forest/70 hover:bg-forest/5"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.name}
                  </button>

                  {i === FLIGHTS_AFTER - 1 && (
                    <button
                      onClick={() => router.push("/flights")}
                      className="flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-forest/70 transition-colors hover:bg-forest/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                    >
                      <PlaneTakeoff className="h-4 w-4" />
                      Flights
                    </button>
                  )}
                </React.Fragment>
              );
            })}
            {/* More — opens a dropdown overlay (doesn't push the layout) */}
            <div className="relative shrink-0">
              <button
                onClick={() => setMoreOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600",
                  moreServices.some((m) => m.name === activeTab)
                    ? "bg-gradient-forest text-white shadow-soft"
                    : "text-forest/70 hover:bg-forest/5"
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
                {moreServices.some((m) => m.name === activeTab) ? activeTab : "More"}
              </button>
              {moreOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMoreOpen(false)}
                  />
                  <div
                    role="menu"
                    className="rise-sm absolute right-0 top-full z-20 mt-1 min-w-[200px] rounded-xl border border-border bg-white p-1.5 shadow-premium-lg"
                  >
                    {moreServices.map((m) => (
                      <button
                        key={m.slug}
                        role="menuitem"
                        onClick={() => {
                          setActiveTab(m.name);
                          setMoreOpen(false);
                        }}
                        className={cn(
                          "block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600",
                          m.name === activeTab
                            ? "bg-forest-50 text-forest-600"
                            : "text-forest hover:bg-muted"
                        )}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Fields — adapt to the selected service */}
          <div className="flex flex-col gap-2 rounded-[1.75rem] border border-border bg-muted/30 p-2 lg:flex-row lg:items-stretch lg:rounded-full">
            {/* Destination */}
            <label className="group flex min-w-0 flex-[2] items-center gap-3 rounded-full px-5 py-3 transition-colors hover:bg-muted focus-within:bg-muted focus-within:ring-2 focus-within:ring-forest-600/40">
              <MapPin className="h-5 w-5 shrink-0 text-forest-600" />
              <span className="flex w-full flex-col">
                <span className="text-xs font-semibold text-forest">{cfg.destLabel}</span>
                <SiteSearch
                  service={activeTab}
                  value={destination}
                  onChange={handleDestChange}
                  onPick={setPickedHref}
                  onSubmit={handleSearch}
                  placeholder={cfg.destPlaceholder}
                  className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
              </span>
            </label>

            {/* Date(s) */}
            {cfg.dates !== "none" && (
              <label className="flex flex-1 items-center gap-3 rounded-full px-5 py-3 transition-colors hover:bg-muted focus-within:bg-muted focus-within:ring-2 focus-within:ring-forest-600/40">
                <Calendar className="h-5 w-5 shrink-0 text-forest-600" />
                <span className="flex w-full flex-col">
                  <span className="text-xs font-semibold text-forest">{cfg.dateLabel}</span>
                  <input
                    type="date"
                    value={checkIn}
                    min={today}
                    onChange={(e) => {
                      setCheckIn(e.target.value);
                      setFieldError(null);
                      // Keep the range coherent as they type.
                      if (checkOut && e.target.value && checkOut <= e.target.value) {
                        setCheckOut("");
                      }
                    }}
                    className="w-full bg-transparent text-sm text-foreground focus:outline-none"
                  />
                </span>
              </label>
            )}
            {cfg.dates === "range" && (
              <label
                className={cn(
                  "flex flex-1 items-center gap-3 rounded-full px-5 py-3 transition-colors hover:bg-muted focus-within:bg-muted focus-within:ring-2 focus-within:ring-forest-600/40",
                  fieldError?.field === "dates" && "ring-2 ring-red-400"
                )}
              >
                <Calendar className="h-5 w-5 shrink-0 text-forest-600" />
                <span className="flex w-full flex-col">
                  <span className="text-xs font-semibold text-forest">Check-out</span>
                  <input
                    type="date"
                    value={checkOut}
                    min={checkIn || today}
                    onChange={(e) => {
                      setCheckOut(e.target.value);
                      setFieldError(null);
                    }}
                    aria-invalid={fieldError?.field === "dates"}
                    className="w-full bg-transparent text-sm text-foreground focus:outline-none"
                  />
                  {/* Validation sits beside the field it belongs to. */}
                  {fieldError?.field === "dates" && (
                    <span role="alert" className="mt-0.5 text-[11px] font-semibold text-red-600">
                      {fieldError.message}
                    </span>
                  )}
                </span>
              </label>
            )}

            {/* People */}
            {cfg.peopleLabel && (
              <label className="flex flex-1 items-center gap-3 rounded-full px-5 py-3 transition-colors hover:bg-muted focus-within:bg-muted focus-within:ring-2 focus-within:ring-forest-600/40">
                <UserRound className="h-5 w-5 shrink-0 text-forest-600" />
                <span className="flex w-full flex-col">
                  <span className="text-xs font-semibold text-forest">{cfg.peopleLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    inputMode="numeric"
                    value={guests || ""}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      setGuests(Number.isNaN(v) ? 0 : Math.min(99, Math.max(0, v)));
                    }}
                    onBlur={() => setGuests((g) => (g < 1 ? 1 : g))}
                    placeholder={`Enter ${(cfg.peopleLabel ?? "guests").toLowerCase()}`}
                    className="w-full bg-transparent text-sm text-foreground focus:outline-none"
                  />
                </span>
              </label>
            )}

            <Button
              onClick={handleSearch}
              variant="gold"
              size="lg"
              className="h-auto min-h-[56px] shrink-0 gap-2 rounded-full bg-gradient-forest px-8 text-white"
            >
              <Search className="h-5 w-5" />
              Search
            </Button>
          </div>

          {/* Reset — only offered once there's something to clear. */}
          {hasInput && (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={resetSearch}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-forest"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear search
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
