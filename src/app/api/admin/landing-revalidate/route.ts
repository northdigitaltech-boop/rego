import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { isValidLandingSlug } from "@/lib/landing-pages";
import { LANDING_PAGES_TAG } from "@/lib/landing-pages-cached";

/* ============================================================
 * POST /api/admin/landing-revalidate
 *
 * Keyword pages are cached for ten minutes (ISR). Without this, an
 * admin who presses Save and then opens the page sees the old version
 * and reasonably concludes the save did not work.
 *
 * It changes no data. It only tells Next.js to rebuild a page on its
 * next visit, for a caller who is a signed-in admin. The service-role
 * key is not used: the caller's own token reads the caller's own
 * profile row, which row-level security already allows.
 * ============================================================ */

export const dynamic = "force-dynamic";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

function sameOrigin(req: Request): boolean {
  const host = req.headers.get("host");
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!host || !origin) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function callerIsAdmin(token: string): Promise<boolean> {
  if (!SUPABASE_URL || !ANON_KEY) return false;
  const sb: SupabaseClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData } = await sb.auth.getUser();
  const user = userData?.user;
  if (!user) return false;
  const { data, error } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (error || !data) return false;
  return (data as { role?: string }).role === "admin";
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad("Forbidden.", 403);

  const authz = req.headers.get("authorization") ?? "";
  const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";
  if (!token) return bad("Sign in required.", 401);
  if (!(await callerIsAdmin(token))) return bad("Admins only.", 403);

  let body: { slugs?: unknown; blogSlugs?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return bad("Malformed request.");
  }

  /* Paths are built here from validated slugs — never taken from the
     request as-is — so this cannot be used to revalidate arbitrary routes. */
  const clean = (v: unknown) =>
    (Array.isArray(v) ? v : [])
      .map((s) => String(s ?? "").trim())
      .filter(isValidLandingSlug)
      .slice(0, 20);

  const paths = new Set<string>(["/destinations", "/sitemap.xml"]);
  for (const slug of clean(body.slugs)) {
    paths.add(`/destinations/${slug}`);
    paths.add(`/${slug}`);
  }
  for (const slug of clean(body.blogSlugs)) paths.add(`/blog-news/${slug}`);

  /* The stored page rows as well as the rendered pages — otherwise an edit
     would wait out the five-minute data cache (lib/landing-pages-cached.ts). */
  revalidateTag(LANDING_PAGES_TAG);
  for (const p of paths) revalidatePath(p);
  return NextResponse.json({ ok: true, revalidated: paths.size });
}
