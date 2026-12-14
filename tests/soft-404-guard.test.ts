import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/* ============================================================
 * Soft-404 guard — a static check over the route tree.
 *
 * loading.tsx is a Suspense boundary around its page AND every
 * child segment. Once it starts streaming the HTTP status is 200,
 * so a notFound() / redirect() thrown inside it is too late: the
 * visitor sees "not found", the crawler sees 200.
 *
 * Dec 2026: /listings/<missing>, /destinations/<missing> and
 * /categories/<missing> all answered 200 for exactly this reason,
 * and five such listing URLs were in the sitemap.
 *
 * The rule enforced here: a page that calls notFound() or
 * redirect() must not have a loading.tsx at or above it — unless a
 * layout.tsx between the two (or beside the loading file) performs
 * the check first, which is how the destination and category pages
 * keep their skeletons.
 * ============================================================ */

const APP = path.join(process.cwd(), "src", "app");

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name === "page.tsx") out.push(p);
  }
  return out;
}

const THROWS = /\b(notFound|redirect|permanentRedirect)\s*\(/;

/** Directories from the page's own folder up to src/app, nearest first. */
function ancestors(pageFile: string): string[] {
  const dirs: string[] = [];
  let d = path.dirname(pageFile);
  while (d.startsWith(APP)) {
    dirs.push(d);
    if (d === APP) break;
    d = path.dirname(d);
  }
  return dirs;
}

describe("no loading.tsx above a page that can 404 or redirect", () => {
  const pages = walk(APP).filter((f) => THROWS.test(fs.readFileSync(f, "utf8")));

  it("finds pages to check", () => {
    expect(pages.length).toBeGreaterThan(5);
  });

  it.each(pages.map((f) => [path.relative(APP, f).replace(/\\/g, "/"), f]))("%s", (_name, file) => {
    for (const dir of ancestors(file as string)) {
      const loading = path.join(dir, "loading.tsx");
      if (!fs.existsSync(loading)) continue;
      /* A layout in the SAME folder as the loading file renders outside its
         Suspense boundary; if it does the existence check, the status is
         decided before anything streams. */
      const layout = path.join(dir, "layout.tsx");
      const guarded = fs.existsSync(layout) && THROWS.test(fs.readFileSync(layout, "utf8"));
      expect(
        guarded,
        `${path.relative(APP, loading)} wraps this page in Suspense, so its notFound()/redirect() returns HTTP 200. ` +
          `Move the loading file into a route group, or check in a layout.tsx beside it.`
      ).toBe(true);
    }
  });
});
