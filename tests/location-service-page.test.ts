import { describe, expect, it } from "vitest";

import type { Listing } from "@/lib/data";
import {
  decideServicePage,
  fallbackServices,
  serviceCategory,
  serviceListingsAt,
  servicePlaceTerm,
  summarizeListings,
  summaryPhrase,
} from "@/lib/location-service-page";
import { destinationDescription, serviceInPlaceDescription, serviceInPlaceTitle, tidySentence } from "@/lib/seo-copy";
import { safeLocationCanonical } from "@/lib/location-seo";

/* "Hotels in Skardu" pages. Dec 2026 audit: 13 of 14 Skardu service pages
   were noindex, because indexing needed an admin to save SEO settings and
   switch it on — whether or not the page was full of real listings. */

const L = (category: string, location: string, price = 0, unit = "night"): Listing =>
  ({ id: `${category}-${location}-${price}`, title: "x", category, categoryLabel: "", location, price, unit, rating: 0, reviews: 0, image: "" }) as unknown as Listing;

const feed = [
  L("hotels", "Skardu", 9000), L("hotels", "Skardu, Gilgit Baltistan", 4500), L("hotels", "Kachura, Skardu", 12000),
  L("hotels", "Hunza", 7000),
  L("photographers", "Skardu"),
  L("tours", "Skardu", 95000, "person"), L("tours", "Skardu", 65000, "person"),
];

describe("which listings a service page shows", () => {
  it("is this service in this place only", () => {
    expect(serviceListingsAt(feed, "hotels", "Skardu")).toHaveLength(3);
    expect(serviceListingsAt(feed, "photographers", "Skardu")).toHaveLength(1);
    expect(serviceListingsAt(feed, "hotels", "Hunza")).toHaveLength(1);
  });

  it("is empty for services that are not in the shared feed", () => {
    for (const s of ["activities", "events", "coworking", "roadside", "expeditions", "nonsense"]) {
      expect(serviceCategory(s)).toBeNull();
      expect(serviceListingsAt(feed, s, "Skardu")).toEqual([]);
    }
  });

  it("matches the place the way the destination page does", () => {
    // Hunza Valley's admin-typed location once said "Gilgit"; the name wins.
    expect(servicePlaceTerm({ name: "Hunza Valley", location: "Gilgit" }, "Hunza")).toBe("Hunza");
    expect(servicePlaceTerm({ name: "Skardu", location: "Skardu" }, "Skardu")).toBe("Skardu");
    expect(servicePlaceTerm(null, "Shigar")).toBe("Shigar");
  });
});

describe("decideServicePage", () => {
  const row = (robots_index: boolean, body = "") => ({ robots_index, intro: "", body, faq: [] });

  it("indexes automatically once there are 3 real listings and nobody saved SEO settings", () => {
    expect(decideServicePage({ seo: null, serviceListingCount: 3 }).index).toBe(true);
    expect(decideServicePage({ seo: null, serviceListingCount: 12 }).index).toBe(true);
  });

  it("stays noindex while thin, with no settings", () => {
    expect(decideServicePage({ seo: null, serviceListingCount: 0 }).index).toBe(false);
    expect(decideServicePage({ seo: null, serviceListingCount: 2 }).index).toBe(false);
  });

  it("lets an admin keep a full page out of the index", () => {
    const d = decideServicePage({ seo: row(false), serviceListingCount: 20 });
    expect(d.index).toBe(false);
    expect(d.reason).toMatch(/SEO tab/);
  });

  it("with the switch on, still needs listings or real written content", () => {
    expect(decideServicePage({ seo: row(true), serviceListingCount: 0 }).index).toBe(false);
    expect(decideServicePage({ seo: row(true), serviceListingCount: 3 }).index).toBe(true);
    expect(decideServicePage({ seo: row(true, "x".repeat(300)), serviceListingCount: 0 }).index).toBe(true);
  });

  it("does not count other services' listings (the old rule did)", () => {
    // 3 hotels + 1 photographer in Skardu: photographers page must not index.
    const n = serviceListingsAt(feed, "photographers", "Skardu").length;
    expect(decideServicePage({ seo: null, serviceListingCount: n }).index).toBe(false);
  });
});

describe("the page's own numbers", () => {
  it("reports count and the lowest real price", () => {
    const s = summarizeListings(serviceListingsAt(feed, "hotels", "Skardu"));
    expect(s).toEqual({ count: 3, priceFrom: 4500, unit: "night" });
    expect(summaryPhrase(s)).toBe("3 listings, from PKR 4,500 per night");
  });

  it("says nothing about price when none is listed, and nothing at all when empty", () => {
    expect(summaryPhrase(summarizeListings([L("photographers", "Skardu")]))).toBe("1 listing");
    expect(summaryPhrase(summarizeListings([]))).toBeNull();
  });

  it("omits the unit when listings disagree on it", () => {
    const s = summarizeListings([L("transport", "Skardu", 5000, "day"), L("transport", "Skardu", 9000, "trip")]);
    expect(summaryPhrase(s)).toBe("2 listings, from PKR 5,000");
  });
});

describe("titles and descriptions", () => {
  it("are different for every service and place", () => {
    const titles = new Set<string>();
    for (const place of ["Skardu", "Hunza Valley", "Gilgit"]) {
      for (const [slug, name] of [["hotels", "Hotels"], ["tours", "Tour Packages"], ["transport", "Transport & Rentals"], ["guides", "Tour Guides"], ["travel-companies", "Travel Companies"]] as const) {
        titles.add(serviceInPlaceTitle(slug, name, place));
      }
    }
    expect(titles.size).toBe(15);
  });

  it("fit a search result with the brand suffix, and never cut the place", () => {
    for (const place of ["Skardu", "Hunza Valley", "Ghizer Valley", "Astore Valley"]) {
      for (const [slug, name] of [["hotels", "Hotels"], ["tours", "Tour Packages"], ["transport", "Transport & Rentals"], ["photographers", "Photographers & Drone"], ["travel-companies", "Travel Companies"]] as const) {
        const t = serviceInPlaceTitle(slug, name, place);
        expect(`${t} — Rego`.length, t).toBeLessThanOrEqual(60);
        expect(t).toContain(place);
        expect(t).not.toMatch(/undefined|null|\s{2,}/);
      }
    }
    expect(serviceInPlaceTitle("hotels", "Hotels", "Skardu")).toBe("Hotels in Skardu | Compare & Book Stays");
    expect(serviceInPlaceTitle("tours", "Tour Packages", "Skardu")).toBe("Skardu Tour Packages | Prices & Itineraries");
  });

  it("put the real numbers in the description when there are any", () => {
    const d = serviceInPlaceDescription("Hotels", "Skardu", "3 listings, from PKR 4,500 per night");
    expect(d).toContain("3 listings, from PKR 4,500 per night");
    expect(d.length).toBeLessThanOrEqual(158);
    expect(serviceInPlaceDescription("Hotels", "Skardu", null)).toMatch(/^Browse hotels in Skardu/);
  });
});

describe("destination descriptions", () => {
  it("turns a shouted tagline into a sentence and leaves mixed case alone", () => {
    expect(tidySentence("THE HEAVEN ON EARTH")).toBe("The heaven on earth");
    expect(tidySentence("Gateway to K2.")).toBe("Gateway to K2");
  });

  it("always ends on a full sentence within the snippet budget", () => {
    for (const [name, tagline] of [
      ["SKARDU", "THE HEAVEN ON EARTH"],
      ["Hunza Valley", "A long tagline about apricot blossom, forts, glaciers and the Karakoram Highway"],
      ["Ghizer Valley", null],
    ] as const) {
      const d = destinationDescription(name, tagline);
      expect(d.length, d).toBeLessThanOrEqual(158);
      expect(d.endsWith("."), d).toBe(true);
      expect(d).not.toMatch(/HEAVEN|SKARDU/);
    }
    expect(destinationDescription("SKARDU", "THE HEAVEN ON EARTH")).toMatch(/^The heaven on earth\. Plan a trip to Skardu/);
  });
});

describe("safeLocationCanonical", () => {
  const self = "/destinations/skardu/hotels";
  it("is the page itself when nothing, or nonsense, was typed", () => {
    for (const v of [null, "", "  ", "/blog/skardu", "/", "https://example.org/x", "//evil.example", "not a url"]) {
      expect(safeLocationCanonical(v, self)).toBe(self);
    }
  });
  it("honours another destination URL on this site, in any written form", () => {
    expect(safeLocationCanonical("/destinations/skardu", self)).toBe("/destinations/skardu");
    expect(safeLocationCanonical("https://www.rego.services/destinations/skardu/", self)).toBe("/destinations/skardu");
    expect(safeLocationCanonical("https://rego.services/destinations/skardu/hotels?x=1", self)).toBe(self);
  });
});

describe("destinations with no area set up", () => {
  it("get a page only for services that have real listings there", () => {
    expect(fallbackServices(feed, "Skardu").map((s) => s.slug)).toEqual(["hotels", "tours", "photographers"]);
    expect(fallbackServices(feed, "Hunza").map((s) => s.slug)).toEqual(["hotels"]);
    expect(fallbackServices(feed, "Astore")).toEqual([]);
  });

  it("still does not index a thin one", () => {
    const n = serviceListingsAt(feed, "hotels", "Hunza").length; // 1
    expect(decideServicePage({ seo: null, serviceListingCount: n }).index).toBe(false);
  });
});
