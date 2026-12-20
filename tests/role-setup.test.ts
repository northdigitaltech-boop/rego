import { describe, expect, it } from "vitest";

import { isRoleChosen } from "@/lib/role-setup";

describe("isRoleChosen — who is asked 'Traveller or Partner?'", () => {
  it("asks a brand-new OAuth account (no metadata role, profile still 'customer')", () => {
    expect(isRoleChosen({ metaRole: undefined, profileRead: true, profileRole: "customer" })).toBe(false);
    expect(isRoleChosen({ metaRole: undefined, profileRead: true, profileRole: null })).toBe(false);
    expect(isRoleChosen({ metaRole: "", profileRead: true, profileRole: "traveler" })).toBe(false);
  });

  it("never asks an account whose profile already has a real role", () => {
    for (const role of ["admin", "partner", "Admin", " partner "]) {
      expect(isRoleChosen({ metaRole: undefined, profileRead: true, profileRole: role })).toBe(true);
    }
  });

  it("never asks because the profile could not be read", () => {
    expect(isRoleChosen({ metaRole: undefined, profileRead: false, profileRole: null })).toBe(true);
  });

  it("does not ask again once metadata carries a role", () => {
    expect(isRoleChosen({ metaRole: "traveler", profileRead: true, profileRole: "customer" })).toBe(true);
    expect(isRoleChosen({ metaRole: "partner", profileRead: false, profileRole: null })).toBe(true);
  });
});
