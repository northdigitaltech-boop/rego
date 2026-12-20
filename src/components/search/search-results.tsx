"use client";

import * as React from "react";
import {
  BedDouble,
  Briefcase,
  Camera,
  Car,
  Compass,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Mountain,
  Newspaper,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";

import { loadSearchIndex } from "@/lib/site-search-data";
import type { SearchGroup, SearchItem, SearchSection } from "@/lib/site-search";
import { cn } from "@/lib/utils";

/* Shared by the hero search and the navbar search, so the two look and
   behave the same. */

const ICONS: Record<SearchGroup, typeof MapPin> = {
  category: LayoutGrid,
  destination: MapPin,
  stay: BedDouble,
  tour: MapIcon,
  company: Briefcase,
  guide: UserRound,
  transport: Car,
  food: UtensilsCrossed,
  activity: Mountain,
  media: Camera,
  service: Compass,
  article: Newspaper,
};

/**
 * The search index, loaded the first time `wanted` is true.
 * null while loading.
 */
export function useSearchIndex(wanted: boolean): SearchItem[] | null {
  const [items, setItems] = React.useState<SearchItem[] | null>(null);
  React.useEffect(() => {
    if (!wanted || items) return;
    let alive = true;
    loadSearchIndex().then((all) => {
      if (alive) setItems(all);
    });
    return () => {
      alive = false;
    };
  }, [wanted, items]);
  return items;
}

/** The typed letters, bold, inside a result's name. */
function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (tokens.length === 0) return <>{text}</>;
  const lower = text.toLowerCase();
  let at = -1;
  let len = 0;
  for (const t of tokens) {
    /* Prefer the start of a word, which is where the ranking looked first. */
    const word = new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).exec(lower);
    const i = word ? word.index + word[1].length : lower.indexOf(t);
    if (i >= 0) {
      at = i;
      len = t.length;
      break;
    }
  }
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-bold text-forest-700 underline decoration-gold decoration-2 underline-offset-2">
        {text.slice(at, at + len)}
      </mark>
      {text.slice(at + len)}
    </>
  );
}

export function SearchResultList({
  sections,
  query,
  cursor,
  onHover,
  onPick,
  idPrefix,
}: {
  sections: SearchSection[];
  query: string;
  /** Index into the flat list, or -1. */
  cursor: number;
  onHover: (index: number) => void;
  onPick: (item: SearchItem) => void;
  idPrefix: string;
}) {
  let n = -1;
  return (
    <>
      {sections.map((s) => (
        <li key={s.group} role="presentation">
          <p className="flex items-center justify-between px-3 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            <span>{s.label}</span>
            {s.total > s.items.length && (
              <span className="font-semibold normal-case tracking-normal">
                {s.items.length} of {s.total}
              </span>
            )}
          </p>
          <ul role="group" aria-label={s.label}>
            {s.items.map((it) => {
              n += 1;
              const i = n;
              const Icon = ICONS[it.group];
              return (
                <li key={it.href} id={`${idPrefix}-${i}`} role="option" aria-selected={cursor === i}>
                  <button
                    type="button"
                    /* mousedown, not click: the input must not lose focus
                       (and close the list) before the pick is registered. */
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onPick(it);
                    }}
                    onMouseEnter={() => onHover(i)}
                    className={cn(
                      "flex w-full items-center gap-3 px-3 py-2 text-left transition-colors",
                      cursor === i ? "bg-forest-50" : "hover:bg-forest-50"
                    )}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-600">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-forest">
                        <Highlight text={it.label} query={query} />
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{it.sub}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </>
  );
}
