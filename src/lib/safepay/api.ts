import "server-only";

import type { SafepayConfig } from "@/lib/safepay/config";

/* The three Safepay calls a hosted checkout needs, over fetch. The endpoints,
 * header and checkout URL are the ones @sfpy/node-core 0.4.0 uses; the package
 * itself is not installed because it is a wrapper around these and brings its
 * own HTTP client. */

export class SafepayError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(cfg: SafepayConfig, method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(cfg.apiHost + path, {
      method,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-SFPY-MERCHANT-SECRET": cfg.secretKey,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    // Never the original error: it can carry the request, and so the key.
    throw new SafepayError("Safepay could not be reached", 0);
  }
  const json = (await res.json().catch(() => null)) as
    | (T & { status?: { errors?: unknown[]; message?: string } })
    | null;
  if (!res.ok || !json) {
    const why = json?.status?.errors?.[0] ?? json?.status?.message ?? "";
    throw new SafepayError(`Safepay ${res.status} ${typeof why === "string" ? why : ""}`.trim(), res.status);
  }
  return json;
}

export async function createTracker(
  cfg: SafepayConfig,
  opts: { amountPaisa: number; paymentId: string; reference: string }
): Promise<string> {
  const r = await call<{ data?: { tracker?: { token?: string } } }>(cfg, "POST", "/order/payments/v3/", {
    merchant_api_key: cfg.apiKey,
    intent: "CYBERSOURCE",
    mode: "payment",
    entry_mode: "raw",
    currency: "PKR",
    amount: opts.amountPaisa,
    metadata: { source: "hosted", order_id: opts.reference, payment_id: opts.paymentId },
    include_fees: false,
  });
  const token = r.data?.tracker?.token;
  if (!token || !token.startsWith("track_")) throw new SafepayError("Safepay returned no tracker", 502);
  return token;
}

export async function createPassport(cfg: SafepayConfig): Promise<string> {
  const r = await call<{ data?: string }>(cfg, "POST", "/client/passport/v1/token", {});
  if (typeof r.data !== "string" || !r.data) throw new SafepayError("Safepay returned no token", 502);
  return r.data;
}

export interface TrackerState {
  state: string;
  amountPaisa: number | null;
  currency: string | null;
}

export async function fetchTracker(cfg: SafepayConfig, tracker: string): Promise<TrackerState> {
  const r = await call<{
    data?: { tracker?: { state?: string; purchase_totals?: { quote_amount?: { amount?: number; currency?: string } } } };
  }>(cfg, "GET", `/reporter/api/v1/payments/${encodeURIComponent(tracker)}`);
  const t = r.data?.tracker;
  const q = t?.purchase_totals?.quote_amount;
  return {
    state: t?.state ?? "",
    amountPaisa: q?.amount == null ? null : Number(q.amount),
    currency: q?.currency ?? null,
  };
}

export function checkoutUrl(
  cfg: SafepayConfig,
  opts: { tracker: string; passport: string; returnUrl: string; cancelUrl: string }
): string {
  const q = new URLSearchParams({
    environment: cfg.env,
    tracker: opts.tracker,
    tbt: opts.passport,
    source: "hosted",
    redirect_url: opts.returnUrl,
    cancel_url: opts.cancelUrl,
  });
  return `${cfg.checkoutBase}?${q.toString()}`;
}
