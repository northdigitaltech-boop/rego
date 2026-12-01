"use client";

import * as React from "react";
import { Star, MapPin, ShieldCheck, Award, Share2, Heart, Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { visibleRankingBadge } from "@/lib/ranking-badge";

/**
 * Premium detail-page header: large name, address, rating/reviews, verified +
 * ranking badges, and share/save actions. Reusable across all listing types.
 */
export function ListingDetailHeader({
  title,
  location,
  rating,
  reviews,
  verified,
  badge,
  saved,
  onToggleSave,
}: {
  title: string;
  location: string;
  rating?: number;
  reviews?: number;
  verified?: boolean;
  badge?: string;
  saved?: boolean;
  onToggleSave?: () => void;
}) {
  const [copied, setCopied] = React.useState(false);
  /* Restarts the save "pop" each time something is saved. */
  const [burst, setBurst] = React.useState(0);
  // "Top Rated" needs a review behind it — see lib/ranking-badge.ts.
  badge = visibleRankingBadge(badge, reviews) || undefined;

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* user cancelled or unsupported */
    }
  };

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {/* Badges above the title on desktop; on mobile they move next to Save/Share */}
        <div className="hidden flex-wrap items-center gap-2 lg:flex">
          {badge && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-gold px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-forest-900 shadow-gold-glow">
              <Award className="h-3.5 w-3.5" /> {badge}
            </span>
          )}
          {verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-forest-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Verified
            </span>
          )}
        </div>

        <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-forest sm:text-4xl">
          {title}{" "}
          <VerifiedBadge className="mb-1 inline h-6 w-6 align-middle sm:h-7 sm:w-7" />
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {location && (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="h-4 w-4 text-forest-600" /> {location}
            </span>
          )}
          {/* Stars only once a real review exists — never "0.0 (0 reviews)". */}
          {typeof rating === "number" && rating > 0 && (reviews ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={
                      i < Math.round(rating)
                        ? "h-4 w-4 fill-gold text-gold"
                        : "h-4 w-4 text-border"
                    }
                  />
                ))}
              </span>
              <span className="font-semibold text-forest">{rating.toFixed(1)}</span>
              <span className="text-muted-foreground">
                ({reviews} {reviews === 1 ? "review" : "reviews"})
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="no-scrollbar flex w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto sm:w-auto sm:justify-end lg:gap-2">
        {/* Badges — mobile only, left of the buttons, equal spacing */}
        {badge && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-transparent bg-gradient-gold px-2.5 py-1.5 text-xs font-semibold uppercase text-forest-900 shadow-gold-glow lg:hidden">
            <Award className="h-3.5 w-3.5" /> {badge}
          </span>
        )}
        {verified && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-forest-100 bg-forest-50 px-2.5 py-1.5 text-xs font-semibold uppercase text-forest-700 lg:hidden">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified
          </span>
        )}

        {/* Save, then Share (Share last) */}
        {onToggleSave && (
          <button
            type="button"
            onClick={() => {
              if (!saved) setBurst((n) => n + 1);
              onToggleSave();
            }}
            aria-pressed={saved}
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold uppercase transition-[transform,background-color,border-color,color] duration-base ease-spring lg:gap-1.5 lg:rounded-xl lg:px-3.5 lg:py-2 lg:text-sm active:scale-[0.96] active:duration-press [@media(pointer:coarse)]:min-h-11 motion-reduce:active:scale-100",
              saved
                ? "border-red-200 bg-red-50 text-red-600"
                : "border-border bg-card text-forest hover:border-forest/40"
            )}
          >
            <Heart
              key={burst}
              className={cn(
                "h-3.5 w-3.5 lg:h-4 lg:w-4",
                saved && "fill-red-500 text-red-500",
                saved && burst > 0 && "heart-pop"
              )}
            />
            {saved ? "Saved" : "Save"}
          </button>
        )}
        <button
          type="button"
          onClick={share}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold uppercase text-forest transition-[transform,border-color] duration-base ease-spring hover:border-forest/40 lg:gap-1.5 lg:rounded-xl lg:px-3.5 lg:py-2 lg:text-sm active:scale-[0.96] active:duration-press [@media(pointer:coarse)]:min-h-11 motion-reduce:active:scale-100"
        >
          {copied ? <Check className="heart-pop h-3.5 w-3.5 text-forest-600 lg:h-4 lg:w-4" /> : <Share2 className="h-3.5 w-3.5 lg:h-4 lg:w-4" />}
          {copied ? "Copied" : "Share"}
        </button>
      </div>
    </div>
  );
}
