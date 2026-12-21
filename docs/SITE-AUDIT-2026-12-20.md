# Site audit of 20 December 2026 — what was done

Source: the Ahrefs Site Audit export `rego_20-dec-2026_all-issues`.
Every issue file in it is listed below with its cause and its status.

**Checked on the live site on 21 December, after the first deploy:** all 176
sitemap addresses answer 200, none is noindex, each is its own canonical with
a matching `og:url` and an `og:image`, each has exactly one H1 and no
description is over 160 characters. The five "Listing not found" addresses
return 404. Blog articles have no nofollow internal links. `/rentals` and the
destination pages have no filter links left.

The audit tool will only show the change after it crawls again. Re-run it a
few days after deploying.

## Errors

| Issue | Pages | Cause | Status |
|---|---|---|---|
| 404 page / 4XX page | 1 | `/blog/skardu-road-update-today` was the canonical typed into a blog post; that address never existed | **Fixed** — a blog canonical that is not a real page is ignored and the post points at itself |
| Canonical points to 4XX | 1 | Same blog post | **Fixed** (same change) |
| Non-canonical page in sitemap | 1 | Same blog post | **Fixed** — the sitemap lists a post only when it is its own canonical |
| Noindex page in sitemap | 7 | Five were provider ids, not listing ids ("Listing not found"); two were companies the site itself marks noindex | **Fixed** — the sitemap is built from the same rule the page uses to decide index/noindex |

## Warnings

| Issue | Pages | Cause | Status |
|---|---|---|---|
| Noindex page | 400 | 280 were `/rentals` sort/driver/verified combinations; 49 were `?category=` filters on destinations; the rest are private or thin pages that are meant to be noindex | **Fixed for 329** — those controls are now buttons, so there is no address for a crawler to follow. The remainder is intentional (see below) |
| Slow page | 105 | Two different causes. **37 pages** (blog posts, activities, events, co-working, expeditions, jobs, stories) were rendered from scratch on every request: 1.0–2.5 s. **68 destination pages** made eight or more database round trips, one after another, on every request: 1.0–1.9 s | **Detail pages: fixed and measured** on the live site on 21 Dec — about 0.1 s, served from cache. **Destination pages: second fix made after that measurement** (they were still 1.0–1.9 s): their reads are now shared between requests for five minutes and asked for together, "service in place" pages are cached, and keyword pages no longer read the query string so they can be cached too. Not measured yet |
| Slow server response for AI crawlers | 6 | Same blog posts | **Fixed** (same change) |
| Open Graph URL not matching canonical | 14 | Pages that set only a canonical inherited the homepage's `og:url` | **Fixed** — events, connect, roadside (all), safarnama, co-working, map, activities, Rego AI and their detail pages now build complete Open Graph tags |
| Open Graph tags incomplete | 13 | Category pages and `/flights` had no `og:image` | **Fixed** |
| Meta description too long | 20 | Nine page descriptions and eleven blog descriptions over 160 characters | **Fixed** — the nine are rewritten; every description is now cut at a word at 160 characters, whatever is typed in the admin |
| Meta description too short | 29 | Contact, How it works, legal pages, and listings with no description of their own | **Fixed** — pages rewritten; a listing's generated description now names the listing; a short one is completed with what the page offers |
| H1 tag missing or empty | 5 | `/about`, `/map`, and three category addresses that redirect | **Fixed** |
| Title too long | 3 | `/rentals` (72), one listing with a 72-character name, one blog post (74) | **Fixed for 2** — the blog title is typed in the admin: shorten "Traditional Festivals in Gilgit-Baltistan: 10 Cultural Celebrations \| REGO" to under 60 |
| 3XX redirect / Page has links to redirect | 4 / 3 | Three blog posts link to `/destinations/hunza`, which redirects to `/destinations/hunza-valley` | **Fixed** — a link to a moved page is written with its current address. The other three redirects are http→https and www→non-www, which are correct |
| Orphan page | 5 | The five "Listing not found" addresses, reachable only from the sitemap | **Fixed** (removed from the sitemap; they now return a real 404) |
| Nofollow page | 5 | Same five | **Fixed** |
| Product page missing Product schema | 1 | A tour package | **Not changed** — the page carries `TouristTrip` schema, which is the accurate type. `Product` would require a price the booking flow guarantees |

## Notices

| Issue | Pages | Status |
|---|---|---|
| Page has nofollow outgoing internal links | 21 | **Fixed** — links between our own pages inside blog articles carried `rel="nofollow"`. Articles are written by REGO, so those links are now followed. Traveller stories stay nofollow |
| Page has nofollow and dofollow incoming links | 85 | **Fixed** (same change, plus the five "not found" pages) |
| More than three parameters in URL | 80 | **Fixed** — the `/rentals` combinations are no longer links |
| Meta refresh redirect | 3 | **Fixed** — the three category addresses now answer with a permanent redirect |
| Indexable page not in sitemap | 23 | **Fixed for 20** — added flights, map, road updates, the five roadside services, expedition staff, transport and rental listings. `?page=2,3,4` of the blog are left out on purpose: page one is the one to index |
| Title too long (noindex pages) | 35 | **Fixed** with `/rentals` |
| Meta description too long / too short (noindex pages) | 58 | **Fixed** with the above |
| H1 missing (noindex pages) | 5 | **Fixed** (the five "not found" pages) |
| Noindex follow page / Noindex and nofollow page | 395 / 5 | See "Noindex page" |
| Page has only one dofollow incoming link | 2 | **Not a defect** — page 2 and 3 of a blog category, linked by "Next" |
| Redirect chain | 1 | **Not in the code** — `http://www.` goes to `https://www.` and then to `https://rego.services`. Both hops are made by the host. It affects nobody who types or clicks a normal link |
| HTTP to HTTPS redirect | 2 | **Correct behaviour** |
| Page and SERP titles do not match | 6 | **Not a defect** — Google chose to show a shorter title. Nothing on the site controls this |
| Pages have high AI content levels | 7 | **Owner's decision** — the legal pages. A tool's guess about how text was written is not a ranking rule; have a lawyer review the policies for their own sake |
| Changed pages not submitted to IndexNow | 155 | **Not built** — IndexNow tells Bing and Yandex about changes at once. It needs a key file and a call on publish. Say if you want it |

## Pages that stay noindex on purpose

- `/account/delete`, `/connect/<id>` — private
- `/blog-news?category=…` — a filtered view of the blog
- `/categories/drone-pilots` and "service in place" pages with nothing listed —
  indexed automatically once they have listings
- two travel companies with too little on their profile — indexed once the
  profile is filled in

## What changed in the code

- The whole `seo-audit-dec` branch is now on `main` (sitemap, real 404s, blog
  canonicals, category redirects, `/about` heading).
- `lib/seo.ts`: `fitDescription`, `fitTitle`; `buildMetadata` clips descriptions.
- `lib/listing-seo.ts`: listing titles and generated descriptions.
- Eleven detail routes: `generateStaticParams` so ISR works.
- `lib/home-feed-cached.ts`: the listings feed is shared between requests for
  five minutes (a newly approved listing can take that long to appear on
  destination and category pages).
- Sixteen pages: metadata through `buildMetadata` (complete Open Graph).
- `components/rentals/filter-chip.tsx`, `components/ui/nav-button.tsx`:
  filter controls as buttons.
- `lib/markdown-outline.ts` (`internalPath`), blog articles rendered as trusted.
- `app/sitemap.ts`: the missing pages.
- Tests: `tests/seo-fit.test.ts`, additions to `tests/landing-pages.test.ts`.

## After deploying

1. Open `https://rego.services/sitemap.xml` and check it loads.
2. Run `npm run seo:audit` — it fetches every sitemap address and reports any
   that is not found, noindex or not its own canonical.
3. In Search Console, resubmit the sitemap.
4. Re-run the Ahrefs audit after a few days.
