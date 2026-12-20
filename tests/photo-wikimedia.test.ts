import { describe, expect, it } from "vitest";

import { photo } from "@/lib/utils";

/* Wikimedia Commons serves thumbnails at a fixed set of widths. photo()
   moves a stored 1920px address to the smallest of those that covers the
   size being drawn, so a card does not download a hero-sized file. */
describe("photo() — Wikimedia Commons thumbnails", () => {
  const stored =
    "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Attabad_Lake%2CGojal.jpg/1920px-Attabad_Lake%2CGojal.jpg";
  const at = (w: number) => stored.replace("/1920px-", `/${w}px-`);

  it("picks the smallest served width that covers the request", () => {
    expect(photo(stored, 300)).toBe(at(330));
    expect(photo(stored, 400)).toBe(at(500));
    expect(photo(stored, 700)).toBe(at(960));
    expect(photo(stored, 1080)).toBe(at(1280));
    expect(photo(stored, 1600)).toBe(at(1920));
  });

  it("never asks for more than 1920px", () => {
    expect(photo(stored, 4000)).toBe(at(1920));
  });

  it("works for the thumb. host and leaves the file name alone", () => {
    const t = stored.replace("upload.wikimedia.org", "thumb.wikimedia.org");
    expect(photo(t, 700)).toBe(t.replace("/1920px-", "/960px-"));
  });

  it("leaves a full-size Commons file (not a thumbnail) untouched", () => {
    const original = "https://upload.wikimedia.org/wikipedia/commons/d/d4/Attabad_Lake%2CGojal.jpg";
    expect(photo(original, 700)).toBe(original);
  });

  it("is not treated as a stock placeholder", () => {
    expect(photo(stored, 700)).not.toBe("/no-photo.svg");
  });
});
