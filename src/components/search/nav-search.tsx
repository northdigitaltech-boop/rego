"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Clock, Loader2, Search, TrendingUp, X } from "lucide-react";

import { SearchPreview, SearchResultList, useSearchIndex } from "@/components/search/search-results";
import {
  STATIC_SEARCH_ITEMS,
  allResultsHref,
  searchSite,
  type SearchItem,
} from "@/lib/site-search";
import {
  addRecentSearch,
  getRecentSearches,
  POPULAR_DESTINATIONS,
  type RecentSearch,
} from "@/lib/search-memory";
import { cn } from "@/lib/utils";

/* ============================================================
 * Search from the navbar — on every page, not only the homepage.
 *
 * Magnifier buttons that open a search panel over the page. It uses
 * the same index and the same ranking as the hero search
 * (lib/site-search.ts), so the two never disagree.
 *
 * Opens with the button, with Ctrl+K / ⌘K, or with "/" when the cursor
 * is not in a text field. Closes with Esc, a click outside, or on
 * arriving at another page.
 *
 * The panel is rendered into <body> (a portal). The navbar's own box
 * ignores pointer events so the page can be clicked through its
 * margins, and a panel inside it would inherit that.
 * ============================================================ */

/** Shortcuts shown before anything is typed. */
const QUICK_LINKS: { label: string; href: string }[] = [
  { label: "Hotels", href: "/categories/hotels" },
  { label: "Tour packages", href: "/categories/tours" },
  { label: "Tour guides", href: "/categories/guides" },
  { label: "Transport", href: "/categories/transport" },
  { label: "Road updates", href: "/roadside/updates" },
  { label: "Rego Map", href: "/map" },
];

/** Fired by every search button; the one dialog listens for it. */
const OPEN_EVENT = "rego:open-search";

/**
 * A magnifier button. There can be several (the desktop bar and the mobile
 * bar each have one); they all open the same single dialog, so there is one
 * panel and one set of keyboard shortcuts however many buttons exist.
 */
export function NavSearchButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      aria-label="Search"
      title="Search (Ctrl+K)"
      aria-haspopup="dialog"
      className={className}
    >
      <Search className="h-5 w-5 shrink-0" />
    </button>
  );
}

/** The search panel. Mount exactly one. */
export function NavSearchDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [cursor, setCursor] = React.useState(-1);
  const [recent, setRecent] = React.useState<RecentSearch[]>([]);
  const [mounted, setMounted] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const index = useSearchIndex(open);

  React.useEffect(() => setMounted(true), []);

  /* Arriving somewhere closes the panel and clears the box. */
  React.useEffect(() => {
    setOpen(false);
    setQ("");
  }, [pathname]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const el = document.activeElement as HTMLElement | null;
        const typing =
          el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
        if (!typing) {
          e.preventDefault();
          setOpen(true);
        }
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    setRecent(getRecentSearches());
    setCursor(-1);
    /* The page behind must not scroll while the panel is up. */
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(t);
    };
  }, [open]);

  const query = q.trim();
  const loading = open && index === null;
  const results = React.useMemo(
    () => (query ? searchSite(index ?? STATIC_SEARCH_ITEMS, query, { perGroup: 5, max: 20 }) : null),
    [query, index]
  );
  React.useEffect(() => setCursor(-1), [query]);

  /* What the preview shows: the highlighted result, else the best match. */
  const preview: SearchItem | null = results?.flat[cursor] ?? results?.flat[0] ?? null;

  const go = (href: string, label?: string) => {
    if (label) addRecentSearch({ label, href });
    setOpen(false);
    router.push(href);
  };

  const pick = (it: SearchItem) => go(it.href, it.label);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    const flat = results?.flat ?? [];
    if (e.key === "Enter") {
      e.preventDefault();
      if (!query) return;
      /* Enter takes the highlighted result, else the best one; with no
         match at all it still runs the search on the listings page. */
      const target = cursor >= 0 ? flat[cursor] : flat[0];
      if (target) pick(target);
      else go(allResultsHref(query), query);
      return;
    }
    if (flat.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (c + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (c <= 0 ? flat.length - 1 : c - 1));
    }
  };

  /* Keep the highlighted row in view while arrowing through a long list. */
  React.useEffect(() => {
    if (cursor < 0) return;
    document.getElementById(`nav-search-opt-${cursor}`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  return (
    <>
      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search REGO"
            className="backdrop-in fixed inset-0 z-[200] flex items-start justify-center bg-forest-900/50 px-3 pt-[4.5rem] backdrop-blur-sm sm:pt-24"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              className={cn(
                "flex max-h-[calc(100dvh-6rem)] w-full flex-col overflow-hidden rounded-3xl border border-border bg-white shadow-premium-lg transition-[max-width] duration-base sm:max-h-[calc(100dvh-9rem)]",
                /* Wider once there is something to preview. */
                preview ? "max-w-2xl lg:max-w-5xl" : "max-w-2xl"
              )}
            >
              {/* ---------- Input ---------- */}
              <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
                {loading ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-forest-600" />
                ) : (
                  <Search className="h-5 w-5 shrink-0 text-forest-600" />
                )}
                <input
                  ref={inputRef}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Search hotels, tours, guides, cars, places…"
                  aria-label="Search REGO"
                  role="combobox"
                  aria-expanded={Boolean(results)}
                  aria-autocomplete="list"
                  aria-controls="nav-search-list"
                  aria-activedescendant={cursor >= 0 ? `nav-search-opt-${cursor}` : undefined}
                  autoComplete="off"
                  enterKeyHint="search"
                  className="min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => {
                      setQ("");
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-forest"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="shrink-0 rounded-lg border border-border px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  Esc
                </button>
              </div>

              {/* ---------- Results (left) and preview (right) ----------
                  The preview shows the result under the pointer or the arrow
                  keys, and the best match until one is chosen. Below 1024px
                  there is no room for it, so the cards stand alone. */}
              <div className="flex min-h-0 flex-1">
              <ul id="nav-search-list" role="listbox" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain py-1">
                {results ? (
                  <>
                    <SearchResultList
                      sections={results.sections}
                      query={query}
                      cursor={cursor}
                      onHover={setCursor}
                      onPick={pick}
                      idPrefix="nav-search-opt"
                    />
                    {loading && (
                      <li className="px-4 py-3 text-sm text-muted-foreground">
                        Searching hotels, tours, guides and cars…
                      </li>
                    )}
                    {!loading && results.total === 0 && (
                      <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                        Nothing found for “{query}”. Try a place (Skardu, Hunza) or a service (hotel,
                        tour, guide, car).
                      </li>
                    )}
                  </>
                ) : (
                  <li role="presentation" className="space-y-4 px-4 py-4">
                    {recent.length > 0 && (
                      <div>
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                          Recent
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {recent.slice(0, 6).map((r) => (
                            <button
                              key={`${r.label}-${r.at}`}
                              type="button"
                              onClick={() => (r.href ? go(r.href, r.label) : setQ(r.label))}
                              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-forest hover:bg-forest-50"
                            >
                              <Clock className="h-3.5 w-3.5 text-muted-foreground" /> {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        Popular destinations
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {POPULAR_DESTINATIONS.map((d) => (
                          <button
                            key={d.href}
                            type="button"
                            onClick={() => go(d.href, d.label)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-forest hover:bg-forest-50"
                          >
                            <TrendingUp className="h-3.5 w-3.5 text-gold" /> {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        Quick links
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_LINKS.map((l) => (
                          <button
                            key={l.href}
                            type="button"
                            onClick={() => go(l.href)}
                            className="rounded-full bg-forest-50 px-3 py-1.5 text-sm font-semibold text-forest hover:bg-forest-100"
                          >
                            {l.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </li>
                )}
              </ul>
              {preview && (
                <aside
                  aria-live="polite"
                  className="hidden w-[340px] shrink-0 overflow-y-auto border-l border-border bg-muted/30 p-4 lg:block"
                >
                  <SearchPreview item={preview} onOpen={pick} />
                </aside>
              )}
              </div>

              {/* ---------- Footer ---------- */}
              {results && results.listingTotal > 0 && (
                <button
                  type="button"
                  onClick={() => go(allResultsHref(query), query)}
                  className={cn(
                    "flex items-center justify-between gap-2 border-t border-border px-4 py-3 text-left text-sm font-semibold text-forest-600 hover:bg-forest-50 sm:px-5"
                  )}
                >
                  <span>
                    See all {results.listingTotal} listing{results.listingTotal === 1 ? "" : "s"} for “{query}”
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
