# REGO — SEO fixes (branch `seo-audit-dec`)

Problem numbers refer to `SEO-AUDIT.md`. **Nothing here is deployed yet.**
"Verified" below means verified locally (type-check + unit tests); production
verification is a step in `SEO-DEPLOYMENT.md`.

## What was changed

| # | Fix | Where |
|---|---|---|
| C1, C2, C4 | Sitemap listing URLs come from `sitemapListings()`, which judges each row with the page's own `listingIndexability()` on the same columns. Transport **provider** ids are gone (there is no key that accepts them); transport **services** and tour-company vehicles are added. | `lib/sitemap-listings.ts`, `lib/listing-seo-fields.ts`, `app/sitemap.ts`, `app/listings/[id]/page.tsx` |
| C3 | Real 404s and real redirects. Skeletons moved into route groups so they no longer wrap child routes; destination and category existence checks moved into layouts, which run before anything streams. Category redirects are now HTTP 308. | `app/listings/(browse)/`, `app/destinations/[slug]/(overview)/` (+`layout.tsx`), `app/categories/[slug]/(view)/` (+`layout.tsx`) |
| C5 | An admin-typed article canonical is used only if it resolves: the article itself, another **published** article, or an https URL on another site. Otherwise the article's own URL. The sitemap skips articles that are canonical to another page. | `lib/blog-canonical.ts`, `app/blog-news/[slug]/page.tsx`, `app/sitemap.ts` |
| C6 | New index rule for "‹service› in ‹place›" pages: counts listings **of that service in that place**; with no saved SEO settings the page is indexed automatically at 3+ listings and noindex below; once settings are saved the admin's "Allow indexing" switch decides. | `lib/location-service-page.ts`, `lib/location-seo.ts`, `app/destinations/[slug]/[service]/page.tsx` |
| C7 | The sitemap lists service pages by resolving them the way the page does and calling the same decision function. | `app/sitemap.ts` |
| H1 | A destination without a configured area gets a service page for each service that has **at least one real listing** there (noindex until 3). The destination page links to them. Configured areas are unchanged. | `lib/location-service-page.ts`, both destination pages |
| H2 | `/about` first heading is an `<h1>` (same styling). | `components/about/about-rego.tsx` |
| H3 | Footer, 404 page and homepage activity tiles link straight to real pages. Two more destinations in the footer. | `components/layout/footer.tsx`, `app/not-found.tsx`, `components/home/curated-sections.tsx` |
| H4 | Destination descriptions: capitals → sentence case; always end on a full sentence. | `lib/seo-copy.ts` |
| H5 | Category share image restored. | `app/categories/[slug]/(view)/page.tsx` |
| H6 | Homepage title `Gilgit Baltistan Tourism \| Hotels, Tours & Guides \| REGO`; description as briefed. | `app/page.tsx` |
| — | Service pages: unique title/description templates, tidy place names, and a line of real numbers ("6 listings, from PKR 4,500 per night") computed from the listings shown. | `lib/seo-copy.ts`, service page |
| — | Admin canonical on destination pages honoured only for `/destinations/…` paths. | `lib/location-seo.ts` |
| — | Admin SEO editor: verdict uses the same per-service count; explains automatic indexing; opening an auto-indexed page starts with "Allow indexing" on, so saving a title cannot silently de-index it. | `components/dashboard/seo-editor.tsx` |
| — | Analytics events (labels only, Consent Mode respected): `search`, `view_item`, `destination_view`, `begin_checkout`, `booking_completed`, `phone_click`, `whatsapp_click`. | `lib/ga-events.ts`, `components/analytics/google-analytics.tsx`, booking libs |
| — | `npm run seo:audit` — fetches every sitemap URL and checks status, title, description, canonical, robots, H1, JSON-LD, duplicates, and that missing pages answer 404. | `scripts/seo-sitemap-audit.mjs` |

### Deliberately not changed

- **Homepage H1.** It already reads "Gilgit Baltistan Tourism Marketplace" and is part of the hero design; replacing it is a visual change that needs your approval.
- **robots.txt** and AI-crawler rules.
- **No noindex was removed by hand.** Pages become indexable only by passing the rule above.
- **Blog articles** were not merged, renamed or deleted.
- **Performance.** Measured, not optimised in this pass (see SEO-MAINTENANCE.md).
- **No database changes.** No migration is needed.

## Files

**New (18):** `lib/listing-seo-fields.ts` · `lib/sitemap-listings.ts` ·
`lib/location-service-page.ts` · `lib/blog-canonical.ts` · `lib/ga-events.ts` ·
`lib/destinations-cached.ts` · `app/destinations/[slug]/(overview)/layout.tsx` ·
`app/categories/[slug]/(view)/layout.tsx` · `app/listings/(browse)/README.md` ·
`scripts/seo-sitemap-audit.mjs` · `scripts/lib/seo-audit-lib.mjs` · tests:
`sitemap-listings` · `blog-canonical` · `location-service-page` ·
`soft-404-guard` · `internal-links` · `ga-events` · `seo-audit-lib`

**Moved (6, content unchanged except imports):** `listings/{page,loading}.tsx`
→ `listings/(browse)/` · `destinations/[slug]/{page,loading}.tsx` →
`(overview)/` · `categories/[slug]/{page,loading}.tsx` → `(view)/`

**Modified:** `app/sitemap.ts` · `app/page.tsx` · `app/not-found.tsx` ·
`app/listings/[id]/page.tsx` · `app/blog-news/[slug]/page.tsx` ·
`app/destinations/[slug]/[service]/page.tsx` · `lib/location-seo.ts` ·
`lib/seo-copy.ts` · `lib/blog.ts` · 11 booking libs (one analytics line each) ·
`components/about/about-rego.tsx` · `components/layout/footer.tsx` ·
`components/home/{hero,curated-sections}.tsx` ·
`components/listings/hotel-profile.tsx` ·
`components/analytics/google-analytics.tsx` ·
`components/dashboard/seo-editor.tsx` · `package.json` · `.gitignore` ·
tests `canonical-coverage`, `destinations-content`

**Removed from git:** two stale `.fuse_hidden*` files in `components/layout/`.

## Before / after

| | Before (measured live, 14 Dec) | After |
|---|---|---|
| Sitemap URLs | 140 | **Not measured** — changes: −5 provider ids, −2 noindex companies, + indexable transport services and tour vehicles, + service pages with 3+ listings. Run `npm run seo:audit` after deploy. |
| Clean indexable sitemap URLs | 132 | Expected: every URL (the audit script exits non-zero otherwise) |
| Soft-404 route patterns | 4 | 0 expected — **verify on the preview** |
| Skardu service pages indexable | 1 of 14 | Those with 3+ listings of that service — count depends on live data |
| Service pages for other destinations | 0 | One per service with ≥1 real listing |
| Broken canonical | 1 | 0 (resolved in code; the stored value is ignored) |
| Pages without H1 (real pages) | 1 (`/about`) | 0 |

## Tests

| | Result |
|---|---|
| TypeScript (`tsc --noEmit`) | pass |
| ESLint on changed files | no new problems |
| New SEO tests (7 files) | **all pass** |
| Whole suite | 410 pass, **9 fail**. All 9 are older tests (`area-tree`, `booking-cancellation`, `partner-categories`, `photo`) in code this branch does not touch; they fail on `main` too. 4 `canonical-coverage` tests that failed on `main` now pass. |
| `next build` | **not run** — the sandbox cannot build this project. The Vercel preview build is the build check. |
| Booking / provider / sign-in flows | **not exercised in a browser.** Booking code changed by one analytics line per function (the insert is awaited once and returned unchanged). Click through one booking on the preview. |
