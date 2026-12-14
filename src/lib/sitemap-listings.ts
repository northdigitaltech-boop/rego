import { listingIndexability } from "@/lib/listing-seo";
import { seoFields, type SeoFields } from "@/lib/listing-seo-fields";

/* ============================================================
 * Which listings may appear in the sitemap. Pure — no database —
 * so it can be tested with plain objects (tests/sitemap-listings).
 *
 * A URL is offered only when the page behind it exists AND says
 * "index": the same listingIndexability() the page calls, on the
 * same fields (listing-seo-fields.ts).
 *
 * There is deliberately no entry for transport PROVIDERS here.
 * /listings/[id] has no provider page; a provider is shown on its
 * services' and rentals' pages. Listing provider ids is what put
 * five "Listing not found" URLs in the sitemap.
 * ============================================================ */

type Row = { id?: string | null; status?: string | null; updated_at?: string | null; created_at?: string | null };

export interface SitemapListingGroups {
  stays?: (Row & Parameters<typeof seoFields.stay>[0])[];
  companies?: (Row & Parameters<typeof seoFields.company>[0])[];
  packages?: (Row & Parameters<typeof seoFields.tourPackage>[0])[];
  tourTransports?: (Row & Parameters<typeof seoFields.tourTransport>[0])[];
  guides?: (Row & Parameters<typeof seoFields.guide>[0])[];
  transportServices?: (Row & Parameters<typeof seoFields.transportService>[0])[];
  rentals?: (Row & Parameters<typeof seoFields.rental>[0])[];
  media?: (Row & Parameters<typeof seoFields.media>[0])[];
  restaurants?: (Row & Parameters<typeof seoFields.restaurant>[0])[];
}

export interface SitemapListing {
  id: string;
  /** The photo the page itself uses (already known to be real). */
  image: string;
  /** The untouched row, for lastmod and extra gallery photos. */
  row: Row;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function collect<T extends Row>(
  rows: T[] | undefined,
  fields: (r: T) => SeoFields,
  out: Map<string, SitemapListing>
) {
  for (const r of rows ?? []) {
    const id = typeof r?.id === "string" ? r.id.trim() : "";
    /* Listing ids are uuids. Anything else is not a row this site made. */
    if (!UUID_RE.test(id) || out.has(id)) continue;
    const f = fields(r);
    const decision = listingIndexability({
      id,
      name: f.name ?? "",
      kind: "",
      location: f.location,
      image: f.image,
      /* The public getters already filter to approved; passing the status
         through means a getter that one day stops filtering cannot leak a
         pending listing into the sitemap. */
      status: r.status ?? "approved",
    });
    if (!decision.index) continue;
    out.set(id, { id, image: String(f.image).trim(), row: r });
  }
}

/** Indexable listings, de-duplicated by id, in a stable order. */
export function sitemapListings(g: SitemapListingGroups): SitemapListing[] {
  const out = new Map<string, SitemapListing>();
  collect(g.stays, seoFields.stay, out);
  collect(g.companies, seoFields.company, out);
  collect(g.packages, seoFields.tourPackage, out);
  collect(g.tourTransports, seoFields.tourTransport, out);
  collect(g.guides, seoFields.guide, out);
  collect(g.transportServices, seoFields.transportService, out);
  collect(g.rentals, seoFields.rental, out);
  collect(g.media, seoFields.media, out);
  collect(g.restaurants, seoFields.restaurant, out);
  return [...out.values()];
}
