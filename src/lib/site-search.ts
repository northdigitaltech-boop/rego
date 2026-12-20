/* ============================================================
 * Site search — what can be found, and in what order.
 *
 * No database and no React in this file: it is the ranking, so it can
 * be tested, and so the hero search and the navbar search give the
 * same answers. Loading the data is in site-search-data.ts.
 *
 * ---------------------------------------------------------------------------
 * WHAT A SEARCH SHOULD DO HERE
 *
 * Someone types "hotel" and expects hotels — all of them, not only the
 * ones with the word in their name. Someone types "sk" and expects
 * Skardu before a guide whose surname contains "sk". Someone types one
 * letter and expects something, not an empty box.
 *
 * So every item carries more than its title: the place it is in, the
 * kind of thing it is, and the words people use for that kind of thing
 * ("hotel", "stay", "room"). A query matches when every word typed is
 * found somewhere in that; where it is found decides the order.
 * ============================================================ */

export type SearchGroup =
  | "category"
  | "destination"
  | "stay"
  | "tour"
  | "company"
  | "guide"
  | "transport"
  | "food"
  | "activity"
  | "media"
  | "service"
  | "article";

export interface SearchItem {
  /** Unique: the address it opens. */
  href: string;
  label: string;
  /** Second line: "Hotel · Skardu". */
  sub: string;
  group: SearchGroup;
  /** Where it is, for matching ("skardu"). */
  place?: string;
  /** Extra words it should be found by; never shown. */
  keywords?: string;
  featured?: boolean;

  /* ---- Shown on the result card and in the preview; never searched ---- */
  /** A real photo, or empty. Stock placeholders are dropped by photo(). */
  image?: string;
  /** A sentence about it: a destination's short line, an article's excerpt. */
  summary?: string;
  /** Listings only. 0 or missing = no price shown. */
  price?: number;
  unit?: string;
  /** Shown only when `reviews` is above zero — never an invented score. */
  rating?: number;
  reviews?: number;
  provider?: string;
  /** Up to three at-a-glance facts ("3 days", "4 seats"). */
  facts?: string[];
}

/** Heading shown above each group of results, in this default order. */
export const GROUP_LABELS: Record<SearchGroup, string> = {
  category: "Services",
  destination: "Destinations",
  stay: "Hotels & stays",
  tour: "Tour packages",
  company: "Travel companies",
  guide: "Tour guides",
  transport: "Transport & rentals",
  food: "Restaurants",
  activity: "Activities",
  media: "Photographers",
  service: "More services",
  article: "Blog & guides",
};

const GROUP_ORDER = Object.keys(GROUP_LABELS) as SearchGroup[];

/**
 * Words people type for each kind of listing. This is what makes "hotel"
 * return every hotel: the word is attached to the group, not hoped for in
 * each title.
 */
export const GROUP_KEYWORDS: Record<SearchGroup, string> = {
  category: "",
  destination: "destination place valley visit travel guide",
  stay: "hotel hotels resort resorts stay stays room rooms accommodation guesthouse guest house homestay hostel lodge motel",
  tour: "tour tours trip trips package packages holiday itinerary",
  company: "travel company companies agency agencies tour operator operators dmc",
  guide: "guide guides tour guide local guide trekking guide",
  transport: "car cars jeep jeeps taxi cab transport rent rental rentals vehicle van coaster driver bike prado",
  food: "restaurant restaurants food cafe dining eat",
  activity: "activity activities trek trekking hiking camping boating fishing rafting",
  media: "photographer photographers videographer drone camera shoot",
  service: "service services",
  article: "blog article news guide",
};

/** Listing category slug → result group. */
export function groupForCategory(category: string): SearchGroup {
  switch (category) {
    case "hotels":
    case "homestays":
    case "hostels":
      return "stay";
    case "tours":
      return "tour";
    case "travel-companies":
      return "company";
    case "guides":
      return "guide";
    case "transport":
    case "vehicle-rental":
      return "transport";
    case "restaurants":
      return "food";
    case "activities":
    case "camping":
    case "trekking":
    case "hiking":
    case "jeep-safari":
    case "horse-riding":
    case "fishing":
    case "boating":
    case "cultural-tours":
      return "activity";
    case "photographers":
    case "drone-pilots":
      return "media";
    default:
      return "service";
  }
}

/** Lower-case letters and digits, everything else a space. */
export function normalizeQuery(s: string | null | undefined): string {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface Prepared {
  item: SearchItem;
  label: string;
  place: string;
  sub: string;
  keywords: string;
}

function prepare(item: SearchItem): Prepared {
  return {
    item,
    label: normalizeQuery(item.label),
    place: normalizeQuery(item.place),
    sub: normalizeQuery(item.sub),
    keywords: normalizeQuery(`${GROUP_KEYWORDS[item.group]} ${item.keywords ?? ""}`),
  };
}

const startsWord = (hay: string, needle: string) =>
  hay.startsWith(needle) || hay.includes(` ${needle}`);

/**
 * How well one typed word matches one item. 0 = not at all.
 *
 * The title counts most, and the START of a word more than its middle —
 * "sk" should find Skardu before "Baskochi". The place comes next, then the
 * kind of thing. A category or destination gets a small lift when it matches
 * at all, because "hotels" the service is a better first answer to "hotel"
 * than any one hotel.
 */
function scoreToken(p: Prepared, token: string): number {
  let s = 0;
  if (p.label === token) s = 120;
  else if (p.label.startsWith(token)) s = 100;
  else if (startsWord(p.label, token)) s = 80;
  else if (p.label.includes(token)) s = 55;

  if (p.place) {
    if (startsWord(p.place, token)) s = Math.max(s, 50);
    else if (p.place.includes(token)) s = Math.max(s, 35);
  }
  if (startsWord(p.keywords, token)) s = Math.max(s, 40);
  else if (token.length >= 3 && p.keywords.includes(token)) s = Math.max(s, 25);

  if (s === 0 && startsWord(p.sub, token)) s = 30;
  if (s === 0 && token.length >= 3 && p.sub.includes(token)) s = 20;

  if (s > 0) {
    if (p.item.group === "category") s += 20;
    else if (p.item.group === "destination") s += 12;
  }
  return s;
}

export interface SearchHit {
  item: SearchItem;
  score: number;
}

/** Every item that matches all the typed words, best first. */
export function rankItems(items: SearchItem[], query: string): SearchHit[] {
  const tokens = normalizeQuery(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return [];

  const hits: SearchHit[] = [];
  for (const item of items) {
    const p = prepare(item);
    let total = 0;
    let ok = true;
    for (const t of tokens) {
      const s = scoreToken(p, t);
      if (s === 0) {
        ok = false;
        break;
      }
      total += s;
    }
    if (ok) hits.push({ item, score: total / tokens.length + (item.featured ? 3 : 0) });
  }
  return hits.sort(
    (a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label)
  );
}

export interface SearchSection {
  group: SearchGroup;
  label: string;
  items: SearchItem[];
  /** How many matched in this group before the cap. */
  total: number;
}

export interface SearchResults {
  sections: SearchSection[];
  /** Flat, in display order — what the arrow keys walk through. */
  flat: SearchItem[];
  /** Everything that matched, before any cap. */
  total: number;
  /** How many of those are listings — what "see all" can actually show. */
  listingTotal: number;
}

/**
 * Results grouped under headings.
 *
 * Groups appear in order of their best match, so the kind of thing the
 * person is most likely after is at the top. Each group is capped so that
 * one large group (forty hotels) cannot push every other kind off the list;
 * `total` says how many there really are.
 */
export function searchSite(
  items: SearchItem[],
  query: string,
  opts: { perGroup?: number; max?: number } = {}
): SearchResults {
  const perGroup = opts.perGroup ?? 5;
  const max = opts.max ?? 16;
  const hits = rankItems(items, query);

  const byGroup = new Map<SearchGroup, SearchHit[]>();
  for (const h of hits) {
    const list = byGroup.get(h.item.group);
    if (list) list.push(h);
    else byGroup.set(h.item.group, [h]);
  }

  const groups = [...byGroup.entries()].sort(
    (a, b) =>
      b[1][0].score - a[1][0].score ||
      GROUP_ORDER.indexOf(a[0]) - GROUP_ORDER.indexOf(b[0])
  );

  const sections: SearchSection[] = [];
  const flat: SearchItem[] = [];
  for (const [group, list] of groups) {
    if (flat.length >= max) break;
    const take = list.slice(0, Math.min(perGroup, max - flat.length)).map((h) => h.item);
    sections.push({ group, label: GROUP_LABELS[group], items: take, total: list.length });
    flat.push(...take);
  }
  return {
    sections,
    flat,
    total: hits.length,
    listingTotal: hits.filter((h) => h.item.href.startsWith("/listings/")).length,
  };
}

/**
 * Does a listing match what was typed? The same rule as the search box, for
 * the listings browser's own text filter — so "see all 12 listings" opens a
 * page that shows those 12, not the 3 that happen to have the word in their
 * title.
 */
export function listingMatchesQuery(
  listing: Parameters<typeof listingToSearchItem>[0],
  query: string
): boolean {
  const tokens = normalizeQuery(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return true;
  const p = prepare(listingToSearchItem(listing));
  return tokens.every((t) => scoreToken(p, t) > 0);
}

/** Where "see all results" goes: the listings browser, searching by name. */
export function allResultsHref(query: string): string {
  const q = query.trim();
  return q ? `/listings?q=${encodeURIComponent(q)}` : "/listings";
}

/* ------------------------------------------------------------------ */
/* The fixed part of the index                                         */
/* ------------------------------------------------------------------ */

/**
 * Services and pages that exist whatever is in the database. Each href is a
 * real route. `keywords` are the other words people use for it.
 */
export const STATIC_SEARCH_ITEMS: SearchItem[] = [
  { group: "category", href: "/categories/hotels", label: "Hotels & Resorts", sub: "All hotels", keywords: "hotel hotels resort stay stays room accommodation" },
  { group: "category", href: "/categories/homestays", label: "Homestays", sub: "Stay with local families", keywords: "homestay home stay guesthouse family" },
  { group: "category", href: "/categories/hostels", label: "Hostels", sub: "Budget beds", keywords: "hostel hostels budget dorm cheap" },
  { group: "category", href: "/categories/tours", label: "Tour Packages", sub: "All tour packages", keywords: "tour tours trip trips package packages holiday" },
  { group: "category", href: "/categories/travel-companies", label: "Travel Companies", sub: "Tour operators and agencies", keywords: "travel company companies agency operator dmc" },
  { group: "category", href: "/categories/guides", label: "Tour Guides", sub: "Local guides", keywords: "guide guides local trekking" },
  { group: "category", href: "/categories/transport", label: "Transport", sub: "Cars, jeeps and drivers", keywords: "transport car cars jeep jeeps taxi cab driver van coaster" },
  { group: "category", href: "/rentals", label: "Rentals", sub: "Rent a car, jeep or bike", keywords: "rent rental rentals vehicle car bike self drive" },
  { group: "category", href: "/categories/restaurants", label: "Restaurants", sub: "Places to eat", keywords: "restaurant restaurants food cafe dining eat" },
  { group: "category", href: "/categories/photographers", label: "Photographers & Videographers", sub: "Photo and video", keywords: "photographer photographers videographer camera shoot wedding" },
  { group: "category", href: "/categories/drone-pilots", label: "Drone Camera Pilots", sub: "Aerial photo and video", keywords: "drone aerial pilot camera" },
  { group: "category", href: "/activities", label: "Activities", sub: "Treks, camping, boating and more", keywords: "activity activities trekking hiking camping boating fishing jeep safari" },
  { group: "category", href: "/expeditions", label: "Mountaineering & Expeditions", sub: "Expedition companies and guides", keywords: "expedition expeditions mountaineering climbing k2 peak" },
  { group: "category", href: "/flights", label: "Flights", sub: "Search flights", keywords: "flight flights air ticket tickets airline plane" },
  { group: "category", href: "/roadside", label: "Roadside Assistance", sub: "Puncture, fuel, battery, recovery", keywords: "roadside puncture tyre tire fuel battery tow recovery mechanic breakdown" },
  { group: "category", href: "/roadside/updates", label: "Road Updates & Alerts", sub: "Road status and closures", keywords: "road roads update updates status closed open kkh babusar block landslide" },
  { group: "category", href: "/events", label: "Events & Expo", sub: "Festivals and events", keywords: "event events festival festivals expo polo" },
  { group: "category", href: "/coworking", label: "Co-working Spaces", sub: "Desks and offices", keywords: "coworking co working office desk workspace" },
  { group: "category", href: "/connect", label: "Connect Solo Traveler", sub: "Find travel partners", keywords: "solo traveler traveller partner group connect" },
  { group: "category", href: "/jobs", label: "Jobs", sub: "Tourism jobs", keywords: "job jobs career careers hiring work" },
  { group: "category", href: "/map", label: "Rego Map", sub: "Everything on the map", keywords: "map maps location nearby" },
  { group: "category", href: "/destinations", label: "All Destinations", sub: "Every destination", keywords: "destination destinations places valleys" },
  { group: "category", href: "/safarnama", label: "Safarnama", sub: "Traveller stories", keywords: "safarnama story stories travelogue" },
  { group: "category", href: "/blog-news", label: "Blog & News", sub: "Guides and news", keywords: "blog news article articles guide" },
  { group: "category", href: "/rego-ai", label: "Rego AI trip planner", sub: "Plan a trip", keywords: "ai plan planner trip assistant chat" },
  { group: "category", href: "/partner", label: "List your business", sub: "Become a partner", keywords: "partner list business register provider sell" },
  { group: "category", href: "/contact", label: "Contact Us", sub: "Help and support", keywords: "contact help support phone whatsapp" },
];

/** A listing as a search item. */
export function listingToSearchItem(l: {
  id: string;
  title: string;
  category: string;
  categoryLabel?: string;
  location?: string | null;
  provider?: string | null;
  featured?: boolean;
  image?: string | null;
  price?: number | null;
  unit?: string | null;
  rating?: number | null;
  reviews?: number | null;
  facts?: { label: string }[] | null;
}): SearchItem {
  const where = (l.location ?? "").trim();
  const kind = (l.categoryLabel ?? "").trim() || "Listing";
  return {
    href: `/listings/${l.id}`,
    label: l.title,
    sub: where ? `${kind} · ${where}` : kind,
    group: groupForCategory(l.category),
    place: where,
    keywords: `${l.categoryLabel ?? ""} ${l.provider ?? ""}`,
    featured: Boolean(l.featured),
    image: (l.image ?? "").trim() || undefined,
    price: typeof l.price === "number" && l.price > 0 ? l.price : undefined,
    unit: (l.unit ?? "").trim() || undefined,
    rating: typeof l.rating === "number" ? l.rating : undefined,
    reviews: typeof l.reviews === "number" ? l.reviews : undefined,
    provider: (l.provider ?? "").trim() || undefined,
    facts: (l.facts ?? []).map((f) => f.label).filter(Boolean).slice(0, 3),
  };
}

/** One entry per address; the first wins. */
export function dedupeItems(items: SearchItem[]): SearchItem[] {
  const seen = new Set<string>();
  return items.filter((it) => {
    if (!it.href || !it.label.trim() || seen.has(it.href)) return false;
    seen.add(it.href);
    return true;
  });
}
