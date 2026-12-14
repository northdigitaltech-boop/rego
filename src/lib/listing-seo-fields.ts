/* ============================================================
 * Which columns a listing's name, place and photo come from —
 * written once, used by BOTH the listing page and the sitemap.
 *
 * WHY THIS FILE EXISTS
 *   /listings/[id] decides index/noindex from name + location +
 *   photo (listingIndexability). The sitemap used a different,
 *   looser test ("any image-like column holds a photo") and its own
 *   idea of which tables have a public page. The two disagreed:
 *
 *     • transport PROVIDER ids were listed, but /listings/[id] has
 *       no page for a provider — five "Listing not found" URLs;
 *     • transport SERVICES and tour-company vehicles, which do have
 *       pages, were never listed;
 *     • two travel companies with a logo but no location were listed
 *       although their pages say noindex.
 *
 *   A rule implemented twice eventually disagrees with itself. So
 *   the field choice lives here, and listingIndexability() is the
 *   single judge in both places.
 *
 * Each fallback mirrors what the site shows for that type. The
 * "Gilgit Baltistan" display default the cards end with is NOT
 * used: it is a default, not something the provider told us.
 * ============================================================ */

export interface SeoFields {
  name: string | null | undefined;
  location: string | null | undefined;
  image: string | null | undefined;
}

type Maybe = string | null | undefined;
type Areas = string[] | null | undefined;

export const seoFields = {
  /** hotels, homestays, hostels (row or Listing — same three columns). */
  stay: (r: { title: Maybe; location: Maybe; image: Maybe }): SeoFields => ({
    name: r.title,
    location: r.location,
    image: r.image,
  }),
  company: (c: { name: Maybe; location: Maybe; cover_image?: Maybe; logo?: Maybe }): SeoFields => ({
    name: c.name,
    location: c.location,
    image: c.cover_image || c.logo,
  }),
  tourPackage: (p: { title: Maybe; destination?: Maybe; location?: Maybe; image?: Maybe }): SeoFields => ({
    name: p.title,
    location: p.destination || p.location,
    image: p.image,
  }),
  /** A tour company's vehicle (table: transports). */
  tourTransport: (t: { name: Maybe; location?: Maybe; areas?: Areas; image?: Maybe }): SeoFields => ({
    name: t.name,
    location: t.location || t.areas?.[0],
    image: t.image,
  }),
  guide: (g: { name: Maybe; city?: Maybe; location?: Maybe; areas?: Areas; image?: Maybe }): SeoFields => ({
    name: g.name,
    location: g.city || g.location || g.areas?.[0],
    image: g.image,
  }),
  /** A transport provider's service (table: transport_services). */
  transportService: (s: { title: Maybe; location?: Maybe; route?: Maybe; pickup_location?: Maybe; image?: Maybe }): SeoFields => ({
    name: s.title,
    location: s.location || s.route || s.pickup_location,
    image: s.image,
  }),
  rental: (r: { title: Maybe; location?: Maybe; pickup_location?: Maybe; image?: Maybe }): SeoFields => ({
    name: r.title,
    location: r.location || r.pickup_location,
    image: r.image,
  }),
  media: (m: { name: Maybe; city?: Maybe; location?: Maybe; areas?: Areas; cover_image?: Maybe; logo?: Maybe }): SeoFields => ({
    name: m.name,
    location: m.city || m.location || m.areas?.[0],
    image: m.cover_image || m.logo,
  }),
  restaurant: (r: { name: Maybe; city?: Maybe; location?: Maybe; cover_image?: Maybe; logo?: Maybe }): SeoFields => ({
    name: r.name,
    location: r.city || r.location,
    image: r.cover_image || r.logo,
  }),
};
