/* ============================================================
 * Where somebody goes once Google (or another provider) sends them back.
 *
 * Email sign-in has always moved people on by itself. A provider takes the
 * page away, so that code never ran for them: they came back signed in and
 * stayed wherever the browser happened to land — the sign-in form, or the home
 * page when Supabase falls back to the site address. A new provider had to go
 * looking for the registration form they had just signed up for.
 *
 * A note is left before leaving and read on return, in RoleSetupGate, which is
 * on every page. So it works wherever they land.
 * ============================================================ */

const KEY = "rego_after_oauth";
/** Longer than anyone spends on Google's page; short enough not to surprise. */
const MAX_AGE_MS = 20 * 60_000;

/** An address on this site, or "". Never another site's. */
export function safePath(to: string | null | undefined): string {
  const p = (to ?? "").trim();
  if (!p.startsWith("/") || /^\/[/\\]/.test(p) || /[\u0000-\u001f\\]/.test(p)) return "";
  // Back to a sign-in page is a circle.
  return /^\/(signin|signup)(?=$|[/?#])/.test(p) ? "" : p;
}

export function rememberDestination(to: string): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ to, at: Date.now() }));
  } catch {
    /* Storage blocked: they still land on the site, signed in. */
  }
}

/** The note, if it is there and recent. Reading does not remove it. */
export function readDestination(): { to: string } | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { to?: unknown; at?: unknown };
    if (typeof v.at !== "number" || Date.now() - v.at > MAX_AGE_MS) return null;
    return { to: safePath(typeof v.to === "string" ? v.to : "") };
  } catch {
    return null;
  }
}

export function forgetDestination(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
}

/**
 * The same answer email sign-in gives (goAfterAuth in auth-form.tsx), with one
 * addition: somebody who has just become a provider always goes to their
 * dashboard, because that is where the registration form is.
 */
export function destinationFor(a: {
  role: "traveler" | "partner" | "admin";
  isStaff: boolean;
  /** Chose "partner" a moment ago. */
  newPartner: boolean;
  asked: string;
}): string {
  if (a.newPartner) return "/dashboard";
  const asked = safePath(a.asked);
  // /portal is checked, not obeyed: only the team belongs there.
  if (asked && !asked.startsWith("/portal")) return asked;
  if (a.role === "admin") return "/admin";
  return a.isStaff ? "/portal" : "/dashboard";
}
