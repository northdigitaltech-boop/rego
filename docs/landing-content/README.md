# Keyword page content — drafts for review

One file per keyword page. Each has four parts:

- **Article** — the guide shown below the listings
- **FAQ** — 4–6 questions and answers (also sent to Google as FAQ markup)
- **Sources** — where the facts came from
- **Review notes** — what could not be verified, and what someone who knows the place should confirm or add

## Before these go on the website

1. Read each file. Start with the **Review notes** at the bottom.
2. Correct anything that is wrong or out of date, in the file. Rules that change every season (Deosai camping, Minimarg permits, Khunjerab winter opening, festival dates) are marked.
3. Add what only you know: road conditions, opening hours, what providers really offer.

## Loading them

```
node scripts/build-landing-content.mjs
```

This checks every file (keyword in one H2, 4–6 FAQ, every internal link exists) and writes `supabase/phase145-landing-content.sql`. Run that file in Supabase → SQL Editor, after phase143 and phase144.

The SQL only fills pages whose article or FAQ is still empty, so it never overwrites something edited in the admin. To change a page later, edit it in Admin → Keyword Pages.

## How these were written

Facts were collected from official and encyclopedic sources (Gilgit-Baltistan tourism and wildlife departments, UNESCO, NASA, the Aga Khan Trust for Culture, Dawn, Express Tribune, Wikipedia) and each file lists its sources. Where sources disagreed, the article either gives both figures or leaves the figure out. There are no prices and no drive times. Sentences that are general advice rather than sourced facts are listed in the Review notes.

These are drafts. They have not been checked by anyone who has been to the place.
