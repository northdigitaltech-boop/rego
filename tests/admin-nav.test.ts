import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ADMIN_NAV, tabFromHash } from "@/components/admin/admin-nav";

const items = ADMIN_NAV.flatMap((g) => g.items);

describe("admin menu", () => {
  it("lists every section once", () => {
    const ids = items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a screen for every tab, and a tab for every screen", () => {
    const src = readFileSync("src/components/dashboard/admin-dashboard.tsx", "utf8");
    const screens = new Set([...src.matchAll(/\{tab === "([a-z-]+)" &&/g)].map((m) => m[1]));
    const tabs = new Set(items.filter((i) => !i.href).map((i) => i.id as string));
    expect([...tabs].filter((t) => !screens.has(t))).toEqual([]);
    expect([...screens].filter((t) => !tabs.has(t))).toEqual([]);
  });

  it("reads the section from the address and ignores anything else", () => {
    expect(tabFromHash("#approvals")).toBe("approvals");
    expect(tabFromHash("#flights")).toBeNull();
    expect(tabFromHash("#nope")).toBeNull();
    expect(tabFromHash("")).toBeNull();
  });
});
