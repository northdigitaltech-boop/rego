import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/* ============================================================
 * Trusted-email policy — the app's side of phase141.
 *
 * The DATABASE is the authority (auth_email_decision + the hook and
 * triggers on auth.users): nothing here can be bypassed into an account.
 * This file exists so a person is told why BEFORE they submit, in the
 * same words the server uses.
 *
 * The built-in list is used only when the server cannot be asked (the
 * migration has not run yet, or the request failed), so the form still
 * applies the default policy rather than none.
 * ============================================================ */

export type EmailDecision = "ok" | "invalid" | "disposable" | "unsupported";

export const DEFAULT_TRUSTED_DOMAINS = [
  "gmail.com", "googlemail.com",
  "outlook.com", "hotmail.com", "live.com", "msn.com",
  "yahoo.com",
  "icloud.com", "me.com", "mac.com",
  "proton.me", "protonmail.com", "pm.me",
  "aol.com",
  "gmx.com", "gmx.net",
  "zoho.com", "zohomail.com",
  "rego.services",
] as const;

export const EMAIL_POLICY_MESSAGES: Record<Exclude<EmailDecision, "ok">, string> = {
  unsupported:
    "This email domain is not supported. Please register using a trusted email provider such as Gmail, Outlook, Yahoo, or iCloud.",
  disposable:
    "Temporary or disposable email addresses are not permitted. Please use a permanent email address.",
  invalid: "Please enter a valid email address.",
};

/** Domain after the single "@", lower-cased; null when malformed. Mirrors auth_email_domain(). */
export function emailDomain(raw: string | null | undefined): string | null {
  const e = (raw ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return null;
  return e.split("@")[1].replace(/\.+$/, "");
}

/** Exact-match decision against explicit lists. Pure — used for the fallback and tests. */
export function decideEmail(
  raw: string | null | undefined,
  trusted: readonly string[] = DEFAULT_TRUSTED_DOMAINS,
  blocked: readonly string[] = []
): EmailDecision {
  const d = emailDomain(raw);
  if (!d) return "invalid";
  if (blocked.includes(d)) return "disposable";
  return trusted.includes(d) ? "ok" : "unsupported";
}

/**
 * Ask the database. Falls back to the built-in list when it cannot answer.
 * Returns the decision and the message to show (empty when ok).
 */
export async function checkEmailPolicy(
  raw: string
): Promise<{ decision: EmailDecision; message: string }> {
  let decision: EmailDecision | null = null;
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.rpc("auth_email_decision", { p_email: raw });
      if (!error && typeof data === "string" && data in { ok: 1, invalid: 1, disposable: 1, unsupported: 1 }) {
        decision = data as EmailDecision;
      }
    } catch {
      /* fall through to the built-in list */
    }
  }
  decision ??= decideEmail(raw);
  return { decision, message: decision === "ok" ? "" : EMAIL_POLICY_MESSAGES[decision] };
}

/** "User@Example.com", "@example.com", "https://example.com/" → "example.com". */
export function normalizeDomainInput(raw: string): string {
  let d = raw.trim().toLowerCase();
  d = d.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (d.includes("@")) d = d.slice(d.lastIndexOf("@") + 1);
  return d.replace(/^\.+|\.+$/g, "");
}

/* ---------------- OAuth providers ---------------- */

/** Supabase provider ids. LinkedIn and Microsoft use Supabase's own names. */
export const OAUTH_PROVIDERS = [
  { id: "google", label: "Google" },
  { id: "azure", label: "Microsoft" },
  { id: "facebook", label: "Facebook" },
  { id: "github", label: "GitHub" },
  { id: "apple", label: "Apple" },
  { id: "linkedin_oidc", label: "LinkedIn" },
] as const;

export type OAuthProviderId = (typeof OAUTH_PROVIDERS)[number]["id"];

export interface PublicAuthSettings {
  registrationsEnabled: boolean;
  oauthProviders: OAuthProviderId[];
}

/** Defaults match the site before phase141: registrations open, Google only. */
export const DEFAULT_PUBLIC_AUTH_SETTINGS: PublicAuthSettings = {
  registrationsEnabled: true,
  oauthProviders: ["google"],
};

export async function getPublicAuthSettings(): Promise<PublicAuthSettings> {
  if (!isSupabaseConfigured) return DEFAULT_PUBLIC_AUTH_SETTINGS;
  try {
    const { data, error } = await supabase.rpc("auth_public_settings");
    if (error || !data) return DEFAULT_PUBLIC_AUTH_SETTINGS;
    const d = data as { registrations_enabled?: boolean; oauth_providers?: string[] };
    const known = new Set<string>(OAUTH_PROVIDERS.map((p) => p.id));
    return {
      registrationsEnabled: d.registrations_enabled !== false,
      oauthProviders: (d.oauth_providers ?? ["google"]).filter((p) => known.has(p)) as OAuthProviderId[],
    };
  } catch {
    return DEFAULT_PUBLIC_AUTH_SETTINGS;
  }
}
