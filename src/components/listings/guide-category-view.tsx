"use client";

import * as React from "react";
import Link from "next/link";
import {
  Star,
  Heart,
  MapPin,
  BadgeCheck,
  Languages,
  Award,
  Briefcase,
  Mountain,
  SlidersHorizontal,
  Search,
  X,
} from "lucide-react";

import { useWishlist } from "@/lib/wishlist";
import { SortBar, sortItems, type SortId } from "@/components/listings/sort-bar";
import { type Listing } from "@/lib/data";
import { type TourGuideRow } from "@/lib/tour-companies";
import { type CompanyStaffGuide } from "@/lib/expeditions";
import { cn, formatPrice, photo } from "@/lib/utils";
import { Rating } from "@/components/ui/rating";
import { ListingBadges } from "@/components/ui/listing-badges";

const WHATSAPP_FALLBACK = "923001234567";

/* ============================================================
 * Expedition company staff appear in this grid alongside listed
 * guides, because a traveller looking for a mountain guide should
 * find them here.
 *
 * They are NOT turned into TourGuideRow. Staff have no rate, no
 * rating and no listing page, so a converted row would have to
 * invent "from PKR 0 / day" and a Book Now button pointing at a
 * page that does not exist. They get their own card in the same
 * grid: real fields only, and the link goes to the company that
 * employs them, where the quote form is.
 *
 * Filters that cannot apply to them — price, rating — remove them
 * when actively used, rather than silently keeping them in a
 * filtered list they do not satisfy.
 * ============================================================ */

export function GuideCategoryView({
  guides,
  staff = [],
  heading,
  subheading,
  query = "",
}: {
  guides: TourGuideRow[];
  staff?: CompanyStaffGuide[];
  heading: string;
  subheading: string;
  query?: string;
}) {
  const [type, setType] = React.useState("all");
  const [language, setLanguage] = React.useState("all");
  const [location, setLocation] = React.useState("all");
  const [maxPrice, setMaxPrice] = React.useState("all");
  const [minRating, setMinRating] = React.useState("all");
  const [minExp, setMinExp] = React.useState("all");
  const [link, setLink] = React.useState<"all" | "company" | "independent">("all");
  const [verifiedOnly, setVerifiedOnly] = React.useState(false);
  const [availableOnly, setAvailableOnly] = React.useState(false);
  const [sort, setSort] = React.useState<SortId>("featured");
  const [q, setQ] = React.useState(query);
  const needle = q.trim().toLowerCase();

  const typeOf = (g: TourGuideRow) => g.guide_type || g.specialization || "Guide";

  const types = Array.from(new Set(guides.map(typeOf))).sort();
  const languages = Array.from(
    new Set(guides.flatMap((g) => g.languages ?? []))
  ).sort();
  const locations = Array.from(
    new Set(guides.map((g) => g.location || g.city).filter(Boolean) as string[])
  ).sort();

  const shown = guides.filter((g) => {
    if (type !== "all" && typeOf(g) !== type) return false;
    if (language !== "all" && !(g.languages ?? []).includes(language)) return false;
    if (location !== "all" && (g.location || g.city) !== location) return false;
    if (maxPrice !== "all" && g.price_per_day > Number(maxPrice)) return false;
    if (minRating !== "all" && Number(g.rating) < Number(minRating)) return false;
    if (minExp !== "all" && (g.experience_years ?? 0) < Number(minExp)) return false;
    if (link === "company" && !g.company_id) return false;
    if (link === "independent" && g.company_id) return false;
    if (verifiedOnly && !g.verified) return false;
    if (availableOnly && g.availability_status !== "available") return false;
    if (
      needle &&
      ![g.name, g.location ?? "", g.city ?? "", (g.areas ?? []).join(" "), g.company_name ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    )
      return false;
    return true;
  });
  const sorted = sortItems(shown, sort, (g) => ({
    price: g.price_per_day,
    rating: Number(g.rating),
    reviews: g.reviews,
    featured: g.featured,
    order: g.featured_order,
  }));

  /* Staff are filtered on the fields they actually have. A price or rating
     filter excludes them outright — they have neither, and pretending a
     missing rate is 0 would put them at the top of "cheapest first". */
  const shownStaff =
    maxPrice !== "all" || minRating !== "all" || availableOnly
      ? []
      : staff.filter((s) => {
          if (type !== "all" && (s.role || "Guide") !== type) return false;
          if (language !== "all") return false; // languages are not recorded for staff
          if (location !== "all" && s.company_city !== location) return false;
          if (minExp !== "all" && (s.years_experience ?? 0) < Number(minExp)) return false;
          if (link === "independent") return false; // they work for a company
          if (verifiedOnly && !s.company_verified) return false;
          if (
            needle &&
            ![s.name, s.role ?? "", s.company_name, s.company_city ?? "", (s.peaks_summited ?? []).join(" ")]
              .join(" ")
              .toLowerCase()
              .includes(needle)
          )
            return false;
          return true;
        });

  const total = shown.length + shownStaff.length;

  return (
    <div className="bg-background">
      <div className="border-b border-border bg-forest-50/50">
        <div className="container-px py-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold text-forest sm:text-4xl">{heading}</h1>
          </div>
          <p className="mt-2 text-muted-foreground">{subheading}</p>
          <div className="mt-4 flex max-w-md items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 shadow-premium">
            <Search className="h-5 w-5 text-forest-600" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${heading.toLowerCase()} by name, area or company…`}
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {q && (
              <button onClick={() => setQ("")} aria-label="Clear" className="text-muted-foreground hover:text-forest">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="container-px py-8">
        {/* Filters */}
        <div className="mb-6 rounded-3xl border border-border/70 bg-card p-5 shadow-premium">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-forest">
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Select label="Guide type" value={type} onChange={setType} options={[["all", "All types"], ...types.map((t) => [t, t] as [string, string])]} />
            <Select label="Language" value={language} onChange={setLanguage} options={[["all", "Any language"], ...languages.map((l) => [l, l] as [string, string])]} />
            <Select label="Location" value={location} onChange={setLocation} options={[["all", "Anywhere"], ...locations.map((l) => [l, l] as [string, string])]} />
            <Select label="Max price / day" value={maxPrice} onChange={setMaxPrice} options={[["all", "Any price"], ["5000", "Up to 5,000"], ["10000", "Up to 10,000"], ["20000", "Up to 20,000"], ["50000", "Up to 50,000"]]} />
            {/* Hidden until there are real reviews to filter on. */ guides.some((x) => Number(x.reviews) > 0) && (<Select label="Min rating" value={minRating} onChange={setMinRating} options={[["all", "Any"], ["3", "3★+"], ["4", "4★+"], ["4.5", "4.5★+"]]} />)}
            <Select label="Min experience" value={minExp} onChange={setMinExp} options={[["all", "Any"], ["1", "1+ yrs"], ["3", "3+ yrs"], ["5", "5+ yrs"], ["10", "10+ yrs"]]} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {([["all", "All guides"], ["company", "Company guides"], ["independent", "Independent guides"]] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setLink(id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                  link === id ? "bg-gradient-forest text-white shadow-soft" : "border border-border bg-card text-forest hover:bg-muted"
                )}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => setVerifiedOnly((v) => !v)}
              className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all", verifiedOnly ? "bg-gradient-forest text-white shadow-soft" : "border border-border bg-card text-forest hover:bg-muted")}
            >
              <BadgeCheck className="h-3.5 w-3.5" /> Verified
            </button>
            <button
              onClick={() => setAvailableOnly((v) => !v)}
              className={cn("rounded-full px-3 py-1.5 text-xs font-semibold transition-all", availableOnly ? "bg-gradient-forest text-white shadow-soft" : "border border-border bg-card text-forest hover:bg-muted")}
            >
              Available now
            </button>
            <span className="ml-auto text-xs text-muted-foreground">{total} guide{total === 1 ? "" : "s"}</span>
          </div>
          <SortBar value={sort} onChange={setSort} className="mt-3" />
        </div>

        {total === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-muted/40 py-20 text-center text-muted-foreground">
            No guides match your filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sorted.map((g) => (
              <GuideCard key={g.id} guide={g} typeLabel={typeOf(g)} />
            ))}
            {shownStaff.map((s) => (
              <StaffGuideCard key={`staff:${s.id}`} staff={s} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="auth-input">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

/* Same grid, different card. No price, no rating, no wishlist and no Book
   Now — staff have none of those, and a card that showed them would be
   making them up. The one action is opening the company, which is where an
   enquiry can actually be sent. */
function StaffGuideCard({ staff }: { staff: CompanyStaffGuide }) {
  /* Their own profile page, so this card behaves like every other card in
     the grid — View Profile and Book Now, not a single odd button. */
  const href = `/expeditions/staff/${staff.id}`;
  return (
    <article className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-2 group relative flex flex-col overflow-hidden rounded-3xl border border-border/70 bg-card shadow-premium transition-shadow hover:shadow-premium-lg">
      <Link prefetch={false} href={href} className="absolute inset-0 z-10" aria-label={staff.name} />
      <div className="relative h-48 overflow-hidden bg-muted">
        {staff.photo ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={photo(staff.photo)}
            alt={staff.name}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
          />
        ) : (
          <span className="grid h-full w-full place-items-center">
            <Mountain className="h-10 w-10 text-forest-600/40" />
          </span>
        )}
        <div className="absolute inset-x-0 top-0 z-20 p-3">
          <span className="rounded-full bg-gradient-forest px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-soft">
            {staff.role || "Expedition staff"}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1.5">
          <h3 className="font-display text-base font-semibold leading-snug text-forest">
            {staff.name}
          </h3>
          {staff.company_verified && (
            <BadgeCheck className="h-4 w-4 shrink-0 text-forest-600" />
          )}
        </div>

        <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-forest-600">
          <Briefcase className="h-3.5 w-3.5" /> {staff.company_name}
        </p>

        {staff.years_experience != null && (
          <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Award className="h-3.5 w-3.5" /> {staff.years_experience} yrs experience
          </p>
        )}

        {staff.peaks_summited && staff.peaks_summited.length > 0 && (
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            Summits: {staff.peaks_summited.join(", ")}
          </p>
        )}

        {staff.company_city && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" /> {staff.company_city}
          </p>
        )}

        {/* mt-auto so the buttons sit on the baseline the other cards use —
            those have a price block above them and this one does not, and
            without it this card's buttons floated higher than its neighbours. */}
        <p className="mt-3 text-xs text-muted-foreground">
          Works with {staff.company_name} — enquiries go through the company.
        </p>

        <div className="relative z-20 mt-auto flex gap-2 pt-3">
          <Link
            prefetch={false}
            href={href}
            className="flex-1 rounded-xl border border-border px-3 py-2 text-center text-xs font-semibold text-forest transition-colors hover:bg-muted"
          >
            View Profile
          </Link>
          <Link
            prefetch={false}
            href={`${href}#book`}
            className="flex-1 rounded-xl bg-gradient-forest px-3 py-2 text-center text-xs font-semibold text-white shadow-soft transition-transform hover:-translate-y-0.5"
          >
            Book Now
          </Link>
        </div>
      </div>
    </article>
  );
}

function GuideCard({ guide, typeLabel }: { guide: TourGuideRow; typeLabel: string }) {
  const { isWished, toggle } = useWishlist();
  const wished = isWished(guide.id);

  const wishItem: Listing = {
    id: guide.id,
    title: guide.name,
    category: "guides",
    categoryLabel: `${typeLabel} Guide`,
    location: guide.location || guide.city || "Gilgit Baltistan",
    price: guide.price_per_day,
    unit: "day",
    rating: Number(guide.rating),
    reviews: guide.reviews,
    image: guide.image || "",
    provider: guide.company_name ?? undefined,
  };

  return (
    <article
      className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-2 group relative flex flex-col overflow-hidden rounded-3xl border border-border/70 bg-card shadow-premium transition-shadow hover:shadow-premium-lg"
    >
      <Link prefetch={false} href={`/listings/${guide.id}`} className="absolute inset-0 z-10" aria-label={guide.name} />
      <div className="relative h-48 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(guide.image || "")} alt={guide.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
        <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3">
          <span className="rounded-full bg-gradient-forest px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-soft">
            {typeLabel}
          </span>
          <button
            aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}
            onClick={(e) => { e.preventDefault(); toggle(wishItem); }}
            className={cn("grid h-8 w-8 place-items-center rounded-full bg-white/90 backdrop-blur transition-colors hover:bg-white", wished ? "text-red-500" : "text-forest hover:text-red-500")}
          >
            <Heart className={cn("h-4 w-4", wished && "fill-red-500")} />
          </button>
        </div>
        {guide.featured && (
          <span className="absolute bottom-3 left-3 z-20 rounded-full bg-gradient-gold px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-forest-900 shadow-gold-glow">
            Featured
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1.5">
          <h3 className="font-display text-base font-semibold leading-snug text-forest">{guide.name}</h3>
          {guide.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-forest-600" />}
        </div>
        {guide.company_name && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-forest-600">
            <Briefcase className="h-3.5 w-3.5" /> {guide.company_name}
          </p>
        )}

        {/* Earned badges only — renders nothing when none apply. The
            Featured overlay on the image already covers that case, so
            it is excluded here to avoid showing the same badge twice. */}
        <ListingBadges
          className="mt-1.5"
          rating={guide.rating}
          reviews={guide.reviews}
          createdAt={guide.created_at}
          experienceYears={guide.experience_years}
        />

        <div className="mt-1.5 flex items-center gap-1.5">
          <Rating value={guide.rating} reviews={guide.reviews} showCount className="text-xs" />
          {guide.experience_years != null && (
            <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Award className="h-3.5 w-3.5" /> {guide.experience_years} yrs
            </span>
          )}
        </div>

        {guide.languages && guide.languages.length > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Languages className="h-3.5 w-3.5" /> {guide.languages.slice(0, 3).join(", ")}
          </p>
        )}
        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" /> {(guide.areas && guide.areas.length > 0 ? guide.areas.slice(0, 2).join(", ") : guide.location) || "Gilgit Baltistan"}
        </p>

        <div className="mt-3 flex items-end gap-1 pt-1">
          <span className="text-xs text-muted-foreground">from</span>
          <span className="font-display text-lg font-bold text-forest">{formatPrice(guide.price_per_day)}</span>
          <span className="pb-0.5 text-xs text-muted-foreground">/ day</span>
        </div>

        <div className="relative z-20 mt-3 flex gap-2">
          <Link prefetch={false} href={`/listings/${guide.id}`} className="flex-1 rounded-xl border border-border px-3 py-2 text-center text-xs font-semibold text-forest transition-colors hover:bg-muted">
            View Profile
          </Link>
          <Link prefetch={false} href={`/listings/${guide.id}#book`} className="flex-1 rounded-xl bg-gradient-forest px-3 py-2 text-center text-xs font-semibold text-white shadow-soft transition-transform hover:-translate-y-0.5">
            Book Now
          </Link>
        </div>
      </div>
    </article>
  );
}
