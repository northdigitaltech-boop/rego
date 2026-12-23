import { limitAndLogShared } from "@/lib/rate-limit-guard";
import { fetchTracker } from "@/lib/safepay/api";
import { safepayConfig } from "@/lib/safepay/config";
import { callerEmail, isUuid, json, serviceClient } from "@/lib/safepay/request";
import { settle } from "@/lib/safepay/settle";

/* GET ?p=<payment id> → what became of it, for the customer who started it.
 *
 * Coming back from Safepay proves nothing: that address can be typed by hand.
 * If the webhook has not arrived yet, Safepay itself is asked, with our key. */

export const dynamic = "force-dynamic";

const FIELDS = "id,status,attention,last_error,tracker,environment,booking_ref,item_title,amount_paisa,total_paisa,customer_email";
interface Row {
  id: string; status: string; attention: string | null; last_error: string | null; tracker: string | null;
  environment: string; booking_ref: string; item_title: string | null; amount_paisa: number; total_paisa: number;
  customer_email: string;
}

export async function GET(req: Request) {
  const cfg = safepayConfig();
  const sb = serviceClient();
  if (!cfg || !sb) return json({ error: "Card payment is not available." }, 503);
  const me = await callerEmail(req, sb);
  if (!me) return json({ error: "Sign in to see this payment." }, 401);
  const id = new URL(req.url).searchParams.get("p");
  if (!isUuid(id)) return json({ error: "Payment not found." }, 404);

  const rl = await limitAndLogShared(req, `safepay-status:${me}`, 120, 60 * 60_000, {
    endpoint: "/api/payments/safepay/status",
    category: "booking",
    actorEmail: me,
  });
  if (!rl.ok) return json({ error: "Too many requests." }, 429);

  const load = async () => (await sb.from("online_payments").select(FIELDS).eq("id", id).maybeSingle()).data as Row | null;
  let p = await load();
  if (!p || p.customer_email.toLowerCase() !== me) return json({ error: "Payment not found." }, 404);

  if (p.status === "started" && p.tracker && p.environment === cfg.env) {
    try {
      const t = await fetchTracker(cfg, p.tracker);
      if (t.state === "TRACKER_ENDED") {
        await settle(sb, { tracker: p.tracker, event: "paid", amount: t.amountPaisa ?? -1, currency: t.currency ?? "" });
        p = (await load()) ?? p;
      }
    } catch (e) {
      console.error("[safepay] status check failed:", e instanceof Error ? e.message : "error");
    }
  }

  return json({
    status: p.status,
    attention: !!p.attention,
    declined: p.status === "started" && !!p.last_error,
    reference: p.booking_ref,
    title: p.item_title,
    amount: p.amount_paisa / 100,
    remaining: (p.total_paisa - p.amount_paisa) / 100,
    test: p.environment === "sandbox",
  });
}
