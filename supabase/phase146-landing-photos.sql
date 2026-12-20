/* ============================================================
 * phase146 — hero photos for the keyword pages, with credits
 *
 * ADDITIVE AND IDEMPOTENT. Two new columns on landing_pages, then
 * a photo for every page that has none. ROLLBACK at the bottom.
 *
 * WHERE THE PHOTOS COME FROM
 *   Wikimedia Commons. Each is a real photograph of the place, taken
 *   by the person named, and published by them under a Creative
 *   Commons licence (CC BY-SA, one CC0) that allows reuse, including
 *   commercial reuse.
 *
 * THE CONDITION OF THAT LICENCE
 *   The author and the licence must be named where the photo is
 *   shown. That is what hero_credit is for: the page prints it on the
 *   photo and /destinations lists it under the cards. Do not remove a
 *   credit while its photo is in use.
 *
 * THE PHOTOS ARE LINKED, NOT COPIED
 *   hero_image points at Wikimedia's own server. If a photo is ever
 *   renamed or deleted there, the page shows no photo until a new one
 *   is chosen in Admin -> Keyword Pages. Uploading REGO's own photo
 *   there replaces the Wikimedia one and clears its credit.
 *
 * IT NEVER REPLACES A PHOTO YOU CHOSE
 *   A row is updated only while its hero_image is empty.
 * ============================================================ */

do $$
begin
  if to_regclass('public.landing_pages') is null then
    raise exception 'public.landing_pages missing — run phase143-landing-pages.sql first.';
  end if;
end $$;

alter table public.landing_pages
  add column if not exists hero_credit text
    check (hero_credit is null or length(hero_credit) <= 300),
  add column if not exists hero_credit_url text
    check (hero_credit_url is null or length(hero_credit_url) <= 1000);

update public.landing_pages as p
   set hero_image      = v.img,
       hero_alt        = coalesce(nullif(btrim(p.hero_alt), ''), v.alt),
       hero_credit     = v.credit,
       hero_credit_url = v.source
  from (values
  ('attabad-lake', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Attabad_Lake%2CGojal.jpg/1920px-Attabad_Lake%2CGojal.jpg', 'Attabad Lake in Gojal, Hunza, with turquoise water below a snow-covered peak', 'Photo: Azeemtariq9293, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Attabad_Lake,Gojal.jpg'),
  ('deosai-national-park', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/The_Land_of_Giants%2C_Deosai.jpg/1920px-The_Land_of_Giants%2C_Deosai.jpg', 'Deosai National Park in summer: streams across green plains with snow peaks behind', 'Photo: Qammer Wazir, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:The_Land_of_Giants,_Deosai.jpg'),
  ('khaplu', 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Khaplu_LHR_8674.jpg/1920px-Khaplu_LHR_8674.jpg', 'Khaplu town and its orchards seen from above, with the river valley behind', 'Photo: Sanaullah Khan, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Khaplu_LHR_8674.jpg'),
  ('shigar', 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/ba/Shigar_Fort_Valley.jpg/1920px-Shigar_Fort_Valley.jpg', 'Shigar Valley seen from above: orchards, fields and the river', 'Photo: Sjali, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Shigar_Fort_Valley.jpg'),
  ('katpana-desert', 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Skardu_Katpana_Desert.jpg/1920px-Skardu_Katpana_Desert.jpg', 'Sand dunes of the Katpana Desert near Skardu with mountains behind', 'Photo: Abdullah Shakoor, CC0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Skardu_Katpana_Desert.jpg'),
  ('basho-valley', 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e2/Basho_Valley.jpg/1920px-Basho_Valley.jpg', 'Basho Valley near Skardu: forest and meadow below snow-covered peaks', 'Photo: Uzair889, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Basho_Valley.jpg'),
  ('fairy-meadows', 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Fairy_Meadows%2C_Pakistan.jpg/1920px-Fairy_Meadows%2C_Pakistan.jpg', 'Fairy Meadows with pine forest and Nanga Parbat behind', 'Photo: M.Awais, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Fairy_Meadows,_Pakistan.jpg'),
  ('rakaposhi', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Rakaposhi_Mountain%2C_GB.jpg/1920px-Rakaposhi_Mountain%2C_GB.jpg', 'Rakaposhi, the snow-covered peak in Nagar, under clouds', 'Photo: Thealimir, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Rakaposhi_Mountain,_GB.jpg'),
  ('nanga-parbat', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dc/Nanga_Parbat_2.jpg/1920px-Nanga_Parbat_2.jpg', 'Nanga Parbat seen above pine forest from Fairy Meadows', 'Photo: Aasim85, CC BY-SA 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Nanga_Parbat_2.jpg'),
  ('naltar-valley', 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Reflections_in_Naltar.jpg/1920px-Reflections_in_Naltar.jpg', 'Naltar Valley: forest and mountains reflected in still water', 'Photo: Thealimir, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Reflections_in_Naltar.jpg'),
  ('babusar-top', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Babusar_Top-1.jpg/1920px-Babusar_Top-1.jpg', 'The winding road at Babusar Top seen from above', 'Photo: K.Night.Visitant, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Babusar_Top-1.jpg'),
  ('baltit-fort', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/61/Baltit_Fort%2C_Karimabad%2C_Hunza%2C_Gilgit_Baltistan.jpg/1920px-Baltit_Fort%2C_Karimabad%2C_Hunza%2C_Gilgit_Baltistan.jpg', 'Baltit Fort in Karimabad, Hunza, with its wooden balconies', 'Photo: Fassifarooq, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Baltit_Fort,_Karimabad,_Hunza,_Gilgit_Baltistan.jpg'),
  ('shandur', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/Shandur_Top_%26_Shandur_Lake.jpg/1920px-Shandur_Top_%26_Shandur_Lake.jpg', 'Shandur Top and Shandur Lake with snow-covered mountains', 'Photo: Mudassir Ahmed, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Shandur_Top_%26_Shandur_Lake.jpg'),
  ('sarfaranga-desert', 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/A_Road_thru_the_desert.jpg/1920px-A_Road_thru_the_desert.jpg', 'Road across the Sarfaranga Desert near Skardu with dark mountains behind', 'Photo: Shahid Rao, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:A_Road_thru_the_desert.jpg'),
  ('karimabad', 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Aerial_View_of_Karimabad%2C_Hunza.jpg/1920px-Aerial_View_of_Karimabad%2C_Hunza.jpg', 'Aerial view of Karimabad, Hunza, in autumn', 'Photo: Muhammad Ashar, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Aerial_View_of_Karimabad,_Hunza.jpg'),
  ('phander-valley', 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Morning_at_Phander_lake.jpg/1920px-Morning_at_Phander_lake.jpg', 'Phander Valley: poplars and mountains reflected in Phander Lake in the morning', 'Photo: A.A. Rabbani, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Morning_at_Phander_lake.jpg'),
  ('gilgit-baltistan', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Passu_Cones-The_Cone_shape_Mountains.jpg/1920px-Passu_Cones-The_Cone_shape_Mountains.jpg', 'The Passu Cones above the Hunza River in Gilgit-Baltistan', 'Photo: Ashhad Ahmed, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Passu_Cones-The_Cone_shape_Mountains.jpg'),
  ('skardu', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Skardu_valley_river.jpg/1920px-Skardu_valley_river.jpg', 'River in the Skardu valley in the evening, with mountains on both sides', 'Photo: Hassaan ur Rahman, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Skardu_valley_river.jpg'),
  ('hunza-valley', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Hunza_Valley%2C_view_from_Eagle%27s_Nest.jpg/1920px-Hunza_Valley%2C_view_from_Eagle%27s_Nest.jpg', 'Hunza Valley seen from Eagle''s Nest, with terraced fields, poplars and snow peaks', 'Photo: Alllexxxis, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Hunza_Valley,_view_from_Eagle%27s_Nest.jpg'),
  ('astore-valley', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Rama_Ground%2C_Astore_Valley%2C_Gilgit_Baltistan.jpg/1920px-Rama_Ground%2C_Astore_Valley%2C_Gilgit_Baltistan.jpg', 'Rama meadow in Astore Valley: green pasture, pine forest and snow peaks', 'Photo: Sabawun, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Rama_Ground,_Astore_Valley,_Gilgit_Baltistan.jpg'),
  ('skardu-trip', 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Lower_Kachura_Lake_1_H01_4225.jpg/1920px-Lower_Kachura_Lake_1_H01_4225.jpg', 'Lower Kachura Lake near Skardu, a classic stop on a Skardu trip', 'Photo: Areeb Adnan Khan, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Lower_Kachura_Lake_1_H01_4225.jpg'),
  ('gilgit-baltistan-tourism', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Lady_Finger_view_from_Karakoram_Highway_in_Hunza_Valley.jpg/1920px-Lady_Finger_view_from_Karakoram_Highway_in_Hunza_Valley.jpg', 'Lady Finger peak above autumn trees in Hunza, one of the best-known sights of Gilgit-Baltistan tourism', 'Photo: Wasif Mehmood Arain, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Lady_Finger_view_from_Karakoram_Highway_in_Hunza_Valley.jpg'),
  ('best-travel-company-in-gilgit-baltistan', 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Karakoram_Highway_in_pakistan.jpg/1920px-Karakoram_Highway_in_pakistan.jpg', 'The Karakoram Highway in upper Hunza with the Passu Cones ahead', 'Photo: Khurramshabbir, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Karakoram_Highway_in_pakistan.jpg')
  ) as v(slug, img, alt, credit, source)
 where p.slug = v.slug
   and coalesce(btrim(p.hero_image), '') = '';

/* ============================================================
 * ROLLBACK
 *
 *   -- remove only the Wikimedia photos (pages keep everything else):
 *   update public.landing_pages
 *      set hero_image = null, hero_credit = null, hero_credit_url = null
 *    where hero_image like 'https://upload.wikimedia.org/%';
 *
 *   -- and, if the columns themselves should go:
 *   alter table public.landing_pages
 *     drop column if exists hero_credit,
 *     drop column if exists hero_credit_url;
 * ============================================================ */
