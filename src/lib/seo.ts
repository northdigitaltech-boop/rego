import type { Metadata } from "next";

import { siteConfig, absoluteUrl, IS_INDEXABLE } from "@/lib/site";

export interface BuildMetadataInput {
  /** Page title WITHOUT the "— Rego" suffix (the template adds it). */
  title?: string;
  /** Full title that bypasses the template (use for the homepage). */
  absoluteTitle?: string;
  description?: string;
  /** Path or absolute URL for the canonical tag, e.g. "/hotels/skardu". */
  path?: string;
  /** Absolute or relative image URL for OG/Twitter. Defaults to the brand image. */
  image?: string | null;
  imageAlt?: string;
  /** og:type — "website", "article", "profile", etc. */
  type?: "website" | "article" | "profile";
  /** Force noindex for utility/private public pages (login, search, previews). */
  noindex?: boolean;
  nofollow?: boolean;
  keywords?: string[];
  publishedTime?: string;
  modifiedTime?: string;
}

/* ============================================================
 * ONE BRAND MENTION PER TITLE
 *
 * The root layout's template is "%s — Rego", so every plain
 * string title gets the brand appended. That is right for a title
 * like "Hotels in Skardu" and wrong for one that already names it.
 *
 * The live result of getting it wrong, from the Skardu hotels page:
 *
 *   Hotels in Skardu | Compare & Book Stays with REGO — Rego
 *
 * Search results truncate around 60 characters, so the second
 * brand mention is not just ugly — it is the part of the title a
 * searcher is most likely to see cut off, spent on a word they
 * already read.
 *
 * Titles reach here from two places that cannot be audited by
 * grepping the code: hardcoded strings, and seo_title values an
 * admin types into the location SEO panel. So the rule is applied
 * to the title itself, wherever it came from.
 * ============================================================ */
const BRAND_RE = /\brego\b/i;

/**
 * A title in the shape Next.js metadata expects. One that already names the
 * brand is passed as `absolute` so the layout template does not add it again;
 * any other is returned plain and gets " — Rego" from the template.
 */
export function brandedTitle(title: string): string | { absolute: string } {
  const t = title.trim();
  return BRAND_RE.test(t) ? { absolute: t } : t;
}

/** Search results show roughly this many characters of a description. */
export const DESCRIPTION_MAX = 160;
/** Below this a description reads as a stub and is often replaced by Google. */
export const DESCRIPTION_MIN = 110;

/**
 * A meta description of a sensible length.
 *
 * Too long → cut at the last whole word that fits, with an ellipsis. Cutting
 * mid-word is what a search engine does anyway; doing it here keeps the
 * sentence readable and stops an audit flagging every long one.
 *
 * Too short and a `tail` was given → the tail is added. The tail is context
 * the page really has ("See details and book on Rego."), never filler; with
 * no tail a short description is left exactly as written.
 */
export function fitDescription(text: string | null | undefined, tail?: string): string {
  let d = (text ?? "").replace(/\s+/g, " ").trim();
  if (tail && d.length < DESCRIPTION_MIN) {
    const t = tail.trim();
    if (t && !d.toLowerCase().includes(t.toLowerCase())) {
      d = d ? `${d.replace(/[.!?…\s]+$/, "")}. ${t}` : t;
    }
  }
  if (d.length <= DESCRIPTION_MAX) return d;
  const cut = d.slice(0, DESCRIPTION_MAX - 1);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > 80 ? at : cut.length).replace(/[,;:—–\-\s]+$/, "")}…`;
}

/** Titles longer than this are cut off in search results. */
export const TITLE_MAX = 60;

/**
 * A page title that fits, given the suffix that will be added to it.
 * Cut at a word boundary with an ellipsis; a title that fits is untouched.
 */
export function fitTitle(title: string, suffixLength = 0): string {
  const t = title.replace(/\s+/g, " ").trim();
  const room = TITLE_MAX - suffixLength;
  if (t.length <= room) return t;
  const cut = t.slice(0, room - 1);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > 20 ? at : cut.length).replace(/[,;:|—–\-\s]+$/, "")}…`;
}

/**
 * One place that assembles a complete, consistent Metadata object: canonical,
 * Open Graph, Twitter card and robots — with environment-aware indexing so
 * previews/staging are never indexed. Use in every `generateMetadata()`.
 */
export function buildMetadata(input: BuildMetadataInput = {}): Metadata {
  const {
    title,
    absoluteTitle,
    description: rawDescription = siteConfig.description,
    path = "/",
    image,
    imageAlt,
    type = "website",
    noindex = false,
    nofollow = false,
    keywords,
    publishedTime,
    modifiedTime,
  } = input;

  /* Whatever a page or an admin wrote, the tag that goes out is at most 160
     characters, cut at a word. */
  const description = fitDescription(rawDescription);

  const canonical = absoluteUrl(path);
  const ogImage = absoluteUrl(image || siteConfig.ogImage);
  const index = IS_INDEXABLE && !noindex;
  const follow = !nofollow;

  /* absolute in both branches: buildMetadata adds the suffix itself rather
     than relying on the layout template, so it must also be the thing that
     declines to add it when the title already carries the brand. */
  const resolvedTitle = absoluteTitle
    ? absoluteTitle
    : title
      ? {
          absolute: BRAND_RE.test(title)
            ? title.trim()
            : `${title.trim()} — ${siteConfig.name}`,
        }
      : undefined;

  return {
    title: resolvedTitle,
    description,
    keywords,
    alternates: { canonical },
    robots: {
      index,
      follow,
      googleBot: {
        index,
        follow,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      type,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      url: canonical,
      title: absoluteTitle || title || siteConfig.name,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: imageAlt || siteConfig.name }],
      ...(type === "article" ? { publishedTime, modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: absoluteTitle || title || siteConfig.name,
      description,
      images: [ogImage],
    },
  };
}

/** Convenience: a full "noindex, nofollow" metadata block for private pages. */
export function noindexMetadata(title?: string): Metadata {
  return buildMetadata({ title, noindex: true, nofollow: true });
}
