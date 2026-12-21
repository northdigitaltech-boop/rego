import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { RegoMapDashboard } from "@/components/map/rego-map-dashboard";
import { getPlaces, getRoutes, getAlerts } from "@/lib/rego-map";

export const revalidate = 60;

/* buildMetadata, not a bare object: a page that sets only a canonical
   inherits the root layout"s Open Graph block, whose og:url is the homepage
   — so sharing this page showed the homepage"s address (site audit, Dec 2026). */
export const metadata: Metadata = buildMetadata({
  title: "Rego Map — Gilgit-Baltistan",
  description:
    "Interactive map of Gilgit-Baltistan: roads, tourist spots, hotels, hospitals, rescue points, police stations and fuel. Check distances and road status.",
  path: "/map",
});

export default async function RegoMapPage() {
  const [places, routes, alerts] = await Promise.all([getPlaces(), getRoutes(), getAlerts()]);
  return (
    <>
      <Navbar fluid />
      {/* The map fills the screen and has no room for a visible heading, but
          a page still needs one for screen readers and search engines. */}
      <h1 className="sr-only">Rego Map — interactive map of Gilgit-Baltistan</h1>
      <RegoMapDashboard places={places} routes={routes} alerts={alerts} />
      <Footer />
    </>
  );
}
