"use client";

import * as React from "react";
import { CircleAlert, CreditCard, Loader2, RefreshCw } from "lucide-react";

import { supabase } from "@/lib/supabase";
import { cn, formatPrice } from "@/lib/utils";

/* Every card payment, and whether the provider has been paid.
 *
 * Safepay does not split payments: the money arrives in Rego's bank account
 * and Rego sends the provider's part on. This screen is the record of both
 * halves. It moves no money itself — refunds are made in the Safepay
 * dashboard and appear here on their own. */

interface PaymentRow {
  id: string;
  environment: string;
  tracker: string | null;
  booking_ref: string;
  item_title: string | null;
  customer_email: string;
  provider_email: string;
  amount_paisa: number;
  total_paisa: number;
  status: string;
  attention: string | null;
  last_error: string | null;
  fee_paisa: number | null;
  net_paisa: number | null;
  refunded_paisa: number;
  paid_at: string | null;
  payout_at: string | null;
  payout_note: string | null;
  created_at: string;
}

const ATTENTION: Record<string, string> = {
  amount_mismatch: "The amount received is not the amount asked for. Check it in Safepay before doing anything.",
  booking_cancelled: "Paid after the booking was cancelled. Refund it in Safepay.",
  booking_changed: "The booking was changed while the customer was paying. Agree on it with both sides, or refund.",
  booking_missing: "The booking no longer exists. Refund it in Safepay.",
  already_paid: "This booking was already paid. Refund this second payment in Safepay.",
};

const STATUS: Record<string, [string, string]> = {
  started: ["Not finished", "bg-muted text-muted-foreground"],
  paid: ["Paid", "bg-forest-50 text-forest-700"],
  partially_refunded: ["Partly refunded", "bg-amber-50 text-amber-900"],
  refunded: ["Refunded", "bg-muted text-muted-foreground"],
  voided: ["Voided", "bg-muted text-muted-foreground"],
  review: ["Check this", "bg-red-50 text-red-700"],
};

type View = "owed" | "attention" | "all";
const rs = (paisa: number) => formatPrice(Math.round(paisa / 100));
const kept = (p: PaymentRow) => p.amount_paisa - p.refunded_paisa;
const owed = (p: PaymentRow) => ["paid", "partially_refunded"].includes(p.status) && !p.attention && !p.payout_at;

export function AdminOnlinePayments() {
  const [rows, setRows] = React.useState<PaymentRow[] | null>(null);
  const [error, setError] = React.useState("");
  const [view, setView] = React.useState<View>("owed");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState<Record<string, string>>({});

  const load = React.useCallback(async () => {
    setError("");
    const { data, error: e } = await supabase
      .from("online_payments")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (e) {
      setRows([]);
      setError(
        e.code === "42P01" || e.code === "PGRST205"
          ? "Card payments are not set up in the database yet. Run phase147-online-payments.sql first."
          : "Could not load payments. Please try again."
      );
      return;
    }
    setRows((data as PaymentRow[] | null) ?? []);
  }, []);
  React.useEffect(() => {
    void load();
  }, [load]);

  const live = (rows ?? []).filter((r) => r.environment === "production");
  const sum = (list: PaymentRow[], f: (p: PaymentRow) => number) => list.reduce((n, p) => n + f(p), 0);
  const paid = live.filter((p) => p.paid_at);
  const shown = (rows ?? []).filter((p) => (view === "owed" ? owed(p) : view === "attention" ? !!p.attention : true));
  const count = { owed: (rows ?? []).filter(owed).length, attention: (rows ?? []).filter((p) => p.attention).length, all: rows?.length ?? 0 };

  const setPayout = async (p: PaymentRow, done: boolean) => {
    setBusy(p.id);
    setError("");
    const { data, error: e } = await supabase.rpc("mark_provider_payout", {
      p_id: p.id,
      p_done: done,
      p_note: notes[p.id] ?? p.payout_note ?? "",
    });
    if (e || data !== true) setError("That was not saved. Please try again.");
    await load();
    setBusy(null);
  };

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-white lg:grid-cols-4">
        {[
          ["Received by card", rs(sum(paid, kept))],
          ["Safepay fees", rs(sum(paid, (p) => p.fee_paisa ?? 0))],
          ["Not yet sent to providers", rs(sum(live.filter(owed), kept))],
          ["Refunded", rs(sum(paid, (p) => p.refunded_paisa))],
        ].map(([k, v], i) => (
          <div key={k} className={cn("p-4 sm:p-5", i % 2 === 1 && "border-l border-border", i > 1 && "border-t border-border lg:border-t-0", i === 2 && "lg:border-l")}>
            <dt className="text-[13px] text-muted-foreground">{k}</dt>
            <dd className="mt-1 font-display text-xl font-semibold leading-tight text-forest-900 sm:text-2xl">{rows ? v : "–"}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-xl border border-border bg-white p-1">
          {(
            [
              ["owed", "To send"],
              ["attention", "Needs checking"],
              ["all", "All"],
            ] as [View, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-9 rounded-lg px-3 text-sm font-semibold transition-colors",
                view === v ? "bg-forest-50 text-forest-800" : "text-muted-foreground hover:text-forest-800"
              )}
            >
              {label} <span className="font-normal tabular-nums">{count[v]}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-white px-3 text-sm font-semibold text-forest-800 hover:bg-muted"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} /> Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {error}
        </p>
      )}

      {rows === null ? (
        <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading payments…
        </p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-border bg-white px-6 py-12 text-center">
          <CreditCard className="mx-auto h-8 w-8 text-forest-600" strokeWidth={1.5} />
          <p className="mt-3 font-display text-base font-semibold text-forest-900">
            {view === "owed" ? "Nothing to send to providers" : view === "attention" ? "Nothing needs checking" : "No card payments yet"}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((p) => {
            const [label, tone] = STATUS[p.status] ?? [p.status, "bg-muted text-muted-foreground"];
            return (
              <li key={p.id} className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-forest-900">
                      {p.item_title ?? "Booking"} <span className="font-normal text-muted-foreground">{p.booking_ref}</span>
                    </p>
                    <p className="mt-0.5 break-all text-sm text-muted-foreground">
                      {p.customer_email} paid for {p.provider_email}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(p.paid_at ?? p.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                      {p.environment === "sandbox" && " · Test payment, no real money"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:block sm:text-right">
                    <p className="font-display text-lg font-semibold text-forest-900">{rs(p.amount_paisa)}</p>
                    <span className={cn("inline-block rounded-md px-2 sm:mt-1 py-0.5 text-xs font-semibold", tone)}>{label}</span>
                  </div>
                </div>

                {p.attention && (
                  <p className="mt-3 flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {ATTENTION[p.attention] ?? p.attention}
                  </p>
                )}
                {p.status === "started" && p.last_error && <p className="mt-2 text-sm text-muted-foreground">Last attempt: {p.last_error}</p>}

                {p.paid_at && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {p.fee_paisa != null && <>Safepay fee {rs(p.fee_paisa)}. </>}
                    {p.net_paisa != null && <>Rego receives {rs(p.net_paisa)}. </>}
                    {p.refunded_paisa > 0 && <>Refunded {rs(p.refunded_paisa)}. </>}
                    {p.total_paisa > p.amount_paisa && <>The provider collects {rs(p.total_paisa - p.amount_paisa)} from the guest.</>}
                  </p>
                )}

                {p.payout_at ? (
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-sm text-forest-800">
                    Sent to provider on {new Date(p.payout_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}
                    {p.payout_note ? ` · ${p.payout_note}` : ""}
                    <button type="button" disabled={busy === p.id} onClick={() => void setPayout(p, false)} className="font-semibold text-forest-600 hover:text-forest-800">
                      Undo
                    </button>
                  </p>
                ) : (
                  owed(p) && (
                    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row">
                      <input
                        value={notes[p.id] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))}
                        placeholder="Transfer reference and amount sent"
                        aria-label={`Transfer reference for ${p.booking_ref}`}
                        className="auth-input h-11 shrink-0 py-0 sm:h-10 sm:w-auto sm:flex-1"
                      />
                      <button
                        type="button"
                        disabled={busy === p.id || !(notes[p.id] ?? "").trim()}
                        onClick={() => void setPayout(p, true)}
                        className="h-11 shrink-0 rounded-lg sm:h-10 bg-forest-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-forest-700 disabled:opacity-50"
                      >
                        Mark as sent
                      </button>
                    </div>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
