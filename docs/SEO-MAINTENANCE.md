# REGO — SEO maintenance

## The rules the site now enforces by itself

| Rule | Enforced by |
|---|---|
| A listing is in the sitemap only if its page says "index" (name + location + real photo, approved) | `lib/sitemap-listings.ts` → `listingIndexability()` |
| A "‹service› in ‹place›" page is indexed at 3+ listings of that service there, or when an admin switches it on and it has listings or 300+ characters of written content | `lib/location-service-page.ts` → `decideServicePage()` — used by the page, the sitemap and the admin editor |
| A missing page answers 404, not 200 | route groups + layouts; `tests/soft-404-guard.test.ts` |
| An admin-typed canonical is used only if it resolves | `lib/blog-canonical.ts`, `safeLocationCanonical()` |
| Hard-coded `/categories/…` links point at real, non-redirecting pages | `tests/internal-links.test.ts` |
| Every public page declares a canonical | `tests/canonical-coverage.test.ts` |

If you add a page, a listing type or a `loading.tsx`, run `npm test` — these
tests fail by name when a rule is broken.

## Routine

**After every deploy**

```bash
npm run seo:audit
```

Zero errors expected. An error names the URL and the reason.

**Weekly (10 minutes, Search Console)**

- Pages → Indexed: is the number rising?
- Pages → Why pages aren't indexed: any *new* reason, or a count that jumped?
- Sitemaps: "Success", and discovered URLs ≈ the audit's count.
- Performance → Queries: note which destination/service pages get impressions.

**Monthly**

- Core Web Vitals report (field data appears once the site has enough visitors).
- Listings without a location or a real photo (they are noindex): Admin → Verification.
- Blog: update dated articles (road status) or mark them clearly as archived.

## For partners and admins — what makes a page indexable

- **Listing:** name, location, and at least one real photo (not a stock image). A longer description and a price improve the snippet.
- **Service page** ("Hotels in Hunza"): appears once one listing exists there; is indexed at three. To rank better, write an intro, a body and 3–5 real FAQs in Admin → Market & Area Management → SEO tab (needs the area to be set up there).
- **Destination page:** fill tagline, description and attractions; add an area + SEO text.

## Analytics events available in GA4

`search` · `view_item` · `destination_view` · `begin_checkout` (hotel booking
started) · `booking_completed` (with `service`) · `phone_click` ·
`whatsapp_click`. Mark the important ones as **Key events** in GA4 → Admin →
Events (`booking_completed` first). They only carry labels — no names,
numbers or typed text — and obey the cookie banner.

Note: hits currently go to GA4 property **G-0YCS02CQX1**. If the property you
open in Google Analytics is `G-DT6LKTLVMS`, you are looking at the wrong one
(or `NEXT_PUBLIC_GA_ID` in Vercel needs changing). Check once.

## Not done in this pass — recommended next 30 days

**Week 1 — after go-live**
1. Deploy, run the audits, do the Search Console steps (SEO-DEPLOYMENT.md §4).
2. Complete the two listings that are noindex; clear the stale article canonical.
3. Create a Google Business Profile and social profiles; send the URLs to be added to `socialLinks` in `src/lib/site.ts` (they feed the Organization `sameAs` markup — currently empty, which is one reason AI assistants do not recognise "REGO").

**Week 2 — content for the pages that now exist**
4. Write unique intro + FAQs for the highest-value service pages: Hotels in Skardu / Hunza / Gilgit, Skardu and Hunza tour packages, Transport in Skardu. Real local detail, not templates.
5. Blog overlap — decide with data: in Search Console, compare queries for `skardu-road-status-today` vs `skardu-road-update-today-…`, and `skardu-tour-packages` vs `…-guide`. If two URLs get impressions for the same queries, keep the stronger one and set the other's canonical to it in the blog editor (the site now accepts that only for a published article).

**Week 3 — performance (measured, not yet optimised)**

Measured 14 Dec 2026 in a desktop browser, homepage: HTML 446 KB
uncompressed · ~1 MB JavaScript uncompressed in 32 files · 46 images · server
response ≈ 0.4 s. No Lighthouse/field figures are reported because the
PageSpeed API quota was exhausted on both attempts; run
https://pagespeed.web.dev on `/`, a listing and a destination and record LCP,
INP and CLS before changing anything. Likely gains, in order:
6. Homepage payload: fewer listing rows rendered on first load (render lower rows when scrolled near), which cuts both HTML and images.
7. Defer non-critical client components below the fold with `next/dynamic`.
8. Check the hero image is the LCP element and is preloaded at the right size on mobile.

**Week 4 — structure**
9. Visible breadcrumbs + `BreadcrumbList` on listing pages (Home › Hotels › Name).
10. `ItemList` markup on category and service pages, built from the listings shown.
11. Service pages for activities / events / co-working / roadside currently show the general listings browser (those modules have their own tables). Either give them a proper filtered list or keep them noindex — they are noindex today unless an admin adds content.
12. Fix the 9 stale unit tests so `npm test` is fully green and can gate deploys.

## What this work does not promise

Indexing, rankings and traffic are Google's decisions. These changes remove
technical reasons for Google to skip or distrust pages; they do not guarantee
any position or any citation by an AI assistant.
