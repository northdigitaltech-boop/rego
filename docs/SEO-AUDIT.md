# REGO — Technical SEO audit (December 2026)

**Site:** https://rego.services · **Audited:** 14 Dec 2026 · **Branch with fixes:** `seo-audit-dec` (not deployed)

Everything under "Measured on production" was read from the live site on the
audit date. Nothing here claims a ranking, traffic or indexing change — only
Google Search Console can show those, after deployment.

## 1. Architecture (as found)

| Item | Value |
|---|---|
| Framework | Next.js 15.5 (App Router), React Server Components, ISR (`revalidate` 300–600 s) |
| Data | Supabase (Postgres + RLS); public pages read with the anon key |
| Hosting | Vercel; `main` deploys to production |
| Images | Cloudinary (`f_auto,q_auto`), self-hosted fonts |
| SEO plumbing | `lib/seo.ts` (`buildMetadata`), `lib/listing-seo.ts`, `lib/location-seo.ts`, `lib/seo-copy.ts`, `app/sitemap.ts`, `app/robots.ts`, JSON-LD components |
| Preferred host | `https://rego.services` (www and http redirect to it — verified) |
| Analytics | Google tag `GT-PH3F8V6Z` → GA4 `G-0YCS02CQX1` (observed on the wire), Ahrefs Analytics; Consent Mode v2 |

## 2. Measured on production (before)

Sitemap: **140 URLs**, all https, no duplicates, none redirecting.

| Check (all 140 sitemap URLs fetched) | Result |
|---|---|
| HTTP 200 | 140 |
| 200 but "Listing not found" (soft 404) | **5** |
| Says `noindex` but listed in the sitemap | **7** (the 5 above + 2 travel companies) |
| Canonical points at another URL | **1** (→ a URL that returns 404) |
| No `<h1>` | 6 (the 5 above + `/about`) |
| Duplicate titles | 1 group ("Listing not found — Rego" ×5) |
| **Clean, indexable URLs** | **132 of 140** |

Missing pages (should be 404):

| URL pattern | Status before |
|---|---|
| `/listings/<missing id>` | **200** |
| `/destinations/<missing>` | **200** |
| `/destinations/skardu/<missing service>` | **200** |
| `/categories/<missing>` | **200** |
| `/blog-news/<missing>`, `/activities/…`, `/events/…`, `/safarnama/…`, `/jobs/…`, `/legal/…`, any other path | 404 ✓ |

Destination + service pages ("Hotels in Skardu"), 7 destinations × 14 services:

| Destination | Before |
|---|---|
| Skardu | 1 indexable (`/hotels`), **13 noindex** |
| Hunza Valley, Gilgit, Ghizer, Astore, Roundu, Nagar | **no service pages at all** — every URL was a "Not found" page with status 200 |
| In the sitemap | **0** (even `/destinations/skardu/hotels`, which says index) |

## 3. Problems and root causes

### Critical

| # | Problem | Root cause |
|---|---|---|
| C1 | 5 sitemap URLs show "Listing not found" | `app/sitemap.ts` listed **transport provider ids** under `/listings/`. That route has no provider page — a provider appears on its services' pages. Confirmed: `/listings/9575ecff…` (a provider id) is missing; its service `/listings/57d8e84e…` is live. |
| C2 | Transport services and tour-company vehicles missing from the sitemap | The sitemap never read `transport_services` or `transports`, although both have listing pages. |
| C3 | Missing listings / destinations / categories answer **200** | `loading.tsx` is a Suspense boundary around its page *and all child routes*. It sat above `/listings/[id]`, `/destinations/[slug]` (+`[service]`) and `/categories/[slug]`, so the 200 was sent before `notFound()` ran. The same made category "redirects" a 200 + client hop instead of an HTTP redirect. |
| C4 | 2 noindex listings in the sitemap | The sitemap used its own test ("any image-like column has a photo"); the page uses name + location + photo. Two companies had a logo but no location. |
| C5 | Article canonical → 404 | `canonical_url` for `skardu-road-update-today-latest-…` was typed as `/blog/skardu-road-update-today`, a path that never existed. The page emitted it unchecked. |
| C6 | 13 of 14 Skardu service pages noindex | By design at the time: a service page was indexable only if an admin had saved SEO settings **and** switched "Allow indexing" on. Pages full of real listings stayed noindex because nobody had opened that form. The listing count used was also the whole area's, not the service's. |
| C7 | Indexable `/destinations/skardu/hotels` absent from the sitemap | The sitemap asked a database function with *different* conditions from the page (an extra area flag), so the two disagreed. |

### High

| # | Problem | Root cause |
|---|---|---|
| H1 | No "Hotels in Hunza", "Hunza tour packages", etc. | Service pages required an area configured in Market & Area Management; only Skardu has one. |
| H2 | `/about` has no H1 | First heading rendered as `<h2>`. |
| H3 | Every page links to 3 redirecting URLs; the 404 page links to a 404 | Footer used `/categories/camping`, `/vehicle-recovery`, `/festivals`; `not-found.tsx` used `/categories/tour-packages` (no such slug). |
| H4 | Destination snippets shout and are cut mid-phrase | Tagline stored in capitals; description clamped by length rather than at a sentence. |
| H5 | Category pages have no share image | Page-level `openGraph` replaced the layout's, image included. |
| H6 | Homepage title leads with the brand | "REGO \| Gilgit Baltistan Tourism Marketplace…" |

### Medium / informational

- 11 listing titles are longer than ~62 characters (provider-written names).
- Homepage is heavy: 446 KB HTML (uncompressed), ~1 MB JavaScript (uncompressed) in 32 files, 46 images. Not changed in this pass — see SEO-MAINTENANCE.md.
- 9 older unit tests fail on `main` for reasons unrelated to SEO (stale expectations in `area-tree`, `booking-cancellation`, `partner-categories`, `photo`).
- GA4 hits go to `G-0YCS02CQX1`. The property shown in earlier setup screenshots was `G-DT6LKTLVMS`. One of them is probably set in Vercel as `NEXT_PUBLIC_GA_ID` — confirm you are looking at the right property.
- Blog overlap: `skardu-road-status-today` vs `skardu-road-update-today-…`, and `skardu-tour-packages` vs `skardu-tour-packages-guide`. Not merged — that needs Search Console query data per URL, which was not available. See SEO-MAINTENANCE.md.

### Checked and found sound (no change needed)

robots.txt (private areas blocked, sitemap declared, AI-crawler rules intact) ·
www/http → https apex redirects · canonical on every other sitemap URL ·
Organization + WebSite JSON-LD site-wide · per-type listing schema (Hotel /
Resort / LodgingBusiness / TouristTrip / TravelAgency / Restaurant / Service) ·
TouristDestination + BreadcrumbList on destinations · Article + BreadcrumbList on
posts · FAQPage only where FAQs are visible · every `<img>` on sampled pages has
an `alt` · unique listing titles · no fake reviews or ratings in markup.
