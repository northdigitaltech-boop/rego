/* ============================================================
 * phase143 — keyword landing pages
 *
 * ADDITIVE AND IDEMPOTENT. One new table, one trigger function, RLS.
 * No existing table, row or policy is changed. ROLLBACK at the bottom.
 *
 * WHAT IT IS
 *   One row = one page. The site renders every row with the same
 *   template, so adding a page is adding a row (Admin → Keyword Pages),
 *   never a code change.
 *
 *     kind = 'destination'  →  /destinations/<slug>
 *     kind = 'page'         →  /<slug>
 *
 *   The page shows REGO's own listings for the place, chosen by
 *   `filter_places` (words matched against a listing's location and
 *   title). `fallback_places` is where to look when a section has
 *   nothing for the place itself. An empty `filter_places` means the
 *   whole of Gilgit-Baltistan.
 *
 * WHO CAN DO WHAT
 *   - Anyone can read PUBLISHED rows (the public pages need that).
 *   - Only admins (public.is_admin()) can read drafts, insert, update
 *     or delete.
 *
 * WHAT THE SEED DOES NOT CONTAIN
 *   No guide article, no FAQ and no photo. Those are written by REGO
 *   and added in the admin; nothing about a place was invented here.
 * ============================================================ */

do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'public.is_admin() missing — run phase29-auth-profiles.sql first.';
  end if;
end $$;

create table if not exists public.landing_pages (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique
                    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 80),
  kind              text not null default 'destination' check (kind in ('destination', 'page')),
  name              text not null check (length(btrim(name)) between 2 and 120),
  h1                text check (h1 is null or length(h1) <= 160),
  keyword           text not null check (length(btrim(keyword)) between 2 and 120),
  short_line        text check (short_line is null or length(short_line) <= 160),
  seo_title         text check (seo_title is null or length(seo_title) <= 120),
  meta_description  text check (meta_description is null or length(meta_description) <= 320),
  hero_image        text check (hero_image is null or length(hero_image) <= 1000),
  hero_alt          text check (hero_alt is null or length(hero_alt) <= 300),
  intro             text check (intro is null or length(intro) <= 2000),
  article           text check (article is null or length(article) <= 200000),
  faq               jsonb not null default '[]'::jsonb check (jsonb_typeof(faq) = 'array'),
  filter_places     text[] not null default '{}',
  fallback_places   text[] not null default '{}',
  sections          text[] not null default array['hotels','tours','guides','cars']::text[]
                    check (sections <@ array['hotels','tours','companies','guides','cars','activities','restaurants']::text[]),
  related_slugs     text[] not null default '{}',
  blog_slugs        text[] not null default '{}',
  status            text not null default 'draft' check (status in ('draft', 'published')),
  robots_index      boolean not null default true,
  monthly_searches  integer check (monthly_searches is null or monthly_searches >= 0),
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  updated_by        uuid
);

create index if not exists landing_pages_public_idx
  on public.landing_pages (status, kind, sort_order);
create index if not exists landing_pages_blog_idx
  on public.landing_pages using gin (blog_slugs);

/* updated_at is the page's "last modified" in the sitemap, so it must move
   when the content does and only then. */
create or replace function public.landing_pages_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists landing_pages_touch on public.landing_pages;
create trigger landing_pages_touch
  before update on public.landing_pages
  for each row execute function public.landing_pages_touch();

alter table public.landing_pages enable row level security;

drop policy if exists landing_pages_public_read on public.landing_pages;
create policy landing_pages_public_read on public.landing_pages
  for select using (status = 'published' or public.is_admin());

drop policy if exists landing_pages_admin_insert on public.landing_pages;
create policy landing_pages_admin_insert on public.landing_pages
  for insert with check (public.is_admin());

drop policy if exists landing_pages_admin_update on public.landing_pages;
create policy landing_pages_admin_update on public.landing_pages
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists landing_pages_admin_delete on public.landing_pages;
create policy landing_pages_admin_delete on public.landing_pages
  for delete using (public.is_admin());

grant select on public.landing_pages to anon, authenticated;
grant insert, update, delete on public.landing_pages to authenticated;

/* ------------------------------------------------------------------
 * The first nine pages. `on conflict do nothing`, so re-running this
 * file never overwrites anything edited in the admin.
 * ------------------------------------------------------------------ */
insert into public.landing_pages
  (slug, kind, name, h1, keyword, short_line, seo_title, meta_description, intro, filter_places, fallback_places, sections, blog_slugs, status, monthly_searches, sort_order)
values
  ('skardu-trip', 'page', 'Skardu Trip', null, 'skardu trip', 'Hotels, tours, guides and cars for a trip to Skardu', 'Skardu Trip: Hotels, Tours, Guides & Car Rental | REGO', 'Plan your Skardu trip on REGO. Compare hotels, tour packages, local guides and car rentals in Skardu, Gilgit-Baltistan, and book with local providers.', 'Planning a Skardu trip? Every hotel, tour package, guide and car on this page is listed on REGO by a local provider in Skardu. REGO is a marketplace for Gilgit-Baltistan, not a tour operator, so you compare the options here and book with the provider you choose.', array['skardu']::text[], '{}'::text[], array['tours','hotels','guides','cars']::text[], array['skardu-tour-packages','skardu-tour-packages-guide']::text[], 'published', null, 10),
  ('attabad-lake', 'destination', 'Attabad Lake, Hunza', null, 'attabad lake', 'Stays, tours and guides at Attabad Lake in Hunza', 'Attabad Lake, Hunza: Hotels, Tours & Guides | REGO', 'Visiting Attabad Lake in Hunza? Find hotels, tour packages, local guides and car rentals near Attabad Lake on REGO, the Gilgit-Baltistan marketplace.', 'Attabad Lake is in Hunza, Gilgit-Baltistan. This page shows the hotels, tours, guides and cars that local providers have listed on REGO at Attabad Lake, and nearby in Hunza where nothing is listed at the lake itself yet.', array['attabad']::text[], array['hunza']::text[], array['hotels','tours','guides','cars']::text[], '{}'::text[], 'published', null, 20),
  ('deosai-national-park', 'destination', 'Deosai National Park, Skardu', null, 'deosai national park', 'Tours, guides and jeeps for Deosai from Skardu', 'Deosai National Park, Skardu: Tours & Guides | REGO', 'Going to Deosai National Park from Skardu? Compare tour packages, local guides, jeeps and hotels listed on REGO by providers in Skardu, Gilgit-Baltistan.', 'Deosai National Park is reached from Skardu in Gilgit-Baltistan. Below are the tours, guides, cars and stays that local providers have listed on REGO for Deosai, followed by providers in Skardu when a section has nothing listed for the park itself.', array['deosai']::text[], array['skardu']::text[], array['tours','guides','cars','hotels']::text[], '{}'::text[], 'published', null, 30),
  ('khaplu', 'destination', 'Khaplu, Ghanche', null, 'khaplu', 'Hotels, tours and guides in Khaplu, Ghanche', 'Khaplu, Ghanche: Hotels, Tours, Guides & Cars | REGO', 'Planning to visit Khaplu in Ghanche? Find hotels, tour packages, local guides and car rentals for Khaplu on REGO, the marketplace for Gilgit-Baltistan.', 'Khaplu is in Ghanche district, Gilgit-Baltistan. On this page you can compare the hotels, tours, guides and cars listed on REGO for Khaplu. Where a section has no Khaplu listing yet, it shows providers from Skardu instead and says so.', array['khaplu','ghanche']::text[], array['skardu']::text[], array['hotels','tours','guides','cars']::text[], '{}'::text[], 'published', null, 40),
  ('shigar', 'destination', 'Shigar Valley', null, 'shigar', 'Stays, tours and guides in Shigar Valley', 'Shigar Valley: Hotels, Tours, Guides & Cars | REGO', 'Visiting Shigar Valley in Gilgit-Baltistan? Compare hotels, tour packages, local guides and car rentals for Shigar on REGO and book with local providers.', 'Shigar Valley is one of the valleys of Baltistan in Gilgit-Baltistan. Use this page to find hotels, tours, guides and cars listed on REGO for Shigar. If a section has no Shigar listing yet, you will see providers from Skardu there instead.', array['shigar']::text[], array['skardu']::text[], array['hotels','tours','guides','cars']::text[], '{}'::text[], 'published', null, 50),
  ('katpana-desert', 'destination', 'Katpana Desert, Skardu', null, 'katpana desert', 'Tours, stays and cars for Katpana Desert, Skardu', 'Katpana Desert, Skardu: Tours, Hotels & Cars | REGO', 'Planning to see Katpana Desert in Skardu? Find tour packages, hotels, local guides and car rentals for Katpana Desert on REGO, the Gilgit-Baltistan marketplace.', 'Katpana Desert is in Skardu, Gilgit-Baltistan. This page lists the tours, guides, cars and stays that providers on REGO offer for Katpana Desert, with Skardu providers shown in any section where nothing is listed for the desert itself.', array['katpana']::text[], array['skardu']::text[], array['tours','guides','cars','hotels']::text[], '{}'::text[], 'published', null, 60),
  ('basho-valley', 'destination', 'Basho Valley, Skardu', null, 'basho valley', 'Tours, guides and stays for Basho Valley, Skardu', 'Basho Valley, Skardu: Tours, Guides & Hotels | REGO', 'Heading to Basho Valley near Skardu? Compare tour packages, local guides, jeeps and stays for Basho Valley on REGO, the marketplace for Gilgit-Baltistan.', 'Basho Valley is in the Skardu area of Gilgit-Baltistan. Here you can compare the tours, guides, cars and stays listed on REGO for Basho Valley. Sections with no Basho listing yet show providers from Skardu and are labelled that way.', array['basho']::text[], array['skardu']::text[], array['tours','guides','cars','hotels']::text[], '{}'::text[], 'published', null, 70),
  ('gilgit-baltistan-tourism', 'page', 'Gilgit-Baltistan Tourism', null, 'gilgit baltistan tourism', 'Every hotel, tour, guide and car listed across the region', 'Gilgit-Baltistan Tourism: Hotels, Tours & Guides | REGO', 'Gilgit-Baltistan tourism in one place: compare hotels, tour packages, travel companies, guides and car rentals across the region on REGO and book locally.', 'Gilgit-Baltistan tourism is spread across many valleys, and so are the people who serve it. REGO brings the region''s hotels, tour packages, travel companies, guides and cars into one marketplace. Everything below is listed by a local provider.', '{}'::text[], '{}'::text[], array['hotels','tours','companies','guides','cars']::text[], '{}'::text[], 'published', null, 80),
  ('best-travel-company-in-gilgit-baltistan', 'page', 'Best Travel Company in Gilgit-Baltistan', null, 'best travel company in gilgit baltistan', 'Compare travel companies and their packages', 'Best Travel Company in Gilgit-Baltistan | REGO', 'Looking for the best travel company in Gilgit-Baltistan? Compare travel companies and tour packages listed on REGO and choose the one that fits your trip.', 'Looking for the best travel company in Gilgit-Baltistan? The right one depends on your route, dates and budget, so REGO does not name a winner. This page lists the travel companies and tour packages on REGO so you can compare them yourself.', '{}'::text[], '{}'::text[], array['companies','tours']::text[], array['best-tourism-companies-pakistan']::text[], 'published', null, 90)
on conflict (slug) do nothing;

/* ============================================================
 * ROLLBACK — removes everything this file created. Run only if you
 * want the feature gone; the pages and their content are deleted.
 *
 *   drop table if exists public.landing_pages;
 *   drop function if exists public.landing_pages_touch();
 * ============================================================ */
