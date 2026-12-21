import { describe, expect, it } from "vitest";

import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITLE_MAX, buildMetadata, fitDescription, fitTitle } from "@/lib/seo";
import { listingDescription, listingTitle } from "@/lib/listing-seo";

/* Site audit, 20 Dec 2026: 20 descriptions too long, 29 too short, 3 titles
   too long. These keep the lengths inside the range whatever is typed into
   the admin or a listing form. */

describe("fitDescription", () => {
  it("leaves a description of a good length exactly as written", () => {
    const d = "Find expedition companies, mountain guides, high-altitude porters, cooks and camp staff for K2 and Nanga Parbat expeditions.";
    expect(fitDescription(d)).toBe(d);
  });

  it("cuts a long one at a whole word, with an ellipsis, within the limit", () => {
    const long = "Verified road conditions for Gilgit-Baltistan — Karakoram Highway, Gilgit–Skardu, Babusar Top, Chilas, Hunza, Astore, Deosai and Khunjerab Pass. Status, blockages, safety messages and alternative routes, with the source and time of every report.";
    const out = fitDescription(long);
    expect(out.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(out.endsWith("…")).toBe(true);
    expect(long.startsWith(out.slice(0, -1))).toBe(true);
    expect(/[\s,;:—–-]…$/.test(out)).toBe(false);
  });

  it("completes a short one with the tail, and only then", () => {
    const out = fitDescription("SARFARANGA JEEP SAFARI in SKARDU", "An activity in Skardu, Gilgit-Baltistan, offered by a local operator. See details on Rego.");
    expect(out.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(out.startsWith("SARFARANGA JEEP SAFARI in SKARDU. An activity")).toBe(true);
    const fine = "A".repeat(DESCRIPTION_MIN);
    expect(fitDescription(fine, "Tail.")).toBe(fine);
  });

  it("without a tail a short description is not padded", () => {
    expect(fitDescription("Short.")).toBe("Short.");
  });

  it("does not repeat a tail the text already contains, and tidies spaces", () => {
    expect(fitDescription("See details on Rego.", "See details on Rego.")).toBe("See details on Rego.");
    expect(fitDescription("  two   spaces \n here ")).toBe("two spaces here");
    expect(fitDescription(null, "Only the tail.")).toBe("Only the tail.");
  });

  it("buildMetadata never sends out more than 160 characters", () => {
    const m = buildMetadata({ title: "X", description: "word ".repeat(80), path: "/x" });
    expect(String(m.description).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(String(m.openGraph?.description).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });
});

describe("fitTitle", () => {
  it("leaves a title that fits", () => {
    expect(fitTitle("Rentals in Gilgit-Baltistan")).toBe("Rentals in Gilgit-Baltistan");
  });

  it("cuts a long one at a word, leaving room for the suffix", () => {
    const out = fitTitle("ShishkInn Lake Resort located at Attabad Lake in Hunza, Pakistan, and the", 7);
    expect(out.length).toBeLessThanOrEqual(TITLE_MAX - 7);
    expect(out.endsWith("…")).toBe(true);
    expect(out.startsWith("ShishkInn Lake Resort")).toBe(true);
  });
});

describe("listing titles and snippets", () => {
  it("a name that is too long by itself is cut at a word, not sent whole", () => {
    const t = listingTitle({ id: "x", name: "ShishkInn Lake Resort located at Attabad Lake in Hunza, Pakistan, and the", kind: "Hotel", location: "Hunza" });
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t.startsWith("ShishkInn Lake Resort")).toBe(true);
  });

  it("a generated snippet names the listing and is not a stub", () => {
    const d = listingDescription({ id: "x", name: "Baltistan Lens", kind: "Photographer", location: "skardu" });
    expect(d.startsWith("Baltistan Lens — Photographer in Skardu, Gilgit-Baltistan.")).toBe(true);
    expect(d.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it("two photographers in the same town no longer share one snippet", () => {
    const a = listingDescription({ id: "x", name: "Baltistan Lens", kind: "Photographer", location: "Skardu" });
    const b = listingDescription({ id: "x", name: "K2 Frames", kind: "Photographer", location: "Skardu" });
    expect(a).not.toBe(b);
  });

  it("the provider's own description still wins when there is enough of it", () => {
    const own = "A family-run guesthouse beside the lake with six rooms, home-cooked Balti food and a garden.";
    expect(listingDescription({ id: "x", name: "Lake House", kind: "Hotel", location: "Skardu", text: own })).toBe(own);
  });
});
