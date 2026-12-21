import { cache } from "react";
import { unstable_cache } from "next/cache";

/* ============================================================
 * A read that is shared between requests for a few minutes.
 *
 * Server pages only (the -cached files). Measured on the live site on
 * 21 Dec 2026: the destination pages took 1.0–1.9 s because each request
 * made eight or more database round trips, one after another, for data
 * that changes a few times a day. Pages that can be fully static are (ISR);
 * these cannot — they read the address's query string — so the reads
 * themselves are kept.
 *
 * WHAT IS NEVER KEPT
 *   `keep` decides whether a result may be stored. A lookup that answers
 *   "nothing there" is usually indistinguishable from one that failed (the
 *   readers return null or [] on a database error), and storing that would
 *   turn a one-second blip into five minutes of a missing page. So by
 *   default only a real result is stored; "nothing" is asked again next
 *   time, exactly as before this file existed.
 *
 * IF THE CACHE ITSELF IS UNAVAILABLE
 *   The read is made directly. This wrapper can make a page faster; it
 *   cannot make one fail.
 * ============================================================ */

/** Carries a result out of the cached function without it being stored. */
class NotStored<R> extends Error {
  constructor(readonly value: R) {
    super("not stored");
  }
}

export function sharedCache<A extends unknown[], R>(
  read: (...args: A) => Promise<R>,
  key: string,
  opts: {
    /** Seconds a stored result is served for. */
    revalidate?: number;
    tags?: string[];
    /** May this result be stored? Default: anything but null, undefined or []. */
    keep?: (result: R) => boolean;
  } = {}
): (...args: A) => Promise<R> {
  const keep =
    opts.keep ??
    ((r: R) => r !== null && r !== undefined && !(Array.isArray(r) && r.length === 0));

  const stored = unstable_cache(
    async (...args: A): Promise<R> => {
      const result = await read(...args);
      if (!keep(result)) throw new NotStored(result);
      return result;
    },
    [key],
    { revalidate: opts.revalidate ?? 300, tags: opts.tags }
  );

  /* cache(): one read per request even when metadata, layout and page all
     ask for the same thing. */
  return cache(async (...args: A): Promise<R> => {
    try {
      return await stored(...args);
    } catch (e) {
      if (e instanceof NotStored) return e.value as R;
      return read(...args);
    }
  });
}
