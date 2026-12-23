import "server-only";

/* ============================================================
 * Safepay settings. SERVER ONLY — the secret key and the webhook
 * secret are in here, and "server-only" makes the build fail if a
 * client component ever imports it.
 *
 *   SAFEPAY_ENV             sandbox | production
 *   SAFEPAY_API_KEY         "sec_…"  — Dashboard → Developers → API
 *   SAFEPAY_SECRET_KEY      the secret key next to it
 *   SAFEPAY_WEBHOOK_SECRET  Dashboard → Developers → Endpoints → View shared
 *                           secret. Two, separated by a comma, while rotating.
 *   SAFEPAY_TEST_EMAILS     sandbox only: accounts that may try it
 *
 * All of the first four, or card payments do not exist: no option is shown and
 * every route answers "not available".
 *
 * WHY SANDBOX IS LIMITED TO NAMED ACCOUNTS
 *   Safepay's test card numbers are public. With sandbox keys on the live site
 *   and no such limit, anyone could book a hotel and "pay" with one.
 * ============================================================ */

export type SafepayEnv = "sandbox" | "production";

export interface SafepayConfig {
  env: SafepayEnv;
  apiKey: string;
  secretKey: string;
  webhookSecrets: string[];
  apiHost: string;
  checkoutBase: string;
}

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export function safepayConfig(): SafepayConfig | null {
  const env = process.env.SAFEPAY_ENV?.trim();
  const apiKey = process.env.SAFEPAY_API_KEY?.trim();
  const secretKey = process.env.SAFEPAY_SECRET_KEY?.trim();
  const webhookSecrets = list(process.env.SAFEPAY_WEBHOOK_SECRET);
  if (env !== "sandbox" && env !== "production") return null;
  if (!apiKey || !secretKey || webhookSecrets.length === 0) return null;
  const live = env === "production";
  return {
    env,
    apiKey,
    secretKey,
    webhookSecrets,
    // Both hosts are Safepay's own, from their docs and @sfpy/node-core 0.4.0.
    apiHost: live ? "https://api.getsafepay.com" : "https://sandbox.api.getsafepay.com",
    checkoutBase: live ? "https://getsafepay.com/embedded/" : "https://sandbox.api.getsafepay.com/embedded/",
  };
}

/** May this account pay by card right now? */
export function safepayOpenFor(cfg: SafepayConfig | null, email: string | null | undefined): boolean {
  if (!cfg) return false;
  if (cfg.env === "production") return true;
  const me = (email ?? "").trim().toLowerCase();
  return !!me && list(process.env.SAFEPAY_TEST_EMAILS).some((e) => e.toLowerCase() === me);
}
