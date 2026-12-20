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

import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";

import { loadSearchIndex } from "@/lib/site-search-data";
import {
  GROUP_LABELS,
  type SearchGroup,
  type SearchItem,
  type SearchSection,
} from "@/lib/site-search";
import { cn, formatPrice, photo } from "@/lib/utils";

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

/**
 * The picture on a result. A real photo when the item has one; otherwise
 * the icon for its kind on a tinted tile — never a stand-in photograph.
 */
function Thumb({ item, className, width }: { item: SearchItem; className: string; width: number }) {
  const Icon = ICONS[item.group];
  const src = item.image ? photo(item.image, width) : "";
  /* photo() turns a stock placeholder into /no-photo.svg; show the icon
     tile for that too, so a result never carries a "no photo" banner. */
  if (!src || src === "/no-photo.svg") {
    return (
      <span className={cn("grid shrink-0 place-items-center bg-forest-50 text-forest-600", className)}>
        <Icon className="h-1/3 w-1/3 min-h-4 min-w-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn("shrink-0 bg-forest-50 object-cover", className)}
    />
  );
}

/** Price and rating, when the item really has them. */
function Meta({ item, className }: { item: SearchItem; className?: string }) {
  const hasPrice = typeof item.price === "number" && item.price > 0;
  const hasRating = (item.reviews ?? 0) > 0 && (item.rating ?? 0) > 0;
  if (!hasPrice && !hasRating) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-x-3 gap-y-0.5", className)}>
      {hasPrice && (
        <span className="font-semibold text-forest">
          {formatPrice(item.price)}
          {item.unit && <span className="font-normal text-muted-foreground"> / {item.unit}</span>}
        </span>
      )}
      {hasRating && (
        <span className="inline-flex items-center gap-1 text-forest">
          <Star className="h-3.5 w-3.5 fill-gold text-gold" />
          {(item.rating as number).toFixed(1)}
          <span className="text-muted-foreground">({item.reviews})</span>
        </span>
      )}
    </span>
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
          <ul role="group" aria-label={s.label} className="space-y-1 px-2">
            {s.items.map((it) => {
              n += 1;
              const i = n;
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
                    onFocus={() => onHover(i)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border p-1.5 pr-3 text-left transition-colors",
                      cursor === i
                        ? "border-forest-600/40 bg-forest-50 shadow-soft"
                        : "border-transparent hover:border-border hover:bg-forest-50/60"
                    )}
                  >
                    <Thumb item={it} width={160} className="h-12 w-16 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-forest">
                        <Highlight text={it.label} query={query} />
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{it.sub}</span>
                    </span>
                    <Meta item={it} className="hidden shrink-0 flex-col items-end text-xs sm:flex" />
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

/**
 * The large card beside the results: everything known about the result
 * under the pointer (or the arrow keys), so a traveller can tell two
 * similar names apart without opening either.
 */
export function SearchPreview({ item, onOpen }: { item: SearchItem; onOpen: (item: SearchItem) => void }) {
  return (
    <div className="flex h-full flex-col">
      <Thumb item={item} width={700} className="aspect-[16/10] w-full rounded-2xl" />
      <p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-gold">
        {GROUP_LABELS[item.group]}
      </p>
      <p className="mt-1 font-display text-xl font-bold leading-snug text-forest">{item.label}</p>
      <p className="mt-1 text-sm text-muted-foreground">{item.sub}</p>

      {item.provider && (
        <p className="mt-1 text-xs font-medium text-forest-600">by {item.provider}</p>
      )}
      <Meta item={item} className="mt-3 text-sm" />

      {item.facts && item.facts.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {item.facts.map((f) => (
            <li key={f} className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-medium text-forest">
              {f}
            </li>
          ))}
        </ul>
      )}

      {item.summary && (
        <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
      )}

      <Link
        href={item.href}
        onClick={(e) => {
          e.preventDefault();
          onOpen(item);
        }}
        className="mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-forest-700"
      >
        Open <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
