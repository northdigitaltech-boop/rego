"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Loader2, TrendingUp, X } from "lucide-react";

import { SearchResultList, useSearchIndex } from "@/components/search/search-results";
import {
  STATIC_SEARCH_ITEMS,
  allResultsHref,
  searchSite,
  type SearchItem,
} from "@/lib/site-search";
import {
  getRecentSearches,
  addRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
  POPULAR_DESTINATIONS,
  type RecentSearch,
} from "@/lib/search-memory";
import { cn } from "@/lib/utils";

/* ============================================================
 * The search field in the homepage hero.
 *
 * It used to know about destinations and hotels only, and matched the
 * typed text against their names — so "hotel" found nothing unless a
 * hotel was called that, and tours, guides, cars and companies could
 * not be found at all.
 *
 * It now searches the whole site index (lib/site-search.ts): every
 * listing of every kind, destinations, services and blog posts, ranked
 * and grouped. One letter is enough.
 *
 * WHAT A PICK DOES
 *   A destination fills the field — the traveller usually still wants
 *   to choose dates, then press Search. Anything else (a hotel, a tour,
 *   a service page) is a specific thing, so it opens straight away.
 * ============================================================ */

interface MemoryItem {
  label: string;
  sub: string;
  href: string;
  kind: "recent" | "popular";
}

export function SiteSearch({
  value,
  onChange,
  onPick,
  onSubmit,
  placeholder,
  className,
  service,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (href: string) => void;
  /** Enter pressed with nothing highlighted — run the form's own search. */
  onSubmit?: () => void;
  placeholder?: string;
  className?: string;
  /** Active service tab, stored alongside a recent search. */
  service?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  /* The index is fetched the first time the field is focused or hovered,
     not on page load. */
  const [wanted, setWanted] = React.useState(false);
  const [recent, setRecent] = React.useState<RecentSearch[]>([]);
  const [cursor, setCursor] = React.useState(-1);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const index = useSearchIndex(wanted);

  React.useEffect(() => setRecent(getRecentSearches()), []);

  React.useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const q = value.trim();
  const loading = wanted && index === null;

  /* While the listings are still arriving, the services and pages that are
     always there can already be matched — the list is never blank for a
     second and then full. */
  const results = React.useMemo(
    () => (q ? searchSite(index ?? STATIC_SEARCH_ITEMS, q, { perGroup: 4, max: 12 }) : null),
    [q, index]
  );

  /* Nothing typed → recent searches, then popular destinations. */
  const memory: MemoryItem[] = React.useMemo(() => {
    if (q) return [];
    const r: MemoryItem[] = recent.map((x) => ({
      label: x.label,
      sub: x.service ? `Recent · ${x.service}` : "Recent search",
      href: x.href ?? "",
      kind: "recent",
    }));
    const seen = new Set(r.map((x) => x.label.toLowerCase()));
    const p: MemoryItem[] = POPULAR_DESTINATIONS.filter(
      (d) => !seen.has(d.label.toLowerCase())
    ).map((d) => ({
      label: d.label,
      sub: "Popular in Gilgit-Baltistan",
      href: d.href,
      kind: "popular",
    }));
    return [...r, ...p].slice(0, 8);
  }, [q, recent]);

  const count = results ? results.flat.length : memory.length;
  React.useEffect(() => setCursor(-1), [q, open]);

  const remember = (label: string, href?: string) => {
    addRecentSearch({ label, href, service });
    setRecent(getRecentSearches());
  };

  const pickResult = (it: SearchItem) => {
    remember(it.label, it.href);
    setOpen(false);
    if (it.group === "destination") {
      onChange(it.label);
      onPick(it.href);
      return;
    }
    router.push(it.href);
  };

  const pickMemory = (it: MemoryItem) => {
    onChange(it.label);
    setOpen(false);
    remember(it.label, it.href || undefined);
    if (it.href) onPick(it.href);
  };

  const seeAll = () => {
    if (!q) return;
    remember(q);
    setOpen(false);
    router.push(allResultsHref(q));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "Enter") {
      if (open && cursor >= 0 && cursor < count) {
        e.preventDefault();
        if (results) pickResult(results.flat[cursor]);
        else pickMemory(memory[cursor]);
      } else if (onSubmit) {
        e.preventDefault();
        setOpen(false);
        onSubmit();
      }
      return;
    }
    if (!open || count === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (c + 1) % count);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (c <= 0 ? count - 1 : c - 1));
    }
  };

  const showList = open && (q ? true : memory.length > 0);

  return (
    <div
      ref={boxRef}
      className="relative w-full"
      onPointerEnter={() => setWanted(true)}
    >
      <div className="flex items-center gap-1">
        <input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setWanted(true);
            setOpen(true);
          }}
          onFocus={() => {
            setWanted(true);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          /* A placeholder is not an accessible name — screen readers need this. */
          aria-label={placeholder || "Search"}
          role="combobox"
          aria-expanded={showList}
          aria-autocomplete="list"
          aria-controls="site-search-list"
          aria-activedescendant={cursor >= 0 ? `site-search-opt-${cursor}` : undefined}
          autoComplete="off"
          className={className}
        />
        {value && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onChange("");
              onPick("");
              setOpen(true);
            }}
            aria-label="Clear search"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-forest"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showList && (
        <ul
          id="site-search-list"
          role="listbox"
          /* On a phone this starts at the text, 45px in from the edge of the
             field; pulled back so it lines up with the search card instead of
             running off the right of the screen. */
          className="absolute -left-[2.8125rem] top-full z-50 mt-3 max-h-[26rem] w-[calc(100vw-4rem)] sm:left-0 sm:w-[26rem] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-white py-1 text-left shadow-premium-lg"
        >
          {/* ---------- Typed: ranked, grouped results ---------- */}
          {results && (
            <>
              <SearchResultList
                sections={results.sections}
                query={q}
                cursor={cursor}
                onHover={setCursor}
                onPick={pickResult}
                idPrefix="site-search-opt"
              />

              {loading && (
                <li className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching hotels, tours, guides and cars…
                </li>
              )}

              {!loading && results.total === 0 && (
                <li className="px-3 py-3 text-sm text-muted-foreground">
                  Nothing found for “{q}”. Try a place (Skardu, Hunza) or a service (hotel, tour,
                  guide, car).
                </li>
              )}

              {results.listingTotal > 0 && (
                <li className="border-t border-border">
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      seeAll();
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold text-forest-600 hover:bg-forest-50"
                  >
                    <span>
                      See all {results.listingTotal} listing{results.listingTotal === 1 ? "" : "s"} for “{q}”
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                </li>
              )}
            </>
          )}

          {/* ---------- Nothing typed: recent and popular ---------- */}
          {!results && (
            <>
              {recent.length > 0 && (
                <li className="flex items-center justify-between px-3 py-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Recent
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      clearRecentSearches();
                      setRecent([]);
                    }}
                    className="text-[11px] font-semibold text-forest-600 hover:text-gold"
                  >
                    Clear
                  </button>
                </li>
              )}

              {memory.map((it, i) => (
                <li
                  key={`${it.kind}-${it.label}-${i}`}
                  id={`site-search-opt-${i}`}
                  role="option"
                  aria-selected={cursor === i}
                >
                  <div className={cn("group flex items-center", cursor === i && "bg-forest-50")}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        pickMemory(it);
                      }}
                      onMouseEnter={() => setCursor(i)}
                      className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left hover:bg-forest-50"
                    >
                      {it.kind === "recent" ? (
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-forest">{it.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{it.sub}</span>
                      </span>
                    </button>

                    {it.kind === "recent" && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          removeRecentSearch(it.label);
                          setRecent(getRecentSearches());
                        }}
                        aria-label={`Remove ${it.label} from recent searches`}
                        className="mr-2 grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-forest group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </li>
              ))}

              <li className="border-t border-border px-3 py-1.5">
                <span className="text-[11px] text-muted-foreground">
                  Type anything — a place, a hotel, a tour, a guide, a car
                </span>
              </li>
            </>
          )}
        </ul>
      )}
    </div>
  );
}
