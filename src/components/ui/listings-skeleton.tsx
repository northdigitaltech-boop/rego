/* ============================================================
 * Listings loading state.
 *
 * The listings browser waits on the URL's filters, so its first paint
 * was a bare "Loading…" line where a grid was about to appear — the page
 * then jumped as the grid replaced it. This draws the grid's real shape
 * (sidebar + cards at the same sizes) so the content lands where the
 * eye already is, and the shimmer says "coming" without flashing.
 * Server-rendered, no JavaScript.
 * ============================================================ */
export function ListingsSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div className="container-px py-8" role="status" aria-label="Loading listings">
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <div className="hidden space-y-4 rounded-3xl border border-border/70 bg-card p-5 lg:block">
          <div className="skeleton h-4 w-24 rounded" />
          <div className="skeleton h-2 w-full rounded-full" />
          <div className="skeleton h-4 w-32 rounded" />
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-3.5 rounded" style={{ width: `${60 + ((i * 17) % 35)}%` }} />
            ))}
          </div>
        </div>
        <div>
          <div className="skeleton mb-5 h-4 w-24 rounded" />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: cards }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-3xl border border-border/70 bg-card">
                <div className="skeleton h-44" />
                <div className="space-y-2.5 p-4">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                  <div className="skeleton mt-4 h-5 w-1/3 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">Loading listings…</span>
    </div>
  );
}
