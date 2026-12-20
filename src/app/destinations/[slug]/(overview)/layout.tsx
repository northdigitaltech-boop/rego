import { notFound } from "next/navigation";

import { cachedDestinationBySlug } from "@/lib/destinations-cached";
import { cachedLandingPage } from "@/lib/landing-pages-cached";

/* ============================================================
 * Existence check for /destinations/[slug], ABOVE the skeleton.
 *
 * loading.tsx in this folder is a Suspense boundary. Anything the
 * page does after the boundary starts streaming is too late to
 * change the HTTP status — which is why /destinations/<anything>
 * used to answer 200 with a "not found" page (a soft 404).
 *
 * A layout renders outside that boundary. Checking here means an
 * unknown destination gets a real 404, and a real one still shows
 * the skeleton while its listings load.
 *
 * The (overview) group keeps this — and the skeleton — away from
 * /destinations/[slug]/[service], which has its own rules for when
 * a page exists (a public location with that service open).
 * ============================================================ */
export default async function DestinationOverviewLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  /* Two things can live at this address: a published keyword page
     (Admin → Keyword Pages) or a destination. Either one exists → the page
     renders; neither → a real 404. Both lookups are request-cached, so the
     page below reuses these results rather than asking again. */
  const [landing, destination] = await Promise.all([
    cachedLandingPage("destination", slug),
    cachedDestinationBySlug(slug),
  ]);
  if (!landing && !destination) notFound();
  return children;
}
