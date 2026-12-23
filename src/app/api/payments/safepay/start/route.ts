import { limitAndLogShared } from "@/lib/rate-limit-guard";
import { checkoutUrl, createPassport, createTracker, fetchTracker } from "@/lib/safepay/api";
import { safepayConfig, safepayOpenFor } from "@/lib/safepay/config";
import { isPayableTable, quoteBooking, type QuoteFailure } from "@/lib/safepay/price";
import { callerEmail, isUuid, json, sameOrigin, serviceClient } from "@/lib/safepay/request";
import { settle } from "@/lib/safepay/settle";
import { siteConfig } from "@/lib/site";

/* ============================================================
 * POST { table, bookingId } → { url } to Safepay's payment page.
 *
 * The request names a booking and nothing else. Who is asking comes from the
 * session, how much from the provider's prices (lib/safepay/price.ts), where
 * it goes from the listing. The card number is typed on Safepay's page and
 * never reaches Rego.
 * ============================================================ */

export const dynamic = "force-dynamic";

const WHY: Record<QuoteFailure, string> = {
  not_supported: "This booking can't be paid by card online. Please choose another way to pay.",
  not_accepted: "This provider doesn't take card payments online. Please choose another way to pay.",
  listing_missing: "This listing has changed. Please message the provider before paying.",
  cannot_price: "We couldn't confirm the price of this booking, so we haven't charged you. Please choose another way to pay, or message the provider.",
  price_changed: "The price has changed since you booked. Please book again, or message the provider.",
  already_paid: "This booking is already paid.",
  not_active: "This booking is no longer active.",
};

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, 403);
  const cfg = safepayConfig();
  const sb = serviceClient();
  if (!cfg || !sb) return json({ error: "Card payment is not available." }, 503);

  const me = await callerEmail(req, sb);
  if (!me) return json({ error: "Sign in to pay." }, 401);
  if (!safepayOpenFor(cfg, me)) return json({ error: "Card payment is not available." }, 503);

  const rl = await limitAndLogShared(req, `safepay-start:${me}`, 12, 60 * 60_000, {
    endpoint: "/api/payments/safepay/start",
    category: "booking",
    actorEmail: me,
  });
  if (!rl.ok) return json({ error: "Too many attempts. Please try again in an hour." }, 429);

  const body = (await req.json().catch(() => null)) as { table?: unknown; bookingId?: unknown } | null;
  if (!body || !isPayableTable(body.table) || !isUuid(body.bookingId)) return json({ error: "Bad request." }, 400);
  const { table, bookingId } = body;

  const { data: b } = await sb.from(table).select("*").eq("id", bookingId).maybeSingle();
  const booking = b as Record<string, unknown> | null;
  // One answer for "not yours" and "does not exist".
  if (!booking || String(booking.customer_email ?? "").toLowerCase() !== me) {
    return json({ error: "Booking not found." }, 404);
  }

  const q = await quoteBooking(sb, table, booking);
  if (!q.ok) return json({ error: WHY[q.why], code: q.why }, 409);
  const { quote } = q;
  const amountPaisa = quote.dueNow * 100;

  /* Back to the site they are on — rego.services, rego.pk or a preview. The
     Origin was matched against the host above, so it cannot point elsewhere. */
  const site = new URL(req.headers.get("origin") ?? siteConfig.url).origin;
  const finish = async (paymentId: string, tracker: string) => {
    const back = `${site}/pay/return?p=${paymentId}`;
    return json({
      url: checkoutUrl(cfg, {
        tracker,
        passport: await createPassport(cfg),
        returnUrl: back,
        cancelUrl: `${back}&cancelled=1`,
      }),
    });
  };

  try {
    /* A checkout already open for this booking is continued, not doubled: two
       open pages are two ways to be charged for one room. */
    const { data: open } = await sb
      .from("online_payments")
      .select("id,tracker,amount_paisa,priced")
      .eq("booking_table", table)
      .eq("booking_id", bookingId)
      .eq("status", "started")
      .eq("environment", cfg.env)
      .not("tracker", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (open) {
      const o = open as { id: string; tracker: string; amount_paisa: number; priced: unknown };
      const t = await fetchTracker(cfg, o.tracker).catch(() => null);
      if (t?.state === "TRACKER_ENDED") {
        // Paid already, and the webhook has not arrived yet.
        await settle(sb, { tracker: o.tracker, event: "paid", amount: t.amountPaisa ?? -1, currency: t.currency ?? "" });
        return json({ url: `/pay/return?p=${o.id}` });
      }
      const same = Number(o.amount_paisa) === amountPaisa && sameJson(o.priced, quote.priced);
      if (same && t && ["TRACKER_STARTED", "TRACKER_ENROLLED"].includes(t.state)) return await finish(o.id, o.tracker);
    }

    // The row first: if the money arrived with no row, nobody would know whose.
    const { data: made, error } = await sb
      .from("online_payments")
      .insert({
        environment: cfg.env,
        booking_table: table,
        booking_id: bookingId,
        booking_ref: quote.reference,
        item_title: quote.title.slice(0, 200),
        customer_email: me,
        provider_email: quote.providerEmail,
        amount_paisa: amountPaisa,
        total_paisa: quote.total * 100,
        priced: quote.priced,
      })
      .select("id")
      .single();
    if (error || !made) {
      console.error("[safepay] could not record payment:", error?.message);
      return json({ error: "Card payment is not available right now." }, 503);
    }
    const paymentId = (made as { id: string }).id;
    const tracker = await createTracker(cfg, { amountPaisa, paymentId, reference: quote.reference });
    const { error: upErr } = await sb.from("online_payments").update({ tracker }).eq("id", paymentId);
    if (upErr) throw new Error("tracker not saved");
    return await finish(paymentId, tracker);
  } catch (e) {
    console.error("[safepay] start failed:", e instanceof Error ? e.message : "error");
    return json({ error: "The payment page could not be opened. You have not been charged. Please try again." }, 502);
  }
}

/** Same keys and values, whatever order the database kept them in. */
function sameJson(a: unknown, b: Record<string, unknown>): boolean {
  if (!a || typeof a !== "object") return false;
  const x = a as Record<string, unknown>;
  const keys = Object.keys(b);
  return Object.keys(x).length === keys.length && keys.every((k) => JSON.stringify(x[k]) === JSON.stringify(b[k]));
}
