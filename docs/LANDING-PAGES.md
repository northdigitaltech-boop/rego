# Keyword pages

One page per search keyword. Every page uses the same template:

1. H1, hero photo, short intro
2. REGO's own listings for the place (hotels, tours, guides, cars)
3. Your guide article
4. FAQ
5. Related destinations
6. "Plan your trip on REGO"

A page is a row in the `landing_pages` table. **Adding a page never needs a
code change.**

## Setup (once)

Run in Supabase → SQL Editor, in this order:

1. `supabase/phase143-landing-pages.sql` — the table and the first 9 pages
2. `supabase/phase144-landing-pages-batch2.sql` — the next 14 pages
3. `supabase/phase145-landing-content.sql` — draft articles and FAQs (after you have reviewed them)
4. `supabase/phase146-landing-photos.sql` — hero photos with credits

Both are safe to run again; they never overwrite a page edited in the admin.

## Add the next page

Admin → **Keyword Pages (SEO)** → **New page**.

| Field | What to enter |
|---|---|
| Type | *Destination* → `/destinations/<slug>`. *Service or topic page* → `/<slug>` |
| Page name | As it should read in the H1: `Naltar Valley`, `Baltit Fort, Hunza` |
| Keyword | The search term: `naltar valley` |
| URL slug | Filled in from the name; change it if the keyword differs |
| Places to match | Words that pick the listings: `naltar`. Empty = all of Gilgit-Baltistan |
| If nothing matches | Where to take listings from instead: `gilgit` |
| Sections | Which listing sections, and in what order |
| SEO title / Meta | The panel on the right shows the length and what is missing |
| Hero photo + alt | A real photo REGO may use; alt text containing the keyword |
| Intro | 2–3 lines, keyword in the first sentence |
| Guide article | `## Heading` = H2, `### Heading` = H3, `- item` = bullet, `[REGO map](/map)` = link |
| FAQ | 4–6 questions and answers |
| Status | *Published* puts it on the website |

Press **Save**. The page, the `/destinations` index, the navbar menu and the
sitemap update by themselves.

## How listings are chosen

A listing appears on a page when its **location** or its **title** contains
one of the page's *places to match*. A tour called "Deosai Jeep Safari" based
in Skardu is on the Deosai page because of its title.

A section is never left blank while REGO has something to show:

1. listings for the place itself;
2. otherwise listings from the fallback places — the page says "Showing providers in Skardu";
3. otherwise listings from across Gilgit-Baltistan — the page says so.

Every section that is not showing the place's own listings carries a
"List your service on REGO" button.

## When a page is indexed

The side panel in the editor says **Will be indexed** or **Not indexed yet**,
with the reason. A page is indexed and added to the sitemap when it is
published and has either

- **3 or more listings** that are really for that place, or
- **300 or more characters** of written content (intro + article + FAQ).

A page with a heading, one paragraph and listings borrowed from another town
is what search engines call a doorway page, and the penalty for those applies
to the whole site. The page is still live and usable while it waits; it starts
being indexed the moment the article is pasted in. The page's own robots tag
and the sitemap use the same rule, so they never disagree.

## Existing destination pages

`/destinations/skardu`, `/destinations/hunza-valley` and
`/destinations/astore-valley` are live pages today. Their keyword-page rows
are **drafts**. Publishing one switches that address to the new template; the
attractions and the "Hotels in Skardu" links from the old page are carried
over. Write the article first, then publish.

`/destinations/hunza` is not a separate page: it redirects to
`/destinations/hunza-valley`. Two pages for one valley would compete with each
other in search.

## Blog posts on the same keyword

In the page editor, **Blog posts on the same keyword** takes blog slugs. Each
of those articles then shows a link to the keyword page at the top of its
text, so the keyword page is the main one and the article supports it.

## Draft articles and FAQs

`docs/landing-content/` holds a draft article and FAQ for every page, each
with its sources and a list of things to confirm. Read
`docs/landing-content/README.md` first. After review:

```
npm run landing:content     # checks the files, writes supabase/phase145-landing-content.sql
```

Then run `supabase/phase145-landing-content.sql` in Supabase. It fills only
pages whose article or FAQ is still empty.

The drafts contain no prices and no drive times, and photos are still yours
to add.

## Photos

`supabase/phase146-landing-photos.sql` gives every page a hero photo from
Wikimedia Commons: a real photograph of the place, published by its author
under a Creative Commons licence that allows commercial reuse.

- **The credit is the licence condition.** The page prints "Photo: name,
  licence, via Wikimedia Commons" on the photo, and `/destinations` lists all
  credits under the cards. Do not remove a credit while its photo is in use.
- **The photos are linked, not copied.** If one is renamed or deleted on
  Wikimedia, that page shows no photo until you choose another.
- **To use your own photo:** Admin → Keyword Pages → upload it. The Wikimedia
  photo and its credit are replaced; your own photos need no credit.
- The SQL only fills pages that have no photo, so it never replaces one you
  chose.

## Files

- `supabase/phase143-landing-pages.sql`, `phase144-landing-pages-batch2.sql`
- `src/lib/landing-pages.ts` — the rules (matching, indexing, H1, checklist)
- `src/lib/landing-pages-data.ts` — database reads
- `src/components/landing/landing-page-view.tsx` — the template
- `src/app/[slug]/page.tsx` — `/<slug>` pages
- `src/app/destinations/[slug]/page.tsx` — `/destinations/<slug>` pages
- `src/components/dashboard/admin-landing-pages.tsx` — the admin editor
- `tests/landing-pages.test.ts`
- `docs/landing-content/*.md`, `scripts/build-landing-content.mjs`, `supabase/phase145-landing-content.sql`
