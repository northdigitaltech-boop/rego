/* Fills the empty end of a card row.

   A section with one story or two expedition companies used to be a card at
   the left and blank page beside it. This panel takes the columns that are
   left over and asks for what the row is short of. It disappears by itself
   once there are enough cards to fill the row. */

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";

export function RowCta({
  title,
  text,
  action,
  href,
  className,
}: {
  title: string;
  text: string;
  action: string;
  href: string;
  /** Column span for the space left in the row. */
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start justify-between gap-8 rounded-2xl bg-forest-50 p-6 sm:p-8",
        className
      )}
    >
      <div>
        <h3 className="max-w-md text-balance font-display text-xl font-semibold leading-snug text-forest-800 sm:text-2xl">
          {title.split(/(Gilgit-Baltistan)/).map((part, i) =>
            /* Never broken at its hyphen. */
            part === "Gilgit-Baltistan" ? (
              <span key={i} className="whitespace-nowrap">
                {part}
              </span>
            ) : (
              part
            )
          )}
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-forest-800/75">{text}</p>
      </div>
      <Link
        prefetch={false}
        href={href}
        className="group inline-flex h-11 items-center gap-2 rounded-xl bg-forest-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
      >
        {action}
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}
