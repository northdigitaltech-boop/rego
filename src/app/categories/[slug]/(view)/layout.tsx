import { notFound, permanentRedirect } from "next/navigation";

import { getCategory } from "@/lib/data";
import { categoryRedirect } from "@/lib/category-routing";

/* ============================================================
 * Redirect / existence check for /categories/[slug], ABOVE the
 * skeleton (loading.tsx is a Suspense boundary; once it streams,
 * the status is already 200).
 *
 * Before this, an unknown category answered 200 with a not-found
 * page, and the twenty category slugs that belong to /roadside,
 * /events, /activities, /expeditions and /rentals "redirected" with
 * a 200 and a client-side hop instead of an HTTP redirect — which
 * search engines read as a page, not a redirect.
 *
 * Here both happen before any byte is sent: a real 308 to the
 * module that owns the category, or a real 404.
 * ============================================================ */
export default async function CategoryLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const to = categoryRedirect(slug);
  if (to) permanentRedirect(to);
  if (!getCategory(slug)) notFound();
  return children;
}
