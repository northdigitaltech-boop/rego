import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { sendMail } from "@/lib/mailer";
import { siteConfig } from "@/lib/site";
import { formatPrice } from "@/lib/utils";

export type SettleEvent = "paid" | "failed" | "refunded" | "voided";

export interface SettleResult {
  ok: boolean;
  /** paid | paid_attention | already | review | failed_attempt | refunded | voided | unknown_tracker | not_paid_yet */
  result: string;
  id?: string;
  issue?: string | null;
}

/** Everything that changes a payment goes through one database function. */
export async function settle(
  sb: SupabaseClient,
  a: { tracker: string; event: SettleEvent; amount: number; fee?: number | null; net?: number | null; currency?: string; error?: string }
): Promise<SettleResult> {
  const { data, error } = await sb.rpc("settle_online_payment", {
    p_tracker: a.tracker,
    p_event: a.event,
    p_amount: a.amount,
    p_fee: a.fee ?? null,
    p_net: a.net ?? null,
    p_currency: a.currency ?? "PKR",
    p_error: a.error ?? null,
  });
  if (error) throw new Error(`settle_online_payment: ${error.message}`);
  const r = data as SettleResult;
  // First time only: "already" means someone else has told them.
  if (r.id && (r.result === "paid" || r.result === "paid_attention" || r.result === "review")) {
    await announce(sb, r).catch((e) => console.error("[safepay] notify failed:", e instanceof Error ? e.message : "error"));
  }
  return r;
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tells the customer and the provider. A failure here never undoes a payment. */
async function announce(sb: SupabaseClient, r: SettleResult) {
  const { data } = await sb
    .from("online_payments")
    .select("booking_ref,item_title,customer_email,provider_email,amount_paisa,total_paisa,booking_id,environment")
    .eq("id", r.id!)
    .maybeSingle();
  if (!data) return;
  const p = data as {
    booking_ref: string; item_title: string | null; customer_email: string; provider_email: string;
    amount_paisa: number; total_paisa: number; booking_id: string; environment: string;
  };
  const amount = formatPrice(p.amount_paisa / 100);
  const rest = p.total_paisa - p.amount_paisa;
  const what = p.item_title ?? "your booking";
  const test = p.environment === "sandbox" ? "[TEST] " : "";
  const clean = r.result === "paid";

  const toCustomer = clean
    ? `We received ${amount} for ${what} (${p.booking_ref}). Your booking is confirmed.${rest > 0 ? ` ${formatPrice(rest / 100)} is left to pay to the provider.` : ""}`
    : `We received ${amount} for ${what} (${p.booking_ref}), but the booking has changed since you started paying. Our team is checking it and will contact you.`;

  const notes: Record<string, unknown>[] = [
    {
      user_email: p.customer_email, type: "booking", priority: "important",
      title: `${test}Payment received: ${amount}`, message: toCustomer,
      related_entity_type: "booking", related_entity_id: p.booking_id, action_url: "/dashboard", action_label: "My bookings",
    },
  ];
  const toProvider = `A traveller paid ${amount} by card for ${what} (${p.booking_ref}). The money is with Rego and will be sent to you.${rest > 0 ? ` Collect the remaining ${formatPrice(rest / 100)} yourself.` : ""}`;
  if (clean) {
    notes.push({
      user_email: p.provider_email, type: "booking", priority: "important",
      title: `${test}Paid online: ${p.booking_ref}`, message: toProvider,
      related_entity_type: "booking", related_entity_id: p.booking_id, action_url: "/dashboard", action_label: "Open dashboard",
    });
  }
  await sb.from("notifications").insert(notes);

  const mail = (to: string, subject: string, body: string) =>
    sendMail({
      to,
      subject: test + subject,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#003F31"><p>${esc(body)}</p><p><a href="${siteConfig.url}/dashboard" style="color:#006951">Open your Rego dashboard</a></p></div>`,
    });
  await Promise.allSettled([
    mail(p.customer_email, `Payment received for ${p.booking_ref}`, toCustomer),
    ...(clean ? [mail(p.provider_email, `Paid online: ${p.booking_ref}`, toProvider)] : []),
  ]);
}
