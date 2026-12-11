"use client";

import { cn } from "@/lib/utils";

export type SortId =
  | "featured"
  | "price-low"
  | "price-high"
  | "rating"
  | "reviews";

export const SORT_OPTIONS: { id: SortId; label: string }[] = [
  { id: "featured", label: "Featured" },
  { id: "price-low", label: "Price: Low to High" },
  { id: "price-high", label: "Price: High to Low" },
  { id: "rating", label: "Top Rated" },
  { id: "reviews", label: "Most Reviewed" },
];

/** Shared sort tabs — matches the homepage. */
export function SortBar({
  value,
  onChange,
  className,
  showRatingSorts = false,
}: {
  value: SortId;
  onChange: (s: SortId) => void;
  className?: string;
  /** "Top Rated" / "Most Reviewed" sort nothing until real reviews exist,
      so they are hidden unless the caller says there are enough. */
  showRatingSorts?: boolean;
}) {
  const options = showRatingSorts
    ? SORT_OPTIONS
    : SORT_OPTIONS.filter((o) => o.id !== "rating" && o.id !== "reviews");
  return (
    <div className={cn("no-scrollbar flex gap-2 overflow-x-auto pb-1", className)}>
      {options.map((s) => (
        <button
          key={s.id}
          onClick={() => onChange(s.id)}
          className={cn(
            "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-all",
            value === s.id
              ? "bg-gradient-forest text-white shadow-soft"
              : "border border-border bg-card text-forest hover:border-forest/40"
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** A usable rank, or +Infinity so unranked items sort after ranked ones. */
function rankOf(v: number | null | undefined): number {
  const n = Number(v);
  return v != null && Number.isFinite(n) && n > 0 ? n : Number.POSITIVE_INFINITY;
}

/** Generic sort over any item via an accessor returning sortable fields. */
export function sortItems<T>(
  items: T[],
  sort: SortId,
  get: (t: T) => {
    price: number;
    rating: number;
    reviews: number;
    featured?: boolean;
    /** Admin rank (featured_order): 1 is shown first. Empty = no rank. */
    order?: number | null;
  }
): T[] {
  const arr = [...items];
  switch (sort) {
    case "price-low":
      arr.sort((a, b) => get(a).price - get(b).price);
      break;
    case "price-high":
      arr.sort((a, b) => get(b).price - get(a).price);
      break;
    case "rating":
      arr.sort(
        (a, b) => get(b).rating - get(a).rating || get(b).reviews - get(a).reviews
      );
      break;
    case "reviews":
      arr.sort((a, b) => get(b).reviews - get(a).reviews);
      break;
    default:
      /* "Featured" = the order the admin chose. Ranked listings first
         (1, 2, 3 …), then featured ones, then the rest by rating. */
      arr.sort((a, b) => {
        const ra = rankOf(get(a).order);
        const rb = rankOf(get(b).order);
        return (
          ra - rb ||
          Number(!!get(b).featured) - Number(!!get(a).featured) ||
          get(b).rating - get(a).rating
        );
      });
  }
  return arr;
}
