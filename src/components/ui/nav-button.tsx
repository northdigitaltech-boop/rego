"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * Goes to an address when pressed, without being a link.
 *
 * For filter and sort controls whose address is the same page with a
 * parameter added. As links, each one is a separate URL for a crawler to
 * fetch — noindex, canonical to the page it filters, and pure waste. As a
 * button there is nothing to crawl, and a person pressing it lands on
 * exactly the same view. Use a real <Link> for anything that is a page in
 * its own right.
 */
export function NavButton({
  href,
  active = false,
  className,
  children,
}: {
  href: string;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => startTransition(() => router.push(href, { scroll: false }))}
      className={cn(className, pending && "opacity-60")}
    >
      {children}
    </button>
  );
}
