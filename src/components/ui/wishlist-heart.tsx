"use client";

import * as React from "react";
import { Heart } from "lucide-react";

import { cn } from "@/lib/utils";

/* ============================================================
 * Save-to-wishlist heart.
 *
 *  Hit area 44×44 (Fitts's law) around a 32px visual disc — the old
 *    button was a 32px target sitting on a card that is itself a link,
 *    so a slightly-off tap opened the listing instead of saving it.
 *  Saving gets exaggerated feedback: the heart squashes, pops past full
 *    size and settles, while a ring expands behind it (heartPop /
 *    heartRing in globals.css). Un-saving is a quiet colour change — the
 *    celebration belongs to the positive action only.
 *  aria-pressed so screen readers hear "Save to wishlist, toggle button,
 *    pressed" instead of a label that silently flips.
 *  prefers-reduced-motion: the global rule removes the animation; the
 *    colour change still shows the new state.
 * ============================================================ */
export function WishlistHeart({
  saved,
  onToggle,
  className,
  size = "md",
}: {
  saved: boolean;
  onToggle: () => void;
  className?: string;
  size?: "sm" | "md";
}) {
  /* Bumped on every save so the animation restarts even on a second save. */
  const [burst, setBurst] = React.useState(0);

  return (
    <button
      type="button"
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      aria-pressed={saved}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!saved) setBurst((n) => n + 1);
        onToggle();
      }}
      className={cn(
        /* 44px invisible hit area; the visible disc is drawn by the span. */
        "group/heart relative grid h-11 w-11 place-items-center rounded-full",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2",
        className
      )}
    >
      <span
        className={cn(
          "relative grid place-items-center rounded-full bg-white/95 shadow-sm",
          "transition-[transform,background-color] duration-fast ease-spring",
          "group-active/heart:scale-90 group-active/heart:duration-press",
          size === "sm" ? "h-7 w-7" : "h-8 w-8"
        )}
      >
        {burst > 0 && saved && (
          <span
            key={`ring-${burst}`}
            aria-hidden
            className="heart-ring pointer-events-none absolute inset-0 rounded-full border-2 border-red-400"
          />
        )}
        <Heart
          key={`heart-${burst}`}
          aria-hidden
          className={cn(
            "transition-colors duration-fast",
            size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4",
            saved ? "fill-red-500 text-red-500" : "text-forest group-hover/heart:text-red-500",
            burst > 0 && saved && "heart-pop"
          )}
        />
      </span>
    </button>
  );
}
