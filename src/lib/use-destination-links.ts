"use client";

import * as React from "react";

import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/* ============================================================
 * Destination links for the navbar's "Destinations" menu.
 *
 * The menu is data, not a list typed into the navbar: a destination
 * added in the admin appears here by itself. Loaded once per browser
 * session (module-level promise), after the page has rendered, so the
 * navbar never waits on it — until it arrives the menu simply offers
 * "All Destinations".
 *
 * The crawlable links to every destination are on /destinations, which
 * is server-rendered. This menu is for people.
 * ============================================================ */

export interface DestinationLink {
  label: string;
  href: string;
}

/** Enough to be useful, short enough to scan; the rest are one click away. */
const MAX_LINKS = 14;

let pending: Promise<DestinationLink[]> | null = null;

async function load(): Promise<DestinationLink[]> {
  if (!isSupabaseConfigured) return [];
  const [legacy, landing] = await Promise.all([
    supabase.from("destinations").select("slug,name").order("created_at", { ascending: true }).limit(40),
    supabase
      .from("landing_pages")
      .select("slug,name")
      .eq("status", "published")
      .eq("kind", "destination")
      .order("sort_order", { ascending: true })
      .limit(40),
  ]);

  const seen = new Set<string>();
  const out: DestinationLink[] = [];
  /* Either query may fail (the keyword-pages table may not exist yet);
     whatever did load is still shown. */
  for (const row of [...(legacy.data ?? []), ...(landing.data ?? [])] as {
    slug?: string;
    name?: string;
  }[]) {
    const slug = row?.slug?.trim();
    const name = row?.name?.split(",")[0].trim();
    if (!slug || !name || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ label: titleCase(name), href: `/destinations/${slug}` });
  }
  return out.slice(0, MAX_LINKS);
}

/** "SKARDU" → "Skardu". Mixed-case names are left as typed. */
function titleCase(name: string): string {
  if (/[a-z]/.test(name)) return name;
  return name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
}

export function useDestinationLinks(): DestinationLink[] {
  const [links, setLinks] = React.useState<DestinationLink[]>([]);
  React.useEffect(() => {
    let alive = true;
    pending ??= load().catch(() => []);
    pending.then((l) => {
      if (alive) setLinks(l);
    });
    return () => {
      alive = false;
    };
  }, []);
  return links;
}
