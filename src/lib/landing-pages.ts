import type { CategorySlug, Listing } from "@/lib/data";
import { matchesDestination, normalizePlace } from "@/lib/destination-counts";

/* ============================================================
 * Keyword landing pages — the rules, with no database in sight.
 *
 * One row in `landing_pages` (supabase/phase143) is one page:
 *
 *   kind "destination"  →  /destinations/<slug>
 *   kind "page"         →  /<slug>
 *
 * Everything that DECIDES something lives here as a pure function, so
 * the public page, the /destinations index, the sitemap and the admin
 * editor all get the same answer, and so it can be tested without a
 * server: which listings belong on a page, whether the page may be
 * indexed, what its H1 and title are.
 *
 * Reads are in landing-pages-data.ts.
 * ============================================================ */

export type LandingKind = "destination" | "page";
export type LandingStatus = "draft" | "published";

export const SECTION_KEYS = [
  "hotels",
  "tours",
  "companies",
  "guides",
  "cars",
  "activities",
  "restaurants",
] as const;
export type LandingSection = (typeof SECTION_KEYS)[number];

export interface LandingFaq {
  q: string;
  a: string;
}

export interface LandingPage {
  id: string;
  slug: string;
  kind: LandingKind;
  name: string;
  h1: string | null;
  keyword: string;
  short_line: string | null;
  seo_title: string | null;
  meta_description: string | null;
  hero_image: string | null;
  hero_alt: string | null;
  /** Who took the photo and under which licence — shown on the page. A
   *  Creative Commons photo may only be used with this line present. */
  hero_credit: string | null;
  /** The photo's source page (where the licence is stated). */
  hero_credit_url: string | null;
  intro: string | null;
  article: string | null;
  faq: LandingFaq[];
  filter_places: string[];
  fallback_places: string[];
  sections: LandingSection[];
  related_slugs: string[];
  blog_slugs: string[];
  status: LandingStatus;
  robots_index: boolean;
  monthly_searches: number | null;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

export interface SectionDef {
  key: LandingSection;
  /** Heading on the page: "<label> in <place>". */
  label: string;
  /** Lower-case noun for sentences: "No <noun> listed for …". */
  noun: string;
  categories: CategorySlug[];
  /** Where "See all" goes. */
  browseHref: string;
}

export const SECTION_DEFS: Record<LandingSection, SectionDef> = {
  hotels: {
    key: "hotels",
    label: "Hotels & stays",
    noun: "hotels or stays",
    categories: ["hotels", "homestays", "hostels"],
    browseHref: "/categories/hotels",
  },
  tours: {
    key: "tours",
    label: "Tour packages",
    noun: "tour packages",
    categories: ["tours"],
    browseHref: "/categories/tours",
  },
  companies: {
    key: "companies",
    label: "Travel companies",
    noun: "travel companies",
    categories: ["travel-companies"],
    browseHref: "/categories/travel-companies",
  },
  guides: {
    key: "guides",
    label: "Tour guides",
    noun: "tour guides",
    categories: ["guides"],
    browseHref: "/categories/guides",
  },
  cars: {
    key: "cars",
    label: "Cars & transport",
    noun: "cars or transport",
    categories: ["transport", "vehicle-rental"],
    browseHref: "/categories/transport",
  },
  activities: {
    key: "activities",
    label: "Activities",
    noun: "activities",
    categories: ["activities"],
    browseHref: "/activities",
  },
  restaurants: {
    key: "restaurants",
    label: "Restaurants",
    noun: "restaurants",
    categories: ["restaurants"],
    browseHref: "/categories/restaurants",
  },
};

export const DEFAULT_SECTIONS: LandingSection[] = ["hotels", "tours", "guides", "cars"];

/** Cards shown per section before "See all". */
export const SECTION_LIMIT = 8;

/* ------------------------------------------------------------------ */
/* Slugs and URLs                                                      */
/* ------------------------------------------------------------------ */

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Attabad Lake, Hunza " → "attabad-lake-hunza". */
export function normalizeLandingSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isValidLandingSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 80 && SLUG_RE.test(slug);
}

/**
 * Top-level addresses the app already uses. A kind="page" row with one of
 * these slugs could never be reached — the built-in route always wins — so
 * the editor refuses it instead of letting someone publish a page that
 * silently does not exist.
 */
export const RESERVED_ROOT_SLUGS = new Set([
  "about", "account", "activities", "admin", "api", "blog", "blog-news", "careers",
  "categories", "connect", "contact", "coworking", "cyber", "dashboard",
  "destinations", "editorial-policy", "events", "expeditions", "flights",
  "how-it-works", "jobs", "legal", "listings", "llms", "map", "offline", "partner",
  "portal", "pricing", "rego-ai", "rentals", "reset-password", "roadside",
  "safarnama", "signin", "signup", "wishlist", "sitemap", "robots", "manifest",
  "icons", "splash", "launch", "sw", "ads", "favicon", "icon", "apple-icon",
  "og-image", "team", "home", "login", "register", "search", "_next",
]);

/** Why this slug cannot be used, or null when it is fine. */
export function slugProblem(kind: LandingKind, slug: string): string | null {
  if (!slug) return "Enter a URL slug.";
  if (!isValidLandingSlug(slug)) {
    return "Use lowercase letters, numbers and single hyphens only (e.g. attabad-lake).";
  }
  if (kind === "page" && RESERVED_ROOT_SLUGS.has(slug)) {
    return `"/${slug}" is already used by the site. Choose a different slug.`;
  }
  return null;
}

export function landingPath(page: Pick<LandingPage, "kind" | "slug">): string {
  return page.kind === "destination" ? `/destinations/${page.slug}` : `/${page.slug}`;
}

/* ------------------------------------------------------------------ */
/* Headings and metadata                                               */
/* ------------------------------------------------------------------ */

const GB_RE = /gilgit[\s\u2010-\u2015-]*baltistan/i;

/**
 * The page's one H1.
 *
 * An admin-written H1 always wins. Otherwise the name is placed in the
 * region — "Attabad Lake, Hunza — Gilgit-Baltistan, Pakistan" — unless the
 * name already says so, in which case repeating it would read as stuffing.
 */
export function landingH1(page: Pick<LandingPage, "h1" | "name" | "kind">): string {
  const custom = page.h1?.trim();
  if (custom) return custom;
  const name = page.name.trim();
  if (/pakistan/i.test(name)) return name;
  if (GB_RE.test(name)) return page.kind === "destination" ? `${name}, Pakistan` : name;
  return `${name} — Gilgit-Baltistan, Pakistan`;
}

/** Title tag. Admin-written, or a keyword-first default under 60 characters. */
export function landingTitle(page: Pick<LandingPage, "seo_title" | "name">): string {
  const custom = page.seo_title?.trim();
  if (custom) return custom;
  const long = `${page.name.trim()}: Hotels, Tours & Guides | REGO`;
  return long.length < 60 ? long : `${page.name.trim()} | REGO`;
}

export function landingDescription(
  page: Pick<LandingPage, "meta_description" | "name" | "intro">
): string {
  const custom = page.meta_description?.trim();
  if (custom) return custom;
  const intro = page.intro?.trim();
  if (intro && intro.length >= 80) return clip(intro, 158);
  return `Compare hotels, tour packages, local guides and car rentals for ${page.name.trim()} on REGO, the marketplace for Gilgit-Baltistan.`;
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > 60 ? at : cut.length).replace(/[,;:\s]+$/, "")}…`;
}

/** Alt text for the hero photo — the admin's, or the page name. Never empty. */
export function landingHeroAlt(page: Pick<LandingPage, "hero_alt" | "name">): string {
  return page.hero_alt?.trim() || page.name.trim();
}

/* ------------------------------------------------------------------ */
/* Which listings belong on a page                                     */
/* ------------------------------------------------------------------ */

type MatchListing = Pick<Listing, "id" | "title" | "location" | "category">;

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Does this listing belong to one of these places?
 *
 * Two ways in. The listing's LOCATION, with the same region-aware rule the
 * destination pages use (so "Gilgit Baltistan" is not mistaken for Gilgit).
 * Or its TITLE naming the place as whole words — a tour called "Deosai Jeep
 * Safari" based in Skardu belongs on the Deosai page, and its location alone
 * would never say so.
 */
export function listingMatchesPlaces(listing: MatchListing, places: string[]): boolean {
  for (const raw of places) {
    const place = normalizePlace(raw);
    if (!place) continue;
    if (matchesDestination(listing.location, place)) return true;
    const title = normalizePlace(listing.title);
    if (title && new RegExp(`(^|[^a-z0-9])${escapeRe(place)}([^a-z0-9]|$)`).test(title)) {
      return true;
    }
  }
  return false;
}

/** Places with something to match on, tidied. */
export function cleanPlaces(places: string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of places ?? []) {
    const t = String(p ?? "").trim();
    const key = normalizePlace(t);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

export type SectionMode =
  /** Listings for the page's own place (or the whole region when it has none set). */
  | "exact"
  /** Nothing for the place itself; these are from `fallback_places`. */
  | "fallback"
  /** Nothing in either; these are from anywhere in Gilgit-Baltistan. */
  | "region"
  /** REGO has no listing of this kind at all yet. */
  | "empty";

export interface BuiltSection<T extends MatchListing = Listing> {
  def: SectionDef;
  mode: SectionMode;
  /** At most SECTION_LIMIT, featured first. */
  items: T[];
  /** How many matched before the limit. */
  total: number;
}

function featuredFirst<T extends MatchListing>(items: T[]): T[] {
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => {
      const fa = (a.it as { featured?: boolean }).featured ? 0 : 1;
      const fb = (b.it as { featured?: boolean }).featured ? 0 : 1;
      return fa - fb || a.i - b.i;
    })
    .map((x) => x.it);
}

/**
 * The listing sections for a page, in the page's own order.
 *
 * A section is never left blank while REGO has something of that kind:
 *   1. listings for the place itself;
 *   2. otherwise listings from the fallback places;
 *   3. otherwise listings from anywhere in the region.
 * `mode` records which of those it was, because the page must SAY so — a
 * Skardu hotel under an "Attabad Lake" heading with no explanation would
 * be a small lie on every page.
 */
export function buildSections<T extends MatchListing>(
  page: Pick<LandingPage, "sections" | "filter_places" | "fallback_places">,
  listings: T[]
): BuiltSection<T>[] {
  const places = cleanPlaces(page.filter_places);
  const fallback = cleanPlaces(page.fallback_places);
  const keys = page.sections.length ? page.sections : DEFAULT_SECTIONS;

  return keys
    .filter((k): k is LandingSection => k in SECTION_DEFS)
    .map((key) => {
      const def = SECTION_DEFS[key];
      const inCategory = listings.filter((l) => def.categories.includes(l.category));

      let mode: SectionMode = "exact";
      let matched = places.length
        ? inCategory.filter((l) => listingMatchesPlaces(l, places))
        : inCategory;

      if (matched.length === 0 && places.length && fallback.length) {
        matched = inCategory.filter((l) => listingMatchesPlaces(l, fallback));
        mode = "fallback";
      }
      if (matched.length === 0 && places.length) {
        matched = inCategory;
        mode = "region";
      }
      if (matched.length === 0) mode = "empty";

      const ordered = featuredFirst(matched);
      return { def, mode, items: ordered.slice(0, SECTION_LIMIT), total: ordered.length };
    });
}

/**
 * Listings that are genuinely for this page's place, across its sections.
 * This is the number on the /destinations card and the number the
 * indexability rule counts — fallback and region listings do not count,
 * because they are on a hundred other pages too.
 */
export function exactListingCount(
  page: Pick<LandingPage, "sections" | "filter_places" | "fallback_places">,
  listings: MatchListing[]
): number {
  return buildSections(page, listings)
    .filter((s) => s.mode === "exact")
    .reduce((n, s) => n + s.total, 0);
}

/* ------------------------------------------------------------------ */
/* Indexability                                                        */
/* ------------------------------------------------------------------ */

/** Same thresholds as the location pages (lib/location-seo.ts). */
export const MIN_LISTINGS_TO_INDEX = 3;
export const MIN_CONTENT_CHARS = 300;

/** Characters of prose a visitor actually reads: intro, article and FAQ. */
export function landingContentChars(
  page: Pick<LandingPage, "intro" | "article" | "faq">
): number {
  const faq = (page.faq ?? []).filter((f) => f.q?.trim() && f.a?.trim());
  return [page.intro, page.article, ...faq.map((f) => `${f.q} ${f.a}`)]
    .filter(Boolean)
    .join(" ")
    .trim().length;
}

export interface LandingIndexDecision {
  index: boolean;
  /** Plain words, shown in the admin so the rule is never a mystery. */
  reason: string;
}

/**
 * May this page be indexed and listed in the sitemap?
 *
 * The page and the sitemap both call this, so they cannot disagree.
 *
 * A page is created from a keyword in a few seconds, and the list is 620
 * keywords long. A page with a heading, a paragraph and listings borrowed
 * from another town is what search engines call a doorway page, and the
 * penalty for those lands on the whole domain, not the page. So a page
 * earns indexing with something of its own: three listings that are really
 * for that place, or a written guide.
 */
export function decideLandingIndex(input: {
  status: LandingStatus;
  robotsIndex: boolean;
  exactListings: number;
  contentChars: number;
}): LandingIndexDecision {
  if (input.status !== "published") {
    return { index: false, reason: "Draft — not visible on the website." };
  }
  if (!input.robotsIndex) {
    return { index: false, reason: "Indexing is switched off for this page." };
  }
  if (
    input.exactListings < MIN_LISTINGS_TO_INDEX &&
    input.contentChars < MIN_CONTENT_CHARS
  ) {
    return {
      index: false,
      reason: `Thin page — ${input.exactListings} own listing${input.exactListings === 1 ? "" : "s"} and ${input.contentChars} characters of text. Add the guide article (at least ${MIN_CONTENT_CHARS} characters in total) or wait for ${MIN_LISTINGS_TO_INDEX} listings in this place.`,
    };
  }
  return { index: true, reason: "Indexable and in the sitemap." };
}

/* ------------------------------------------------------------------ */
/* On-page SEO checklist (admin)                                       */
/* ------------------------------------------------------------------ */

export interface SeoCheck {
  ok: boolean;
  label: string;
}

/** Lower-case, hyphens and punctuation as spaces — so "Gilgit-Baltistan" contains "gilgit baltistan". */
function plain(s: string | null | undefined): string {
  return (s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** `## Heading` lines in the article (the page renders them as H2). */
export function articleH2s(article: string | null | undefined): string[] {
  return (article ?? "")
    .split(/\r?\n/)
    .map((l) => /^#{1,2}\s+(.+)$/.exec(l.trim())?.[1] ?? "")
    .filter(Boolean);
}

export function seoChecklist(page: LandingPage): SeoCheck[] {
  const kw = plain(page.keyword);
  const has = (s: string | null | undefined) => Boolean(kw) && plain(s).includes(kw);
  const title = landingTitle(page);
  const desc = landingDescription(page);
  const firstSentence = (page.intro ?? "").split(/(?<=[.!?])\s/)[0] ?? "";
  const faqCount = (page.faq ?? []).filter((f) => f.q?.trim() && f.a?.trim()).length;

  return [
    { ok: plain(title).startsWith(kw) && Boolean(kw), label: "SEO title starts with the keyword" },
    { ok: title.length < 60, label: `SEO title under 60 characters (now ${title.length})` },
    {
      ok: desc.length >= 140 && desc.length <= 160,
      label: `Meta description 140–160 characters (now ${desc.length})`,
    },
    { ok: has(landingH1(page)), label: "Keyword in the H1" },
    { ok: has(firstSentence), label: "Keyword in the first sentence of the intro" },
    { ok: articleH2s(page.article).some((h) => has(h)), label: "Keyword in one H2 of the article" },
    { ok: Boolean(page.hero_image?.trim()), label: "Hero photo uploaded" },
    { ok: has(landingHeroAlt(page)), label: "Keyword in the photo's alt text" },
    { ok: has(page.slug), label: "Keyword in the URL slug" },
    { ok: faqCount >= 4 && faqCount <= 6, label: `4–6 FAQ questions (now ${faqCount})` },
  ];
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
}

export function parseFaq(v: unknown): LandingFaq[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((f) => ({
      q: String((f as { q?: unknown })?.q ?? "").trim(),
      a: String((f as { a?: unknown })?.a ?? "").trim(),
    }))
    .filter((f) => f.q && f.a);
}

/** An http(s) address, or null — never a javascript: or data: link. */
function safeHttpUrl(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return /^https?:\/\/[^\s"<>]+$/i.test(s) ? s : null;
}

const str = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : null;
};

/** A database row as a LandingPage, tolerant of nulls and odd shapes. */
export function rowToLandingPage(row: Record<string, unknown>): LandingPage {
  const sections = strArray(row.sections).filter((s): s is LandingSection =>
    (SECTION_KEYS as readonly string[]).includes(s)
  );
  return {
    id: String(row.id ?? ""),
    slug: String(row.slug ?? ""),
    kind: row.kind === "page" ? "page" : "destination",
    name: String(row.name ?? "").trim(),
    h1: str(row.h1),
    keyword: String(row.keyword ?? "").trim(),
    short_line: str(row.short_line),
    seo_title: str(row.seo_title),
    meta_description: str(row.meta_description),
    hero_image: str(row.hero_image),
    hero_alt: str(row.hero_alt),
    hero_credit: str(row.hero_credit),
    hero_credit_url: safeHttpUrl(row.hero_credit_url),
    intro: str(row.intro),
    article: str(row.article),
    faq: parseFaq(row.faq),
    filter_places: strArray(row.filter_places),
    fallback_places: strArray(row.fallback_places),
    sections: sections.length ? sections : DEFAULT_SECTIONS,
    related_slugs: strArray(row.related_slugs),
    blog_slugs: strArray(row.blog_slugs),
    status: row.status === "published" ? "published" : "draft",
    robots_index: row.robots_index !== false,
    monthly_searches:
      typeof row.monthly_searches === "number" ? row.monthly_searches : null,
    sort_order: typeof row.sort_order === "number" ? row.sort_order : 0,
    created_at: str(row.created_at),
    updated_at: str(row.updated_at),
  };
}

/** "skardu" → "Skardu", for sentences that name the fallback places. */
export function placeLabel(place: string): string {
  return place
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ");
}

/** "Skardu", "Skardu and Shigar", "Chilas, Gilgit and Astore". */
export function joinPlaces(places: string[]): string {
  const p = cleanPlaces(places).map(placeLabel);
  if (p.length <= 1) return p[0] ?? "";
  return `${p.slice(0, -1).join(", ")} and ${p[p.length - 1]}`;
}
