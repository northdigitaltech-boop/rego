# REGO — Deploying the SEO fixes

The work is on the git branch **`seo-audit-dec`**. `main` (production) is
untouched. Nothing goes live until you merge.

## 1. Preview first (no risk to production)

```bash
git push -u origin seo-audit-dec
```

Vercel builds a **Preview** deployment for the branch (this is also the
production-build check — a build could not be run where the code was written).
Open the deployment in the Vercel dashboard and copy its URL.

Check the preview. It is `noindex` everywhere on purpose, so use `--preview`:

```bash
node scripts/seo-sitemap-audit.mjs https://<preview-url> --preview
```

It must end with `0 error(s)` and six `ok` lines under "Missing pages must
answer 404". Then, in a browser on the preview:

- [ ] Home, a destination, a category and a listing look exactly as before.
- [ ] `/destinations/skardu/hotels` shows the count/price line under the heading.
- [ ] `/destinations/hunza-valley` has a "What you can book in Hunza Valley" row, and its links open.
- [ ] `/listings/00000000-0000-4000-8000-000000000000` shows the 404 page.
- [ ] `/categories/camping` lands on `/activities?category=camping`.
- [ ] **Make one test booking** (any service) and open a partner dashboard — booking code was touched by one analytics line per function.
- [ ] Sign in and sign out.
- [ ] Admin → Market & Area Management → an area → SEO tab opens and shows a verdict.

## 2. Go live

```bash
git checkout main
git merge --no-ff seo-audit-dec
git push
```

After Vercel finishes (2–3 minutes):

```bash
npm run seo:audit            # production, strict
npm run seo:check            # the older spot checks
```

Both should report no errors. Record the "N checked" figure — that is the new
sitemap URL count.

## 3. Rollback

Vercel → Deployments → the previous production deployment → **Promote to
Production** (instant). Or in git:

```bash
git revert -m 1 <merge-commit>
git push
```

There is no database change to undo.

One thing a rollback cannot undo: category redirects are now **308**, which
browsers remember. The targets (`/activities`, `/roadside/…`, `/events`,
`/expeditions`, `/rentals`) are the same ones the site already sent visitors
to, so this only matters if one of those modules is ever removed.

## 4. Google Search Console (after go-live)

1. **Sitemaps** → resubmit `https://rego.services/sitemap.xml`. Check the "Discovered URLs" count against `npm run seo:audit`.
2. **URL Inspection → Request indexing** (about 10 a day), in this order:
   - `/destinations/skardu/hotels`, then each Skardu service page the audit lists
   - `/destinations/hunza-valley/hotels`, `/destinations/hunza-valley/tours`, `/destinations/gilgit/hotels` (those that exist in the new sitemap)
   - `/blog-news/skardu-road-update-today-latest-road-conditions-travel-alerts` (canonical now correct)
   - `/about`
3. **Pages → Not found (404)** — the five provider-id URLs will appear here over the next weeks. That is the correct outcome; no action.
4. **Pages → Soft 404** and **Excluded by 'noindex' tag** — both counts should fall over 2–4 weeks. Use **Validate fix** on each.
5. **Removals** — not needed; the 404s clear on their own.
6. In 2 weeks, open **Pages → Indexed** and compare with the 82 indexed on 24 Nov 2026.

Do not expect movement in days. Google re-crawls a young site slowly; judge
this after 3–4 weeks, from Search Console, not from a site: search.

## 5. Optional cleanup in the admin (no code)

- Blog → the article "Skardu Road Update Today…" → clear the **Canonical URL** box. The site already ignores the broken value; clearing it just removes the trap.
- **NEXT VOYAGE Travels and tours** and **D trip trek** are the two listings whose pages say noindex. Their titles carry no place name, so the location is most likely empty; a listing needs a name, a location and a real photo to be indexed. Have the owners (or an admin) complete them.
- Market & Area Management: for each Skardu service page you want to control by hand, open the SEO tab. Until you save, the page is automatic.
