/* The heading row every homepage section shares: title, one plain line, and
   the way to see the rest. It was copied into twelve files, each with its own
   small differences; one component keeps the rhythm of the page the same from
   top to bottom. Server component — Reveal brings its own "use client". */

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";

export function SectionHead({
  title,
  sub,
  href,
  action = "View all",
  noun,
}: {
  title: string;
  sub?: string;
  href?: string;
  /** Link text. */
  action?: string;
  /** What the link shows ("hotels"). Read out by screen readers and search
      engines at every size; hidden on phones, where the row is short. */
  noun?: string;
}) {
  return (
    <Reveal className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
      <div className="min-w-0">
        <h2 className="text-balance font-display text-xl font-semibold leading-tight text-forest-800 sm:text-2xl lg:text-[1.75rem] lg:tracking-[-0.01em]">
          {title}
        </h2>
        {sub && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{sub}</p>}
      </div>
      {href && (
        <Link
          prefetch={false}
          href={href}
          className="group inline-flex shrink-0 items-center gap-1 rounded-lg py-1 text-sm font-semibold text-forest-600 transition-colors hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <span>
            {action}
            {noun && <span className="sr-only sm:not-sr-only"> {noun}</span>}
          </span>
          <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      )}
    </Reveal>
  );
}
