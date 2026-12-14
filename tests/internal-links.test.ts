import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

import { getCategory } from "@/lib/data";
import { categoryRedirect } from "@/lib/category-routing";

/* ============================================================
 * Hard-coded /categories/<slug> links must point at a real page.
 *
 * Dec 2026 audit found, on every page of the site:
 *   • footer links to /categories/camping, /vehicle-recovery and
 *     /festivals — URLs that only redirect to another module;
 *   • the 404 page linking to /categories/tour-packages, a slug
 *     that does not exist (the 404 page linked to a 404).
 *
 * A link through a redirect wastes crawl budget and a link to a
 * missing page wastes the visitor. This walks the source for every
 * literal /categories/<slug> and checks it against the same two
 * functions the router uses.
 * ============================================================ */

const SRC = path.join(process.cwd(), "src");

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(e.name)) out.push(p);
  }
  return out;
}

const found: [string, string][] = [];
for (const file of walk(SRC)) {
  const text = fs.readFileSync(file, "utf8");
  /* Only quoted literals — `/categories/${slug}` templates are built from
     the category list itself and cannot name a slug that is not in it. */
  for (const m of text.matchAll(/["'`]\/categories\/([a-z0-9-]+)(?:[?#][^"'`]*)?["'`]/g)) {
    found.push([m[1], path.relative(SRC, file).replace(/\\/g, "/")]);
  }
}

describe("hard-coded category links", () => {
  it("finds some", () => {
    expect(found.length).toBeGreaterThan(5);
  });

  it.each(found)("/categories/%s (in %s) is a real, non-redirecting page", (slug) => {
    expect(getCategory(slug), `"${slug}" is not a category slug`).toBeTruthy();
    expect(categoryRedirect(slug), `"${slug}" only redirects — link to its target instead`).toBeNull();
  });
});
