/* ============================================================
 * Heading ids for rendered markdown, and the outline built from them.
 *
 * Kept apart from the renderer (story-markdown.tsx) so that a page can
 * build an "On this page" list, and a test can check it, without
 * importing a component. The renderer and the outline both call
 * makeAnchorer() over the headings in the same order, which is what
 * guarantees that every link in the list has a heading to land on.
 * ============================================================ */

/** Plain words of a heading: markdown marks and link targets removed. */
export function headingText(raw: string): string {
  return raw
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Gives each heading an id; a repeated heading gets "-2", "-3"… so two
 *  sections with the same title are still separate link targets. */
export function makeAnchorer() {
  const seen = new Map<string, number>();
  return (raw: string): string => {
    const base =
      headingText(raw)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || "section";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

/** The tag level (2–6) a markdown heading is rendered at. */
export function headingTagLevel(mdLevel: number, headingOffset: number): number {
  return Math.min(Math.max(mdLevel + headingOffset, 2), 6);
}

/**
 * The h2 headings of a text, with the ids StoryMarkdown gives them when
 * `anchorHeadings` is on. A page builds its "On this page" list from this,
 * and because both use the same function the links cannot miss.
 */
export function outlineOf(text: string, headingOffset = 1): { id: string; text: string }[] {
  const anchor = makeAnchorer();
  const out: { id: string; text: string }[] = [];
  let fenced = false;
  for (const line of (text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const t = line.trim();
    if (/^```/.test(t)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const h = /^(#{1,6})\s+(.*)$/.exec(t);
    if (!h || headingTagLevel(h[1].length, headingOffset) !== 2) continue;
    out.push({ id: anchor(h[2]), text: headingText(h[2]) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Links written into article text                                     */
/* ------------------------------------------------------------------ */

/** REGO's own addresses, with or without www, on either domain. */
const OWN_ORIGIN = /^https?:\/\/(?:www\.)?rego\.(?:services|pk)(?=[/?#]|$)/i;

/**
 * Pages that have moved. A link typed into an article months ago still
 * says the old address; the visitor is redirected, but every such link is
 * reported as "links to a redirect" and passes less weight than a direct
 * one. Keep in step with `redirects()` in next.config.mjs.
 */
const MOVED: Record<string, string> = {
  "/destinations/hunza": "/destinations/hunza-valley",
};

/**
 * A link as it should be written into the page.
 *
 * A full address on our own domain becomes a path ("/destinations/skardu"),
 * so article links keep working when the domain changes and do not open in
 * a new tab like a link to another website. A moved page gets its current
 * address. Anything else comes back unchanged.
 */
export function internalPath(url: string): string {
  let out = url;
  const own = OWN_ORIGIN.exec(out);
  if (own) out = out.slice(own[0].length) || "/";
  if (out.startsWith("/")) {
    const m = /^([^?#]*)(.*)$/.exec(out);
    const path = (m?.[1] ?? out).replace(/\/+$/, "") || "/";
    const moved = MOVED[path];
    if (moved) out = moved + (m?.[2] ?? "");
  }
  return out;
}
