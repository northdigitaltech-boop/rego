"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * A sort or filter control on /rentals.
 *
 * A BUTTON, NOT A LINK — ON PURPOSE.
 *   These used to be links. Every one keeps the other choices in its
 *   address, so a crawler following them met type × sort × driver ×
 *   verified: 280 different addresses for one list (Dec 2026 audit), each
 *   noindex, each fetched and thrown away. A button has no address for a
 *   crawler to follow, so the combinations are never discovered; people
 *   tapping it get exactly the same page as before.
 *
 *   The category tiles above stay links: those are eight real views.
 */
export function FilterChip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => startTransition(() => router.push(href, { scroll: false }))}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all",
        active
          ? "bg-gradient-forest text-white shadow-soft"
          : "border border-border bg-card text-forest hover:bg-muted",
        pending && "opacity-60"
      )}
    >
      {children}
    </button>
  );
}
