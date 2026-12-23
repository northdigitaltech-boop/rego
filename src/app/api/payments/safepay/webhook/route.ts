import { safepayConfig } from "@/lib/safepay/config";
import { json, serviceClient } from "@/lib/safepay/request";
import { settle, type SettleEvent } from "@/lib/safepay/settle";
import { verifySafepaySignature } from "@/lib/safepay/signature";

/* ============================================================
 * Safepay tells us what happened to a payment.
 *
 * Dashboard → Developers → Endpoints → this URL, version 2.0.0, events:
 *   payment.succeeded  payment.failed  payment.refunded  void.succeeded
 *
 * Nothing is read before the signature is checked. The answer is 200 only once
 * the result is in the database; on any failure Safepay gets a 500 and sends it
 * again, and settling twice is harmless.
 * ============================================================ */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const EVENTS: Record<string, SettleEvent> = {
  "payment.succeeded": "paid",
  "payment.failed": "failed",
  "payment.refunded": "refunded",
  "void.succeeded": "voided",
};

interface Payload {
  token?: string;
  type?: string;
  merchant_api_key?: string;
  data?: {
    tracker?: string; amount?: number; fee?: number; net?: number; currency?: string;
    balance?: number; message?: string; code?: number;
  };
}

export async function POST(req: Request) {
  const cfg = safepayConfig();
  const sb = serviceClient();
  if (!cfg || !sb) return json({ error: "Not configured" }, 503);

  const raw = await req.text();
  if (raw.length > 100_000) return json({ error: "Too large" }, 413);
  if (!verifySafepaySignature(raw, req.headers.get("x-sfpy-signature"), cfg.webhookSecrets)) {
    return json({ error: "Invalid signature" }, 401);
  }

  const e = JSON.parse(raw) as Payload;
  const event = EVENTS[e.type ?? ""];
  const tracker = e.data?.tracker;
  // Signed by Safepay, but not one of ours to handle. 200, or it retries for ever.
  if (!event || !tracker || !e.token) return json({ ok: true, ignored: true });
  if (e.merchant_api_key && e.merchant_api_key !== cfg.apiKey) return json({ ok: true, ignored: true });

  try {
    const { data: seen } = await sb.from("safepay_events").select("id").eq("id", e.token).maybeSingle();
    if (seen) return json({ ok: true, duplicate: true });

    const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : fallback);
    const r = await settle(sb, {
      tracker,
      event,
      // A missing amount must not look like a right one; a missing balance
      // must not look like a full refund.
      amount: event === "refunded" ? num(e.data?.balance, 1) : num(e.data?.amount, -1),
      fee: e.data?.fee ?? null,
      net: e.data?.net ?? null,
      currency: e.data?.currency ?? "",
      error: e.data?.message ?? undefined,
    });

    // Written last: an event is only "seen" once it has been dealt with.
    const { error } = await sb
      .from("safepay_events")
      .upsert({ id: e.token, type: e.type, tracker, result: r.result }, { onConflict: "id", ignoreDuplicates: true });
    if (error) console.error("[safepay] event not logged:", error.message);
    if (r.result === "unknown_tracker") console.error("[safepay] payment for an unknown tracker:", tracker);
    return json({ ok: true });
  } catch (err) {
    console.error("[safepay] webhook failed:", err instanceof Error ? err.message : "error");
    return json({ error: "Try again" }, 500);
  }
}
