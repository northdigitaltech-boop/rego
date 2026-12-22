"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  MapPin,
  Calendar,
  UserRound,
  Check,
  MoreHorizontal,
  RotateCcw,
  PlaneTakeoff,
} from "lucide-react";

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
  "Verified local partners",
  "SECP-registered company",
  "Local helpline",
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

  /** Half-width fields on a phone (dates and people) for the chosen service. */
  const halfCells =
    (cfg.dates === "range" ? 2 : cfg.dates === "single" ? 1 : 0) + (cfg.peopleLabel ? 1 : 0);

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
    /* Pulled up under the sticky navbar so the photo runs behind it, instead
       of starting below a white strip. 5.25rem is a little more than the
       navbar's tallest state; the padding below gives the space back.
       No overflow-hidden here: the search suggestions open below the card and
       must be allowed past the edge of the section. The photo clips itself. */
    <section className="relative isolate z-10 -mt-[5.25rem]">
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
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-forest-900/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-900/80 via-forest-900/45 to-forest-900/5" />
      </div>

      <div className="container-px relative pb-6 pt-[7.75rem] sm:pb-8 sm:pt-[9rem] lg:pb-10 lg:pt-[10.5rem]">
        <div className="rise max-w-3xl">
          <h1 className="text-balance font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.01em] text-white sm:text-5xl lg:text-6xl lg:leading-[1.06] lg:tracking-[-0.02em]">
            Gilgit Baltistan tourism marketplace
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            Hotels, tours, transport, guides and homestays across{" "}
            <span className="whitespace-nowrap">Gilgit-Baltistan</span>, booked in one place
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 sm:mt-5">
            {trustBadges.map((badge) => (
              <li key={badge} className="flex items-center gap-1.5 text-[13px] font-medium text-white/85 sm:text-sm">
                <Check className="h-4 w-4 text-gold" strokeWidth={2.25} />
                {badge}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="container-px relative z-10 pb-5 sm:pb-6">
        <div data-keep-clear className="rise rise-delay rounded-2xl bg-white p-3 shadow-premium-lg sm:p-4">
          {/* Tabs */}
          {/* One row at every width. The services scroll sideways when they do
              not fit; "More" stays outside the scroller so it is always in
              reach — and so its menu is not clipped by the scroll box. */}
          <div className="flex items-center gap-1 pb-3">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)]">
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
                      "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600",
                      active
                        ? "bg-forest-50 text-forest-700"
                        : "text-forest-800/70 hover:bg-forest-50/60 hover:text-forest-800"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.name}
                  </button>

                  {i === FLIGHTS_AFTER - 1 && (
                    <button
                      onClick={() => router.push("/flights")}
                      className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-forest-800/70 transition-colors hover:bg-forest-50/60 hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                    >
                      <PlaneTakeoff className="h-4 w-4" />
                      Flights
                    </button>
                  )}
                </React.Fragment>
              );
            })}
            </div>
            {/* More — opens a dropdown overlay (doesn't push the layout) */}
            <div className="relative shrink-0">
              <button
                onClick={() => setMoreOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600",
                  moreServices.some((m) => m.name === activeTab)
                    ? "bg-forest-50 text-forest-700"
                    : "text-forest-800/70 hover:bg-forest-50/60 hover:text-forest-800"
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
          <div className="grid grid-cols-2 gap-2 lg:flex lg:items-stretch lg:gap-0 lg:rounded-xl lg:border lg:border-border lg:p-1.5">
            {/* Destination */}
            <label className="group col-span-2 flex min-w-0 items-center gap-3 lg:flex-[2] rounded-xl border border-border px-3 py-2.5 transition-colors focus-within:border-forest-600 focus-within:ring-1 focus-within:ring-forest-600 hover:border-forest-300 lg:rounded-lg lg:border-transparent lg:px-4 lg:hover:border-transparent lg:hover:bg-muted/60">
              <MapPin className="h-5 w-5 shrink-0 text-forest-600" strokeWidth={1.75} />
              <span className="flex w-full min-w-0 flex-col">
                <span className="text-xs font-semibold text-forest-800">{cfg.destLabel}</span>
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
              <label className="flex min-w-0 items-center gap-3 lg:flex-1 rounded-xl border border-border px-3 py-2.5 transition-colors focus-within:border-forest-600 focus-within:ring-1 focus-within:ring-forest-600 hover:border-forest-300 lg:rounded-lg lg:border-transparent lg:px-4 lg:hover:border-transparent lg:hover:bg-muted/60">
                <Calendar className="hidden h-5 w-5 shrink-0 text-forest-600 sm:block" strokeWidth={1.75} />
                <span className="flex w-full min-w-0 flex-col">
                  <span className="text-xs font-semibold text-forest-800">{cfg.dateLabel}</span>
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
                    className={cn("w-full min-w-0 bg-transparent text-sm focus:outline-none", checkIn ? "text-foreground" : "text-muted-foreground")}
                  />
                </span>
              </label>
            )}
            {cfg.dates === "range" && (
              <label
                className={cn(
                  "flex min-w-0 items-center gap-3 lg:flex-1 rounded-xl border border-border px-3 py-2.5 transition-colors focus-within:border-forest-600 focus-within:ring-1 focus-within:ring-forest-600 hover:border-forest-300 lg:rounded-lg lg:border-transparent lg:px-4 lg:hover:border-transparent lg:hover:bg-muted/60",
                  fieldError?.field === "dates" && "ring-2 ring-red-400"
                )}
              >
                <Calendar className="hidden h-5 w-5 shrink-0 text-forest-600 sm:block" strokeWidth={1.75} />
                <span className="flex w-full min-w-0 flex-col">
                  <span className="text-xs font-semibold text-forest-800">Check-out</span>
                  <input
                    type="date"
                    value={checkOut}
                    min={checkIn || today}
                    onChange={(e) => {
                      setCheckOut(e.target.value);
                      setFieldError(null);
                    }}
                    aria-invalid={fieldError?.field === "dates"}
                    className={cn("w-full min-w-0 bg-transparent text-sm focus:outline-none", checkOut ? "text-foreground" : "text-muted-foreground")}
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
              <label className="flex min-w-0 items-center gap-3 lg:flex-1 rounded-xl border border-border px-3 py-2.5 transition-colors focus-within:border-forest-600 focus-within:ring-1 focus-within:ring-forest-600 hover:border-forest-300 lg:rounded-lg lg:border-transparent lg:px-4 lg:hover:border-transparent lg:hover:bg-muted/60">
                <UserRound className="hidden h-5 w-5 shrink-0 text-forest-600 sm:block" strokeWidth={1.75} />
                <span className="flex w-full min-w-0 flex-col">
                  <span className="text-xs font-semibold text-forest-800">{cfg.peopleLabel}</span>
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
              size="lg"
              className={cn(
                "h-auto min-h-[56px] shrink-0 gap-2 rounded-xl bg-forest-600 px-8 text-white shadow-none hover:bg-forest-700 lg:rounded-lg",
                /* Takes the free half of the last row, or the whole row when
                   the fields above already filled theirs. */
                halfCells % 2 === 0 && "col-span-2"
              )}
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

      {/* Under the search, on the photo: the weather in seven valleys, and the
          way in for providers. The provider link is quiet on purpose — this
          screen has one job, getting a traveller into the search box — but it
          names the actual businesses, because that is what makes a jeep owner
          stop. It goes straight to partner signup: someone who clicks it has
          already decided. */}
      <div className="container-px relative flex flex-col gap-3 pb-8 lg:pb-12 min-[1400px]:flex-row min-[1400px]:items-center min-[1400px]:justify-between">
        <HeroWeather />
        <p className="shrink-0 text-[13px] text-white/80">
          Own a hotel, jeep or tour company?{" "}
          <Link
            href="/signup?role=partner"
            className="whitespace-nowrap rounded font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            List your business
          </Link>
        </p>
      </div>
    </section>
  );
}
