/* ============================================================
 * How provider-typed names and places are SHOWN on cards.
 *
 * Providers type into free-text fields, so the same row of cards
 * can hold "SKARDU", "skardu", "Skardu" and a location field made
 * of emoji. The stored value is never changed — these functions
 * only tidy what the card prints, so a provider still sees exactly
 * what they wrote in their own dashboard.
 *
 * The rule is conservative on purpose: text that already mixes
 * upper and lower case is somebody's deliberate spelling
 * ("ByalaSkardu") and is left alone.
 *
 * Pure functions, no imports — usable from server and client.
 * ============================================================ */

/** Kept in capitals even inside a tidied name. */
const ACRONYMS = new Set(["GB", "KKH", "AJK", "KPK", "UK", "USA", "UAE", "AC", "VIP", "SUV", "TV", "BBQ"]);

/** Joining words that stay small inside a name, never at the start. */
const SMALL = new Set(["a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "via", "with"]);

function caseWord(word: string, first: boolean): string {
  const letters = word.replace(/[^\p{L}]/gu, "");
  if (!letters) return word;
  const upper = letters.toUpperCase();
  if (ACRONYMS.has(upper)) return word.toUpperCase();
  // K2, 4X4, 3D: a letter fused to a digit is a name, not a word.
  if (/\d/.test(word) && letters.length <= 2) return word.toUpperCase();
  // KRL, PTDC, NLC: nothing pronounceable, so it is an abbreviation.
  if (letters.length <= 4 && !/[AEIOUY]/.test(upper) && word === word.toUpperCase()) return word;
  const lower = word.toLowerCase();
  if (!first && SMALL.has(lower)) return lower;
  // First letter of the word and of each hyphenated or slashed part.
  return lower.replace(/(^|[-/(&.])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** "SOHAIL AHMED" → "Sohail Ahmed". Mixed-case names are returned as typed. */
export function tidyName(input: string | null | undefined): string {
  const text = (input ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const letters = text.replace(/[^\p{L}]/gu, "");
  const allUpper = letters === letters.toUpperCase();
  const allLower = letters === letters.toLowerCase();
  if (!letters || letters.length < 3 || (!allUpper && !allLower)) return text;
  return text
    .split(" ")
    .map((w, i) => caseWord(w, i === 0))
    .join(" ");
}

/**
 * A place, as one readable line. Emoji used as separators become a middle
 * dot ("🏔️ Naran Valley 🏞️ Lulusar lake" → "Naran Valley · Lulusar lake"),
 * because on many phones and laptops they print as empty boxes. So do bullets
 * pasted from Word, which arrive as private-use characters (\p{Co}).
 */
export function tidyPlace(input: string | null | undefined): string {
  return (input ?? "")
    .split(/[\p{Extended_Pictographic}\p{Co}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]+/u)
    .map((part) => tidyName(part.replace(/^[\s,·|•-]+|[\s,·|•-]+$/g, "")))
    .filter(Boolean)
    .join(" · ");
}

/** Labels that only repeat the heading above the card, or the page itself. */
const GENERIC_LABELS = new Set(["tour package", "tour packages", "transport", "transport service", "travel company", "travel companies"]);

/** The card's category label, or null when it says nothing the page has not. */
export function cardLabel(label: string | null | undefined): string | null {
  const text = (label ?? "").trim();
  return !text || GENERIC_LABELS.has(text.toLowerCase()) ? null : text;
}
