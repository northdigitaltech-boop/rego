import { describe, expect, it } from "vitest";

import {
  buildSections,
  decideLandingIndex,
  exactListingCount,
  joinPlaces,
  landingContentChars,
  landingH1,
  landingPath,
  landingTitle,
  listingMatchesPlaces,
  normalizeLandingSlug,
  rowToLandingPage,
  seoChecklist,
  slugProblem,
  articleH2s,
  type LandingPage,
} from "@/lib/landing-pages";
import {
  landingMetadata,
  mergeDestinationCandidates,
  relatedLinks,
} from "@/lib/landing-pages-render";
import type { Listing } from "@/lib/data";

/* ============================================================
 * Keyword landing pages — the rules.
 *
 * What these guard against is all invisible on screen: a Skardu hotel
 * shown as if it were at Attabad Lake, a thin page offered to Google,
 * a canonical pointing somewhere else, a slug that can never be reached.
 * ============================================================ */

function page(over: Partial<LandingPage> = {}): LandingPage {
  return rowToLandingPage({
    id: "1",
    slug: "attabad-lake",
    kind: "destination",
    name: "Attabad Lake, Hunza",
    keyword: "attabad lake",
    filter_places: ["attabad"],
    fallback_places: ["hunza"],
    sections: ["hotels", "tours", "guides", "cars"],
    status: "published",
    robots_index: true,
    ...over,
  } as Record<string, unknown>);
}

let n = 0;
function listing(category: Listing["category"], location: string, title = "A listing", extra: Partial<Listing> = {}): Listing {
  n += 1;
  return {
    id: `l${n}`,
    title,
    category,
    categoryLabel: category,
    location,
    price: 1000,
    unit: "night",
    rating: 0,
    reviews: 0,
    image: "",
    ...extra,
  };
}

describe("slugs and addresses", () => {
  it("builds the two kinds of address", () => {
    expect(landingPath({ kind: "destination", slug: "attabad-lake" })).toBe("/destinations/attabad-lake");
    expect(landingPath({ kind: "page", slug: "skardu-trip" })).toBe("/skardu-trip");
  });

  it("turns a name into a slug", () => {
    expect(normalizeLandingSlug(" Attabad Lake, Hunza ")).toBe("attabad-lake-hunza");
    expect(normalizeLandingSlug("Gilgit–Baltistan  Tourism!")).toBe("gilgit-baltistan-tourism");
  });

  it("refuses slugs that could never be reached or are malformed", () => {
    expect(slugProblem("page", "about")).toMatch(/already used/);
    expect(slugProblem("page", "destinations")).toMatch(/already used/);
    expect(slugProblem("page", "Skardu Trip")).toMatch(/lowercase/);
    expect(slugProblem("page", "skardu--trip")).toMatch(/lowercase/);
    expect(slugProblem("destination", "")).toMatch(/Enter/);
  });

  it("accepts good slugs — and a reserved word is fine under /destinations", () => {
    expect(slugProblem("page", "skardu-trip")).toBeNull();
    expect(slugProblem("page", "best-travel-company-in-gilgit-baltistan")).toBeNull();
    expect(slugProblem("destination", "map")).toBeNull();
  });
});

describe("the H1 and the title tag", () => {
  it("places a destination in the region", () => {
    expect(landingH1(page())).toBe("Attabad Lake, Hunza — Gilgit-Baltistan, Pakistan");
  });

  it("does not repeat a region the name already contains", () => {
    expect(landingH1(page({ kind: "page", name: "Gilgit-Baltistan Tourism" }))).toBe("Gilgit-Baltistan Tourism");
    expect(landingH1(page({ kind: "page", name: "Best Travel Company in Gilgit Baltistan" }))).toBe(
      "Best Travel Company in Gilgit Baltistan"
    );
    expect(landingH1(page({ name: "Gilgit-Baltistan" }))).toBe("Gilgit-Baltistan, Pakistan");
  });

  it("uses an admin-written H1 exactly", () => {
    expect(landingH1(page({ h1: "Babusar Top, Pakistan" }))).toBe("Babusar Top, Pakistan");
  });

  it("falls back to a keyword-first title under 60 characters", () => {
    const t = landingTitle(page({ seo_title: null }));
    expect(t.startsWith("Attabad Lake")).toBe(true);
    expect(t.length).toBeLessThan(60);
    const long = landingTitle(page({ seo_title: null, name: "Best Travel Company in Gilgit-Baltistan" }));
    expect(long.length).toBeLessThan(60);
  });
});

describe("which listings belong to a place", () => {
  it("matches on location, case-insensitively", () => {
    expect(listingMatchesPlaces(listing("hotels", "SKARDU"), ["skardu"])).toBe(true);
    expect(listingMatchesPlaces(listing("hotels", "Skardu, Hunza"), ["hunza"])).toBe(true);
  });

  it("matches a place named in the title as whole words", () => {
    expect(listingMatchesPlaces(listing("tours", "Skardu", "Deosai Jeep Safari"), ["deosai"])).toBe(true);
    expect(listingMatchesPlaces(listing("tours", "Skardu", "3 Days Skardu-Deosai Tour"), ["deosai"])).toBe(true);
    /* "basho" must not match inside another word. */
    expect(listingMatchesPlaces(listing("tours", "Skardu", "Bashological Tours"), ["basho"])).toBe(false);
  });

  it("does not treat the region as the city of Gilgit", () => {
    expect(listingMatchesPlaces(listing("hotels", "Gilgit Baltistan"), ["gilgit"])).toBe(false);
    expect(listingMatchesPlaces(listing("hotels", "Gilgit"), ["gilgit"])).toBe(true);
  });

  it("matches nothing when no place is given", () => {
    expect(listingMatchesPlaces(listing("hotels", "Skardu"), [])).toBe(false);
    expect(listingMatchesPlaces(listing("hotels", "Skardu"), ["  "])).toBe(false);
  });
});

describe("sections are never silently wrong and never needlessly empty", () => {
  const feed = [
    listing("hotels", "Attabad"),
    listing("hotels", "Hunza"),
    listing("tours", "Hunza"),
    listing("guides", "Skardu"),
  ];
  const built = buildSections(page(), feed);
  const mode = (k: string) => built.find((s) => s.def.key === k)!;

  it("keeps the page's own section order", () => {
    expect(built.map((s) => s.def.key)).toEqual(["hotels", "tours", "guides", "cars"]);
  });

  it("exact: listings for the place itself, and only those", () => {
    expect(mode("hotels").mode).toBe("exact");
    expect(mode("hotels").items.map((l) => l.location)).toEqual(["Attabad"]);
  });

  it("fallback: says so when the cards come from the fallback place", () => {
    expect(mode("tours").mode).toBe("fallback");
    expect(mode("tours").items).toHaveLength(1);
  });

  it("region: says so when the cards come from anywhere in the region", () => {
    expect(mode("guides").mode).toBe("region");
    expect(mode("guides").items[0].location).toBe("Skardu");
  });

  it("empty: only when REGO has nothing of that kind at all", () => {
    expect(mode("cars").mode).toBe("empty");
    expect(mode("cars").items).toHaveLength(0);
  });

  it("counts only the place's own listings", () => {
    expect(exactListingCount(page(), feed)).toBe(1);
  });

  it("a page with no places covers the whole region as exact", () => {
    const region = page({ filter_places: [], fallback_places: [], sections: ["hotels", "guides"] });
    const b = buildSections(region, feed);
    expect(b.every((s) => s.mode === "exact")).toBe(true);
    expect(exactListingCount(region, feed)).toBe(3);
  });

  it("puts featured listings first and caps a section at eight", () => {
    const many = Array.from({ length: 11 }, (_, i) =>
      listing("hotels", "Attabad", `H${i}`, { featured: i === 9 })
    );
    const s = buildSections(page({ sections: ["hotels"] }), many)[0];
    expect(s.total).toBe(11);
    expect(s.items).toHaveLength(8);
    expect(s.items[0].title).toBe("H9");
  });

  it("maps stays, cars and companies to the right categories", () => {
    const mixed = [
      listing("homestays", "Attabad"),
      listing("hostels", "Attabad"),
      listing("vehicle-rental", "Attabad"),
      listing("transport", "Attabad"),
      listing("travel-companies", "Attabad"),
    ];
    const b = buildSections(page({ sections: ["hotels", "cars", "companies"] }), mixed);
    expect(b.map((s) => s.total)).toEqual([2, 2, 1]);
  });
});

describe("indexability — the page and the sitemap ask the same function", () => {
  const base = { status: "published" as const, robotsIndex: true };

  it("a draft is never indexed", () => {
    expect(decideLandingIndex({ ...base, status: "draft", exactListings: 50, contentChars: 5000 }).index).toBe(false);
  });

  it("an admin's noindex is respected", () => {
    expect(decideLandingIndex({ ...base, robotsIndex: false, exactListings: 50, contentChars: 5000 }).index).toBe(false);
  });

  it("a thin page is not indexed, and the reason says what to do", () => {
    const d = decideLandingIndex({ ...base, exactListings: 1, contentChars: 220 });
    expect(d.index).toBe(false);
    expect(d.reason).toMatch(/guide article/);
  });

  it("three own listings earn indexing", () => {
    expect(decideLandingIndex({ ...base, exactListings: 3, contentChars: 0 }).index).toBe(true);
  });

  it("a written guide earns indexing", () => {
    expect(decideLandingIndex({ ...base, exactListings: 0, contentChars: 300 }).index).toBe(true);
  });

  it("counts intro, article and answered FAQ — not titles", () => {
    const p = page({
      intro: "a".repeat(100),
      article: "b".repeat(150),
      faq: [{ q: "c".repeat(20), a: "d".repeat(29) }, { q: "unanswered", a: "" }],
      seo_title: "x".repeat(100),
    } as Partial<LandingPage>);
    /* 100 + 1 + 150 + 1 + (20 + 1 + 29) */
    expect(landingContentChars(p)).toBe(302);
  });
});

describe("on-page SEO checklist", () => {
  const good = page({
    seo_title: "Attabad Lake, Hunza: Hotels, Tours & Guides | REGO",
    meta_description:
      "Visiting Attabad Lake in Hunza? Find hotels, tour packages, local guides and car rentals near Attabad Lake on REGO, the Gilgit-Baltistan marketplace.",
    intro: "Attabad Lake is in Hunza. More text follows here.",
    article: "## How to reach Attabad Lake\n\nText.\n\n### By road\n\n- one\n- two",
    hero_image: "https://res.cloudinary.com/x/image/upload/a.jpg",
    hero_alt: "Attabad Lake from the Karakoram Highway",
    faq: [1, 2, 3, 4].map((i) => ({ q: `Q${i}?`, a: `A${i}.` })),
  } as Partial<LandingPage>);

  it("passes a page that follows the brief", () => {
    expect(seoChecklist(good).filter((c) => !c.ok).map((c) => c.label)).toEqual([]);
  });

  it("treats hyphens and spaces alike", () => {
    const p = page({
      kind: "page",
      slug: "gilgit-baltistan-tourism",
      name: "Gilgit-Baltistan Tourism",
      keyword: "gilgit baltistan tourism",
      seo_title: "Gilgit-Baltistan Tourism: Hotels, Tours & Guides | REGO",
    });
    const byLabel = Object.fromEntries(seoChecklist(p).map((c) => [c.label, c.ok]));
    expect(byLabel["SEO title starts with the keyword"]).toBe(true);
    expect(byLabel["Keyword in the H1"]).toBe(true);
    expect(byLabel["Keyword in the URL slug"]).toBe(true);
  });

  it("flags what is missing on a bare page", () => {
    const failing = seoChecklist(page()).filter((c) => !c.ok).map((c) => c.label);
    expect(failing).toContain("Hero photo uploaded");
    expect(failing).toContain("Keyword in one H2 of the article");
    expect(failing.some((l) => l.startsWith("4–6 FAQ"))).toBe(true);
  });

  it("reads H2s from the article", () => {
    expect(articleH2s("## One\ntext\n### Sub\n# Two")).toEqual(["One", "Two"]);
  });
});

describe("rows from the database", () => {
  it("survives nulls and unknown values", () => {
    const p = rowToLandingPage({ slug: "x-y", name: "X", keyword: "x", faq: null, sections: ["flights", "hotels"], kind: "weird", status: "weird" });
    expect(p.kind).toBe("destination");
    expect(p.status).toBe("draft");
    expect(p.sections).toEqual(["hotels"]);
    expect(p.faq).toEqual([]);
    expect(p.filter_places).toEqual([]);
    expect(p.robots_index).toBe(true);
  });

  it("drops FAQ entries without both a question and an answer", () => {
    const p = rowToLandingPage({ faq: [{ q: "Q?", a: "A." }, { q: "Q2?" }, "junk"] });
    expect(p.faq).toEqual([{ q: "Q?", a: "A." }]);
  });
});

describe("related destinations", () => {
  const candidates = mergeDestinationCandidates(
    [{ slug: "attabad-lake", name: "Attabad Lake, Hunza" }, { slug: "khaplu", name: "Khaplu, Ghanche" }],
    [{ slug: "skardu", name: "SKARDU" }, { slug: "khaplu", name: "Khaplu (old)" }]
  );

  it("never lists the page itself, and lists each destination once", () => {
    const links = relatedLinks(page(), candidates);
    expect(links.map((l) => l.href)).toEqual(["/destinations/khaplu", "/destinations/skardu"]);
    expect(links[0].name).toBe("Khaplu");
  });

  it("puts the admin's chosen slugs first, in order", () => {
    const links = relatedLinks(page({ related_slugs: ["skardu", "missing"] }), candidates);
    expect(links.map((l) => l.href)).toEqual(["/destinations/skardu", "/destinations/khaplu"]);
  });

  it("a topic page may link to a destination with the same slug", () => {
    const links = relatedLinks(page({ kind: "page", slug: "skardu" }), candidates);
    expect(links.map((l) => l.href)).toContain("/destinations/skardu");
  });
});

describe("<head> for a keyword page", () => {
  const feed = [listing("hotels", "Attabad"), listing("hotels", "Attabad"), listing("tours", "Attabad")];

  it("canonical is the page's own address", () => {
    const m = landingMetadata(page(), feed);
    expect(String(m.alternates?.canonical)).toMatch(/\/destinations\/attabad-lake$/);
    expect(String((m.openGraph as { url?: unknown }).url)).toBe(String(m.alternates?.canonical));
    const root = landingMetadata(page({ kind: "page", slug: "skardu-trip" }), feed);
    expect(String(root.alternates?.canonical)).toMatch(/\/skardu-trip$/);
  });

  it("the title is absolute — the layout must not append the brand again", () => {
    const m = landingMetadata(page({ seo_title: "Attabad Lake, Hunza: Hotels, Tours & Guides | REGO" }), feed);
    expect(m.title).toEqual({ absolute: "Attabad Lake, Hunza: Hotels, Tours & Guides | REGO" });
  });

  it("a thin page says noindex; a failed listings load never causes indexing", () => {
    const thin = landingMetadata(page(), [listing("hotels", "Attabad")]);
    expect((thin.robots as { index?: boolean }).index).toBe(false);
    const feedDown = landingMetadata(page(), null);
    expect((feedDown.robots as { index?: boolean }).index).toBe(false);
  });

  it("joins fallback places into a readable phrase", () => {
    expect(joinPlaces(["skardu"])).toBe("Skardu");
    expect(joinPlaces(["chilas", "gilgit"])).toBe("Chilas and Gilgit");
    expect(joinPlaces(["a", "b", "c"])).toBe("A, B and C");
  });
});

describe("photo credits", () => {
  it("keeps the credit and an http(s) source link", () => {
    const p = rowToLandingPage({
      hero_credit: " Photo: A. Person, CC BY-SA 4.0, via Wikimedia Commons ",
      hero_credit_url: "https://commons.wikimedia.org/wiki/File:X.jpg",
    });
    expect(p.hero_credit).toBe("Photo: A. Person, CC BY-SA 4.0, via Wikimedia Commons");
    expect(p.hero_credit_url).toBe("https://commons.wikimedia.org/wiki/File:X.jpg");
  });

  it("drops a source link that is not a plain web address", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "commons.wikimedia.org/x", ""]) {
      expect(rowToLandingPage({ hero_credit_url: bad }).hero_credit_url).toBeNull();
    }
  });

  it("is null when the columns do not exist yet", () => {
    const p = rowToLandingPage({ slug: "x-y" });
    expect(p.hero_credit).toBeNull();
    expect(p.hero_credit_url).toBeNull();
  });
});

describe("article outline (the 'On this page' links)", () => {
  it("lists h2 headings with stable ids, and skips h3s", async () => {
    const { outlineOf } = await import("@/lib/markdown-outline");
    const text = "## How Attabad Lake was formed\n\ntext\n\n### A sub-heading\n\n## The tunnels on the [Karakoram Highway](/x)\n\n## When to go";
    expect(outlineOf(text, 0)).toEqual([
      { id: "how-attabad-lake-was-formed", text: "How Attabad Lake was formed" },
      { id: "the-tunnels-on-the-karakoram-highway", text: "The tunnels on the Karakoram Highway" },
      { id: "when-to-go", text: "When to go" },
    ]);
  });

  it("gives a repeated heading its own id", async () => {
    const { outlineOf } = await import("@/lib/markdown-outline");
    expect(outlineOf("## When to go\n\n## When to go", 0).map((h) => h.id)).toEqual([
      "when-to-go",
      "when-to-go-2",
    ]);
  });

  it("ignores headings inside a code block", async () => {
    const { outlineOf } = await import("@/lib/markdown-outline");
    expect(outlineOf("```\n## not a heading\n```\n\n## Real", 0).map((h) => h.text)).toEqual(["Real"]);
  });

  it("with the blog's offset, '# Title' is the h2", async () => {
    const { outlineOf } = await import("@/lib/markdown-outline");
    expect(outlineOf("# Title\n\n## Sub", 1).map((h) => h.text)).toEqual(["Title"]);
  });
});

describe("links written into article text", () => {
  it("turns our own full addresses into paths", async () => {
    const { internalPath } = await import("@/lib/markdown-outline");
    expect(internalPath("https://rego.services/blog-news/hotels-in-skardu")).toBe("/blog-news/hotels-in-skardu");
    expect(internalPath("https://www.rego.services/map?x=1#top")).toBe("/map?x=1#top");
    expect(internalPath("https://rego.pk")).toBe("/");
  });

  it("points a moved page at its current address", async () => {
    const { internalPath } = await import("@/lib/markdown-outline");
    expect(internalPath("/destinations/hunza")).toBe("/destinations/hunza-valley");
    expect(internalPath("https://rego.services/destinations/hunza/")).toBe("/destinations/hunza-valley");
    expect(internalPath("/destinations/hunza?category=hotels")).toBe("/destinations/hunza-valley?category=hotels");
    expect(internalPath("/destinations/hunza-valley")).toBe("/destinations/hunza-valley");
  });

  it("leaves other websites and look-alike domains alone", async () => {
    const { internalPath } = await import("@/lib/markdown-outline");
    for (const u of ["https://example.com/x", "https://rego.services.evil.com/x", "https://notrego.pk/", "mailto:a@b.c"]) {
      expect(internalPath(u)).toBe(u);
    }
  });
});
