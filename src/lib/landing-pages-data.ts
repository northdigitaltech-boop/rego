import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  isValidLandingSlug,
  rowToLandingPage,
  type LandingKind,
  type LandingPage,
} from "@/lib/landing-pages";

/* ============================================================
 * Keyword landing pages — reads.
 *
 * Every function returns "nothing" rather than throwing. The table
 * arrives with supabase/phase143; until that file has been run, and
 * whenever the database is unreachable, the site must behave exactly
 * as it did before this feature existed.
 *
 * Row-level security already limits anonymous readers to published
 * rows. The `status` filter is repeated here anyway, so that an admin
 * who happens to be signed in sees the same public page as everyone
 * else rather than their own drafts.
 * ============================================================ */

/** Columns the cards and menus need — not the article. */
const CARD_COLUMNS =
  "id,slug,kind,name,short_line,hero_image,hero_alt,keyword,filter_places,fallback_places,sections,status,robots_index,sort_order,intro,faq,monthly_searches,updated_at,related_slugs,blog_slugs";

/** One published page, or null. */
export async function getLandingPage(
  kind: LandingKind,
  slug: string
): Promise<LandingPage | null> {
  if (!isSupabaseConfigured || !isValidLandingSlug(slug)) return null;
  try {
    const { data, error } = await supabase
      .from("landing_pages")
      .select("*")
      .eq("slug", slug)
      .eq("kind", kind)
      .eq("status", "published")
      .maybeSingle();
    if (error || !data) return null;
    return rowToLandingPage(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Every published page, in display order. Article text is included. */
export async function getPublishedLandingPages(): Promise<LandingPage[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from("landing_pages")
      .select("*")
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .limit(2000);
    if (error || !data) return [];
    return (data as Record<string, unknown>[]).map(rowToLandingPage);
  } catch {
    return [];
  }
}

/* hero_credit / hero_credit_url arrive with supabase/phase146. Asking for a
   column that does not exist fails the whole query, which would empty the
   /destinations index on any deployment made before that file was run. So
   the cards are asked for with the new columns first and, if that fails,
   again without them. */
const CARD_COLUMNS_WITH_CREDIT = `${CARD_COLUMNS},hero_credit,hero_credit_url`;

/** Published pages without the article — for cards, menus and related links. */
export async function getLandingPageCards(kind?: LandingKind): Promise<LandingPage[]> {
  if (!isSupabaseConfigured) return [];
  const run = async (columns: string) => {
    let q = supabase
      .from("landing_pages")
      .select(columns)
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .limit(2000);
    if (kind) q = q.eq("kind", kind);
    return q;
  };
  try {
    let { data, error } = await run(CARD_COLUMNS_WITH_CREDIT);
    if (error) ({ data, error } = await run(CARD_COLUMNS));
    if (error || !data) return [];
    return (data as unknown as Record<string, unknown>[]).map(rowToLandingPage);
  } catch {
    return [];
  }
}

/**
 * Pages that are the main page for the keyword a blog article also targets.
 * The article links to them, so a search engine is told which of the two is
 * the page for that search.
 */
export async function getLandingPagesForBlog(blogSlug: string): Promise<LandingPage[]> {
  if (!isSupabaseConfigured || !blogSlug) return [];
  try {
    const { data, error } = await supabase
      .from("landing_pages")
      .select(CARD_COLUMNS)
      .eq("status", "published")
      .contains("blog_slugs", [blogSlug])
      .limit(5);
    if (error || !data) return [];
    return (data as unknown as Record<string, unknown>[]).map(rowToLandingPage);
  } catch {
    return [];
  }
}
