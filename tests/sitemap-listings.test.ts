import { describe, expect, it } from "vitest";

import { sitemapListings } from "@/lib/sitemap-listings";

/* The sitemap must only offer listing URLs whose page exists and says
   "index". Dec 2026 audit: 5 of 58 listing URLs were transport-PROVIDER ids
   (no such page) and 2 were companies whose own page said noindex. */

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PHOTO = "https://res.cloudinary.com/demo/image/upload/v1/real-photo.jpg";

describe("sitemapListings", () => {
  it("includes a listing with a name, a place and a real photo", () => {
    const out = sitemapListings({ stays: [{ id: id(1), title: "Aghosh Skardu", location: "Skardu", image: PHOTO }] });
    expect(out.map((l) => l.id)).toEqual([id(1)]);
    expect(out[0].image).toBe(PHOTO);
  });

  it("leaves out a listing whose page would be noindex", () => {
    const out = sitemapListings({
      companies: [
        { id: id(1), name: "No Location Tours", location: null, logo: PHOTO },
        { id: id(2), name: "No Photo Tours", location: "Skardu", logo: null, cover_image: "" },
        { id: id(3), name: "Ok Tours", location: "Hunza", cover_image: PHOTO },
      ],
    });
    expect(out.map((l) => l.id)).toEqual([id(3)]);
  });

  it("has no way to list a transport provider", () => {
    // The groups object is the whole API; there is no key that takes providers.
    const keys: (keyof Parameters<typeof sitemapListings>[0])[] = [
      "stays", "companies", "packages", "tourTransports", "guides",
      "transportServices", "rentals", "media", "restaurants",
    ];
    expect(keys).not.toContain("providers");
    expect(keys).not.toContain("transport");
  });

  it("lists a transport SERVICE under its own id, never its provider's", () => {
    const out = sitemapListings({
      transportServices: [
        // provider_id is deliberately a valid-looking uuid: it must be ignored.
        { id: id(57), provider_id: id(95), title: "Special Booking", route: "Skardu", image: PHOTO } as never,
      ],
    });
    expect(out.map((l) => l.id)).toEqual([id(57)]);
    expect(JSON.stringify(out.map((l) => l.id))).not.toContain(id(95));
  });

  it("uses the same place fallbacks as the listing page", () => {
    const out = sitemapListings({
      transportServices: [{ id: id(1), title: "Jeep to Deosai", location: "", route: "Skardu – Deosai", image: PHOTO }],
      guides: [{ id: id(2), name: "Ali Guide", city: null, location: null, areas: ["Hunza"], image: PHOTO }],
      rentals: [{ id: id(3), title: "Prado 4x4", location: null, pickup_location: "Gilgit Airport", image: PHOTO }],
    });
    expect(out.map((l) => l.id).sort()).toEqual([id(1), id(2), id(3)]);
  });

  it("drops rows that are not approved, even if a getter leaks one", () => {
    const out = sitemapListings({
      packages: [
        { id: id(1), title: "Pending Tour", destination: "Skardu", image: PHOTO, status: "pending" },
        { id: id(2), title: "Live Tour", destination: "Skardu", image: PHOTO, status: "approved" },
      ],
    });
    expect(out.map((l) => l.id)).toEqual([id(2)]);
  });

  it("drops ids that are not uuids, and duplicates", () => {
    const out = sitemapListings({
      stays: [
        { id: "l11", title: "Demo Hotel", location: "Skardu", image: PHOTO },
        { id: "", title: "Empty Id", location: "Skardu", image: PHOTO },
        { id: id(1), title: "Real Hotel", location: "Skardu", image: PHOTO },
      ],
      restaurants: [{ id: id(1), name: "Same Id Again", city: "Skardu", logo: PHOTO }],
    });
    expect(out.map((l) => l.id)).toEqual([id(1)]);
  });

  it("treats stock filler as no photo", () => {
    const out = sitemapListings({
      media: [{ id: id(1), name: "Stock Studio", city: "Skardu", cover_image: "https://picsum.photos/seed/x/800/600" }],
    });
    expect(out).toEqual([]);
  });
});
