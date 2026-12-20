import { describe, expect, it } from "vitest";

import {
  STATIC_SEARCH_ITEMS,
  allResultsHref,
  dedupeItems,
  listingToSearchItem,
  normalizeQuery,
  rankItems,
  searchSite,
  type SearchItem,
} from "@/lib/site-search";
import fs from "node:fs";
import path from "node:path";

/* ============================================================
 * Site search — the ranking.
 *
 * The complaint this answers: typing "hotel" found nothing unless a
 * hotel had the word in its name, and typing one letter found nothing
 * at all.
 * ============================================================ */

const L = (id: string, title: string, category: string, categoryLabel: string, location: string, extra = {}) =>
  listingToSearchItem({ id, title, category, categoryLabel, location, ...extra });

const index: SearchItem[] = dedupeItems([
  ...STATIC_SEARCH_ITEMS,
  { href: "/destinations/skardu", label: "Skardu", sub: "Destination", group: "destination", place: "Skardu" },
  { href: "/destinations/hunza-valley", label: "Hunza Valley", sub: "Destination", group: "destination", place: "Hunza" },
  L("h1", "Shangrila Resort", "hotels", "Hotel", "Skardu"),
  L("h2", "Serena Shigar Fort", "hotels", "Hotel", "Shigar"),
  L("h3", "Eagle's Nest", "hotels", "Hotel", "Hunza"),
  L("hs1", "Baltistan Family Home", "homestays", "Homestay", "Skardu"),
  L("t1", "5 Days Skardu Deluxe Tour", "tours", "Tour Package", "Skardu"),
  L("g1", "Ali Raza", "guides", "Tour Guide", "Skardu"),
  L("g2", "Baskochi Treks", "guides", "Tour Guide", "Astore"),
  L("c1", "Land Cruiser Prado", "transport", "Transport", "Gilgit"),
  L("co1", "North Peak Travels", "travel-companies", "Travel Company", "Gilgit Baltistan"),
  { href: "/blog-news/hotels-in-skardu", label: "Hotels in Skardu", sub: "Blog & News", group: "article" },
]);

const labels = (q: string, opts = {}) => searchSite(index, q, opts).flat.map((i) => i.label);

describe("typing a kind of thing finds all of that kind", () => {
  it("'hotel' returns the service and every hotel and stay, whatever their names", () => {
    const r = searchSite(index, "hotel", { perGroup: 10, max: 30 });
    const found = r.flat.map((i) => i.label);
    expect(found[0]).toBe("Hotels & Resorts");
    for (const name of ["Shangrila Resort", "Serena Shigar Fort", "Eagle's Nest", "Baltistan Family Home"]) {
      expect(found).toContain(name);
    }
    expect(found).not.toContain("Ali Raza");
  });

  it("'guide', 'car' and 'tour' do the same for their kinds", () => {
    expect(labels("guide", { perGroup: 10 })).toEqual(expect.arrayContaining(["Tour Guides", "Ali Raza", "Baskochi Treks"]));
    expect(labels("car")).toEqual(expect.arrayContaining(["Land Cruiser Prado"]));
    expect(labels("tour")).toEqual(expect.arrayContaining(["Tour Packages", "5 Days Skardu Deluxe Tour"]));
  });

  it("plural or singular makes no difference", () => {
    expect(labels("hotels")).toContain("Shangrila Resort");
    expect(labels("guides")).toContain("Ali Raza");
  });
});

describe("a single letter is a search", () => {
  it("returns results for one letter, word-starts first", () => {
    const r = searchSite(index, "s");
    expect(r.total).toBeGreaterThan(5);
    expect(r.flat[0].label.toLowerCase().startsWith("s")).toBe(true);
  });

  it("'sk' finds Skardu before a name with 'sk' in the middle", () => {
    const found = rankItems(index, "sk").map((h) => h.item.label);
    expect(found[0]).toBe("Skardu");
    expect(found.indexOf("Skardu")).toBeLessThan(found.indexOf("Baskochi Treks"));
  });
});

describe("place and kind together", () => {
  it("'hotel skardu' is hotels in Skardu, not hotels elsewhere", () => {
    const found = labels("hotel skardu", { perGroup: 10 });
    expect(found).toContain("Shangrila Resort");
    expect(found).toContain("Baltistan Family Home");
    expect(found).not.toContain("Eagle's Nest");
    expect(found).not.toContain("Serena Shigar Fort");
  });

  it("a place name finds the destination and what is there", () => {
    const found = labels("hunza", { perGroup: 10 });
    expect(found[0]).toBe("Hunza Valley");
    expect(found).toContain("Eagle's Nest");
  });

  it("word order does not matter", () => {
    expect(labels("skardu hotel", { perGroup: 10 })).toContain("Shangrila Resort");
  });
});

describe("grouping", () => {
  it("puts results under headings, best group first", () => {
    const r = searchSite(index, "skardu");
    expect(r.sections[0].group).toBe("destination");
    expect(r.sections.map((s) => s.label)).toContain("Hotels & stays");
  });

  it("caps a group but reports how many there really are", () => {
    const many = [...index, ...Array.from({ length: 12 }, (_, i) => L(`x${i}`, `Hotel ${i}`, "hotels", "Hotel", "Skardu"))];
    const r = searchSite(many, "hotel", { perGroup: 4 });
    const stays = r.sections.find((s) => s.group === "stay")!;
    expect(stays.items).toHaveLength(4);
    expect(stays.total).toBeGreaterThanOrEqual(15);
    expect(r.total).toBeGreaterThan(r.flat.length);
  });

  it("never returns more than the overall limit", () => {
    expect(searchSite(index, "s", { max: 6 }).flat.length).toBeLessThanOrEqual(6);
  });
});

describe("edges", () => {
  it("an empty query or punctuation alone finds nothing", () => {
    expect(searchSite(index, "").total).toBe(0);
    expect(searchSite(index, "  ").total).toBe(0);
    expect(searchSite(index, "!!!").total).toBe(0);
  });

  it("ignores case, hyphens and accents", () => {
    expect(normalizeQuery("  Gilgit–Baltistan  ")).toBe("gilgit baltistan");
    expect(labels("SHANGRILA")).toContain("Shangrila Resort");
    expect(labels("eagles nest")).toEqual([]);
    expect(labels("eagle s nest")).toContain("Eagle's Nest");
  });

  it("nonsense finds nothing rather than everything", () => {
    expect(searchSite(index, "zzqqxx").total).toBe(0);
  });

  it("'see all' goes to the listings search", () => {
    expect(allResultsHref(" skardu hotel ")).toBe("/listings?q=skardu%20hotel");
    expect(allResultsHref("")).toBe("/listings");
  });

  it("keeps one entry per address", () => {
    const d = dedupeItems([
      { href: "/a", label: "First", sub: "", group: "destination" },
      { href: "/a", label: "Second", sub: "", group: "destination" },
      { href: "", label: "No address", sub: "", group: "destination" },
    ]);
    expect(d.map((i) => i.label)).toEqual(["First"]);
  });
});

describe("the built-in entries point at pages that exist", () => {
  const APP = path.join(process.cwd(), "src", "app");
  const DYNAMIC_CATEGORY = /^\/categories\/[a-z-]+$/;

  it.each(STATIC_SEARCH_ITEMS.map((i) => [i.href]))("%s", (href) => {
    if (DYNAMIC_CATEGORY.test(href as string)) {
      /* The folder, not a file inside it: the page may sit in a route group. */
      expect(fs.existsSync(path.join(APP, "categories", "[slug]"))).toBe(true);
      return;
    }
    const page = path.join(APP, ...(href as string).split("/").filter(Boolean), "page.tsx");
    expect(fs.existsSync(page), `${href} has no page.tsx`).toBe(true);
  });
});

describe("the listings page filter agrees with the search box", () => {
  const hotel = { id: "h1", title: "Shangrila Resort", category: "hotels", categoryLabel: "Hotel", location: "Skardu" };
  const guide = { id: "g1", title: "Ali Raza", category: "guides", categoryLabel: "Tour Guide", location: "Skardu" };

  it("matches by kind and place, not only by title", async () => {
    const { listingMatchesQuery } = await import("@/lib/site-search");
    expect(listingMatchesQuery(hotel, "hotel")).toBe(true);
    expect(listingMatchesQuery(hotel, "hotel skardu")).toBe(true);
    expect(listingMatchesQuery(hotel, "hotel hunza")).toBe(false);
    expect(listingMatchesQuery(guide, "hotel")).toBe(false);
    expect(listingMatchesQuery(guide, "guide")).toBe(true);
    expect(listingMatchesQuery(hotel, "shang")).toBe(true);
  });

  it("an empty query matches everything", async () => {
    const { listingMatchesQuery } = await import("@/lib/site-search");
    expect(listingMatchesQuery(hotel, "")).toBe(true);
    expect(listingMatchesQuery(hotel, "   ")).toBe(true);
  });

  it("counts listings separately from pages and articles", () => {
    const r = searchSite(index, "skardu", { perGroup: 10, max: 30 });
    expect(r.listingTotal).toBe(4);
    expect(r.total).toBeGreaterThan(r.listingTotal);
  });
});

describe("what a result card and its preview may show", () => {
  it("carries a listing's photo, price, provider and facts", () => {
    const it = listingToSearchItem({
      id: "t9",
      title: "Deosai Jeep Safari",
      category: "tours",
      categoryLabel: "Tour Package",
      location: "Skardu",
      provider: "North Peak Travels",
      image: " https://res.cloudinary.com/x/a.jpg ",
      price: 45000,
      unit: "person",
      rating: 4.6,
      reviews: 12,
      facts: [{ label: "3 days" }, { label: "Up to 6" }, { label: "Jeep" }, { label: "extra" }],
    });
    expect(it.image).toBe("https://res.cloudinary.com/x/a.jpg");
    expect(it.price).toBe(45000);
    expect(it.unit).toBe("person");
    expect(it.provider).toBe("North Peak Travels");
    expect(it.facts).toEqual(["3 days", "Up to 6", "Jeep"]);
    expect(it.reviews).toBe(12);
  });

  it("shows no price for a listing without one", () => {
    expect(listingToSearchItem({ id: "x", title: "X", category: "guides", price: 0 }).price).toBeUndefined();
    expect(listingToSearchItem({ id: "x", title: "X", category: "guides", price: null }).price).toBeUndefined();
  });

  it("details are never searched — a price is not a keyword", () => {
    const priced = [listingToSearchItem({ id: "p", title: "Quiet House", category: "hotels", location: "Skardu", price: 45000, unit: "night" })];
    expect(searchSite(priced, "45000").total).toBe(0);
    expect(searchSite(priced, "night").total).toBe(0);
  });
});
