/* ============================================================
 * Google Analytics events — one small, privacy-safe helper.
 *
 * WHAT IS SENT
 *   An event name and a few non-personal labels: the kind of
 *   service, a listing id (a public uuid already in the URL), a
 *   destination slug. Nothing a visitor typed, no names, emails,
 *   phone numbers or prices of their booking.
 *
 * CONSENT
 *   This only queues a gtag() command. Whether anything leaves the
 *   browser, and with or without cookies, is decided by Google
 *   Consent Mode, which the cookie banner controls (layout.tsx).
 *   On preview/local builds gtag is not loaded and this is a no-op.
 *
 * EVENTS (GA4 names where one exists)
 *   search              hero search submitted        { search_category, destination }
 *   view_item           a listing page opened        { item_id }
 *   destination_view    a destination page opened    { destination }
 *   begin_checkout      a hotel booking was started  { service }
 *   booking_completed   a booking was created        { service }
 *   phone_click         a tel: link was tapped       { page_path }
 *   whatsapp_click      a WhatsApp link was tapped   { page_path }
 *   contact_provider    an element marked data-ga="contact_provider"
 * ============================================================ */

type Param = string | number | boolean | undefined;

const SAFE_KEY = /^[a-z_]{1,40}$/;

/** Queue a GA event. Never throws; does nothing on the server. */
export function gaEvent(name: string, params: Record<string, Param> = {}): void {
  if (typeof window === "undefined" || !SAFE_KEY.test(name)) return;
  try {
    const clean: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || !SAFE_KEY.test(k)) continue;
      /* Labels only — cap the length so free text can never ride along. */
      clean[k] = typeof v === "string" ? v.slice(0, 100) : v;
    }
    const w = window as unknown as { gtag?: (...a: unknown[]) => void };
    if (typeof w.gtag === "function") w.gtag("event", name, clean);
  } catch {
    /* Analytics must never break the page. */
  }
}

/** The event (if any) a page view of this path also counts as. Pure — tested. */
export function pathEvent(pathname: string): { name: string; params: Record<string, string> } | null {
  const listing = pathname.match(/^\/listings\/([^/]+)$/);
  if (listing) {
    /* Pretty URLs end in the uuid; send only that. */
    const id = listing[1].match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)?.[0];
    return id ? { name: "view_item", params: { item_id: id } } : null;
  }
  const dest = pathname.match(/^\/destinations\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/);
  if (dest) {
    return {
      name: "destination_view",
      params: dest[2] ? { destination: dest[1], service: dest[2] } : { destination: dest[1] },
    };
  }
  return null;
}

/** The event a clicked link counts as, from its href / data-ga. Pure — tested. */
export function clickEvent(el: { href?: string | null; dataGa?: string | null }): string | null {
  if (el.dataGa && SAFE_KEY.test(el.dataGa)) return el.dataGa;
  const href = (el.href ?? "").trim().toLowerCase();
  if (href.startsWith("tel:")) return "phone_click";
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//.test(href) || href.startsWith("whatsapp:")) {
    return "whatsapp_click";
  }
  return null;
}
