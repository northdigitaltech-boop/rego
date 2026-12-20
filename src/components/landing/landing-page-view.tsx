import Link from "next/link";
import { ArrowRight, ChevronRight, MapPin, Map as MapIcon, Sparkles, Store } from "lucide-react";

import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ListingCard } from "@/components/home/listing-card";
import { StoryMarkdown } from "@/components/safarnama/story-markdown";
import { outlineOf } from "@/lib/markdown-outline";
import { AttractionsSection } from "@/components/destinations/attractions-section";
import {
  BreadcrumbJsonLd,
  FaqJsonLd,
  ListingItemListJsonLd,
  TouristDestinationJsonLd,
} from "@/components/seo/json-ld";
import type { Attraction } from "@/lib/attractions";
import type { Listing } from "@/lib/data";
import {
  buildSections,
  cleanPlaces,
  joinPlaces,
  landingDescription,
  landingH1,
  landingHeroAlt,
  landingPath,
  placeLabel,
  type BuiltSection,
  type LandingPage,
} from "@/lib/landing-pages";
import { listingCountLabel } from "@/lib/destination-counts";
import { photo } from "@/lib/utils";

/* ============================================================
 * The one template every keyword page is rendered with.
 *
 *   breadcrumb → H1 → hero photo → intro
 *   → REGO's listings for the place (never an empty page)
 *   → the written guide → FAQ → related destinations → call to action
 *
 * A server component: the page is HTML when it arrives, so a search
 * engine reads the listings and the guide without running any script.
 * Only the listing cards hydrate (for the wishlist heart).
 * ============================================================ */

export interface RelatedLink {
  href: string;
  name: string;
}

/** What an existing destination page already had, carried over so nothing
 *  that page offered disappears when a keyword page takes its address. */
export interface LandingExtras {
  /** The older destination's photo, used only while the keyword page has
   *  none of its own — so publishing never swaps a photo for a blank. */
  heroImage?: string;
  attractions?: Attraction[];
  attractionsImage?: string;
  serviceLinks?: { href: string; label: string }[];
}

export function LandingPageView({
  page,
  listings,
  related,
  extras,
}: {
  page: LandingPage;
  /** Every public listing; the page picks its own. */
  listings: Listing[];
  related: RelatedLink[];
  extras?: LandingExtras;
}) {
  const path = landingPath(page);
  const h1 = landingH1(page);
  const sections = buildSections(page, listings);
  const exact = sections.filter((s) => s.mode === "exact");
  const exactCount = exact.reduce((n, s) => n + s.total, 0);
  const countLabel = listingCountLabel(exactCount);

  /* The place as it reads inside a sentence: "Attabad Lake", "Skardu",
     "Gilgit-Baltistan". */
  const places = cleanPlaces(page.filter_places);
  const placeName =
    page.kind === "destination"
      ? page.name.split(",")[0].trim()
      : places.length
        ? placeLabel(places[0])
        : "Gilgit-Baltistan";
  const preposition = page.kind === "destination" && places.length ? "for" : "in";

  const crumbs =
    page.kind === "destination"
      ? [
          { name: "Home", path: "/" },
          { name: "Destinations", path: "/destinations" },
          { name: placeName, path },
        ]
      : [
          { name: "Home", path: "/" },
          { name: page.name, path },
        ];

  const ownHero = page.hero_image?.trim() || "";
  const hero = ownHero || extras?.heroImage?.trim() || "";
  /* The credit belongs to the page's own photo, never to a borrowed one. */
  const credit = ownHero ? page.hero_credit?.trim() || "" : "";
  const description = landingDescription(page);
  /* "On this page": the article's h2 headings, with the same ids the
     renderer puts on them. */
  const outline = page.article ? outlineOf(page.article, 0) : [];

  return (
    <>
      <BreadcrumbJsonLd items={crumbs} />
      {page.kind === "destination" ? (
        <TouristDestinationJsonLd
          name={page.name}
          description={description}
          image={hero || null}
          path={path}
          containedIn="Gilgit-Baltistan"
        />
      ) : (
        /* A page about a kind of trip or a kind of company is not itself a
           place, so it is described as what it is: a list of listings. */
        <ListingItemListJsonLd
          name={page.name}
          items={exact.flatMap((s) =>
            s.items.map((l) => ({ title: l.title, path: `/listings/${l.id}` }))
          )}
        />
      )}
      {/* FAQ markup only for the questions rendered below. */}
      <FaqJsonLd items={page.faq} />

      <Navbar />
      <main className="min-h-screen">
        {/* ---------------- Hero ---------------- */}
        <section className="relative isolate overflow-hidden bg-gradient-forest">
          {hero && (
            <div className="absolute inset-0 -z-10">
              {/* A real <img>, not a CSS background: the alt text is read by
                  search engines and screen readers. It is the largest thing
                  on first paint, so it loads eagerly; every other image on
                  the page is lazy. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo(hero, 1600)}
                alt={landingHeroAlt(page)}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-forest-900/90 via-forest-900/55 to-forest-900/45" />
            </div>
          )}

          <div className="container-px flex min-h-[300px] flex-col justify-end py-10 sm:min-h-[360px]">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1 text-xs font-semibold text-white/80">
                {crumbs.map((c, i) => (
                  <li key={c.path} className="flex items-center gap-1">
                    {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-white/50" aria-hidden />}
                    {i < crumbs.length - 1 ? (
                      <Link href={c.path} className="hover:text-gold">
                        {c.name}
                      </Link>
                    ) : (
                      <span aria-current="page" className="text-gold">
                        {c.name}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>

            <h1 className="mt-3 max-w-4xl font-display text-3xl font-extrabold leading-tight text-white sm:text-5xl">
              {h1}
            </h1>
            {page.short_line && (
              <p className="mt-2 max-w-2xl text-base text-white/85 sm:text-lg">{page.short_line}</p>
            )}
            {countLabel && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-gold">
                <MapPin className="h-4 w-4" /> {countLabel} on REGO
              </p>
            )}
          </div>

          {/* Photo credit. Creative Commons photos are free to use on the
              condition that the author and licence are named where the photo
              is shown — this line is that condition, not decoration. */}
          {credit && (
            <p className="absolute bottom-2 right-3 max-w-[70%] text-right text-[10px] leading-tight text-white/75">
              {page.hero_credit_url ? (
                <a
                  href={page.hero_credit_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline decoration-white/40 underline-offset-2 hover:text-white"
                >
                  {credit}
                </a>
              ) : (
                credit
              )}
            </p>
          )}
        </section>

        {/* ---------------- Intro ---------------- */}
        {page.intro && (
          <section className="container-px pt-8 sm:pt-10">
            <p className="max-w-3xl text-lg leading-relaxed text-foreground">{page.intro}</p>
          </section>
        )}

        {/* ---------------- Listings ---------------- */}
        <div className="container-px space-y-12 py-10 sm:py-12">
          {sections.map((s) => (
            <ListingSection
              key={s.def.key}
              section={s}
              placeName={placeName}
              preposition={preposition}
              fallbackPlaces={page.fallback_places}
            />
          ))}
        </div>

        {/* ---------------- Carried over from the destination page ---------------- */}
        {extras?.attractions && extras.attractions.length > 0 && (
          <AttractionsSection
            items={extras.attractions}
            destinationName={placeName}
            fallbackImage={extras.attractionsImage}
          />
        )}
        {extras?.serviceLinks && extras.serviceLinks.length > 0 && (
          <section className="container-px py-8">
            <h2 className="font-display text-2xl font-bold text-forest">
              What you can book in {placeName}
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {extras.serviceLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-forest transition-colors hover:border-forest-600 hover:bg-forest-50"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ---------------- Guide article ----------------
            Full container width, like the listings above it: the guide in a
            card on the left, and beside it a panel that stays in view with
            the contents of the article and the next things to do. The text
            column itself stays a readable width — a line of prose running
            the whole 1,300px is harder to read, not more premium. */}
        {page.article && (
          <section className="border-t border-border bg-muted/30">
            <div className="container-px py-12 sm:py-14">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
                <article className="rounded-3xl border border-border/70 bg-card p-6 shadow-premium sm:p-10 lg:p-12">
                  <p className="text-xs font-bold uppercase tracking-wider text-gold">
                    Travel guide
                  </p>
                  <StoryMarkdown
                    className="mt-2"
                    text={page.article}
                    paragraphClassName="text-base leading-relaxed text-foreground sm:text-[17px]"
                    trusted
                    headingOffset={0}
                    anchorHeadings
                  />
                </article>

                <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
                  {outline.length > 1 && (
                    <nav
                      aria-label="On this page"
                      className="rounded-3xl border border-border/70 bg-card p-5 shadow-premium"
                    >
                      <p className="font-display text-sm font-bold uppercase tracking-wide text-forest">
                        On this page
                      </p>
                      <ol className="mt-3 space-y-1">
                        {outline.map((h, i) => (
                          <li key={h.id}>
                            <a
                              href={`#${h.id}`}
                              className="flex gap-2.5 rounded-lg px-2 py-1.5 text-sm leading-snug text-muted-foreground transition-colors hover:bg-forest-50 hover:text-forest"
                            >
                              <span className="w-4 shrink-0 text-right font-semibold tabular-nums text-gold">
                                {i + 1}
                              </span>
                              {h.text}
                            </a>
                          </li>
                        ))}
                        {page.faq.length > 0 && (
                          <li>
                            <a
                              href="#faq"
                              className="flex gap-2.5 rounded-lg px-2 py-1.5 text-sm leading-snug text-muted-foreground transition-colors hover:bg-forest-50 hover:text-forest"
                            >
                              <span className="w-4 shrink-0 text-right font-semibold text-gold">?</span>
                              Frequently asked questions
                            </a>
                          </li>
                        )}
                      </ol>
                    </nav>
                  )}

                  <div className="overflow-hidden rounded-3xl bg-gradient-forest p-5 text-white shadow-premium">
                    <p className="font-display text-lg font-bold leading-snug">
                      Plan {placeName} on REGO
                    </p>
                    {countLabel && (
                      <p className="mt-1 text-sm font-semibold text-gold">{countLabel} from local providers</p>
                    )}
                    <div className="mt-4 grid gap-2">
                      <Link
                        href="/rego-ai"
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-gold px-4 py-2.5 text-sm font-bold text-forest-900 transition-transform hover:-translate-y-0.5"
                      >
                        <Sparkles className="h-4 w-4" /> Plan your trip
                      </Link>
                      <Link
                        href="/map"
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-white/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                      >
                        <MapIcon className="h-4 w-4" /> Open the REGO map
                      </Link>
                      <Link
                        href="/partner"
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-white/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                      >
                        <Store className="h-4 w-4" /> List your service
                      </Link>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </section>
        )}

        {/* ---------------- FAQ ----------------
            Two columns of cards across the full width. Every answer is on
            the page as text (not hidden behind a click), which is what the
            FAQ markup above describes. */}
        {page.faq.length > 0 && (
          <section id="faq" className="container-px scroll-mt-28 py-12 sm:py-14">
            <p className="text-xs font-bold uppercase tracking-wider text-gold">Good to know</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-forest sm:text-3xl">
              {placeName}: frequently asked questions
            </h2>
            <dl className="mt-6 grid gap-4 md:grid-cols-2">
              {page.faq.map((f, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft sm:p-6"
                >
                  <dt className="flex gap-3 font-display text-base font-bold leading-snug text-forest">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold/20 text-xs font-bold text-forest">
                      {i + 1}
                    </span>
                    {f.q}
                  </dt>
                  <dd className="mt-2 pl-9 leading-relaxed text-muted-foreground">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* ---------------- Related destinations ---------------- */}
        {related.length > 0 && (
          <section className="container-px pb-12">
            <h2 className="font-display text-2xl font-bold text-forest">Related destinations</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {related.map((r) => (
                <Link
                  key={r.href}
                  href={r.href}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-forest transition-colors hover:border-forest-600 hover:bg-forest-50"
                >
                  {r.name}
                </Link>
              ))}
              <Link
                href="/destinations"
                className="inline-flex items-center gap-1 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-forest-700"
              >
                All destinations <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        )}

        {/* ---------------- Call to action ---------------- */}
        <section className="container-px pb-16">
          <div className="overflow-hidden rounded-3xl bg-gradient-forest p-8 text-white shadow-premium sm:p-12">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Plan your trip on REGO</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
              REGO is a marketplace for Gilgit-Baltistan. Compare local hotels, tours, guides and
              cars, see them on the map, and book with the provider you choose.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/rego-ai"
                className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-forest-900 transition-transform hover:-translate-y-0.5"
              >
                <Sparkles className="h-4 w-4" /> Plan your trip on REGO
              </Link>
              <Link
                href="/map"
                className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                <MapIcon className="h-4 w-4" /> Open the REGO map
              </Link>
              <Link
                href="/listings"
                className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Browse all listings <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

/* ------------------------------------------------------------------ */

function ListingSection({
  section,
  placeName,
  preposition,
  fallbackPlaces,
}: {
  section: BuiltSection<Listing>;
  placeName: string;
  preposition: string;
  fallbackPlaces: string[];
}) {
  const { def, mode, items, total } = section;
  const heading = `${def.label} ${preposition} ${placeName}`;

  /* Says where the cards are really from. Without this line a Skardu hotel
     under an "Attabad Lake" heading would simply be wrong. */
  const note =
    mode === "fallback"
      ? `No ${def.noun} are listed on REGO for ${placeName} yet. Showing providers in ${joinPlaces(fallbackPlaces)}.`
      : mode === "region"
        ? `No ${def.noun} are listed on REGO for ${placeName} yet. Showing providers from across Gilgit-Baltistan.`
        : mode === "empty"
          ? `No ${def.noun} are listed on REGO yet.`
          : null;

  return (
    <section aria-labelledby={`sec-${def.key}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={`sec-${def.key}`} className="font-display text-2xl font-bold text-forest">
            {heading}
          </h2>
          {mode === "exact" && (
            <p className="mt-1 text-sm text-muted-foreground">
              {total} listed on REGO{total > items.length ? ` — showing ${items.length}` : ""}
            </p>
          )}
        </div>
        <Link
          href={def.browseHref}
          className="inline-flex items-center gap-1 text-sm font-semibold text-forest-600 hover:text-gold"
        >
          See all {def.label.toLowerCase()} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {note && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-dashed border-border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{note}</p>
          <Link
            href="/partner"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-forest-700"
          >
            <Store className="h-4 w-4" /> List your service on REGO
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      )}
    </section>
  );
}
