import { beforeEach, describe, expect, it, vi } from "vitest";

import { destinationFor, forgetDestination, readDestination, rememberDestination, safePath } from "@/lib/after-sign-in";

const base = { role: "traveler" as const, isStaff: false, newPartner: false, asked: "" };

describe("where Google sign-in leads", () => {
  it("takes a new provider to their registration, whatever page they came from", () => {
    expect(destinationFor({ ...base, role: "partner", newPartner: true })).toBe("/dashboard");
    expect(destinationFor({ ...base, role: "partner", newPartner: true, asked: "/listings/x" })).toBe("/dashboard");
  });
  it("takes everyone else where email sign-in does", () => {
    expect(destinationFor({ ...base, role: "partner" })).toBe("/dashboard");
    expect(destinationFor(base)).toBe("/dashboard");
    expect(destinationFor({ ...base, role: "admin" })).toBe("/admin");
    expect(destinationFor({ ...base, isStaff: true })).toBe("/portal");
  });
  it("returns a traveller to the booking they were making", () => {
    expect(destinationFor({ ...base, asked: "/listings/abc#book" })).toBe("/listings/abc#book");
  });
  it("does not send a traveller to the team portal", () => {
    expect(destinationFor({ ...base, asked: "/portal" })).toBe("/dashboard");
  });
  it("never leaves the site, and never loops to sign-in", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/signin?x=1", "/signup", "", null]) {
      expect(safePath(bad)).toBe("");
    }
    expect(safePath("/signings")).toBe("/signings");
  });
});

describe("the note left before going to Google", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  it("is kept until used", () => {
    expect(readDestination()).toBeNull();
    rememberDestination("/listings/a");
    expect(readDestination()).toEqual({ to: "/listings/a" });
    forgetDestination();
    expect(readDestination()).toBeNull();
  });
  it("is ignored once old", () => {
    rememberDestination("");
    expect(readDestination()).toEqual({ to: "" });
    vi.useFakeTimers({ now: Date.now() + 21 * 60_000 });
    expect(readDestination()).toBeNull();
    vi.useRealTimers();
  });
});
