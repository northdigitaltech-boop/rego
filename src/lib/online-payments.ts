"use client";

import * as React from "react";

import { supabase } from "@/lib/supabase";

/* The browser's side of card payments: is it on, and open the payment page.
   Amounts and rules are the server's business (app/api/payments/safepay). */

export interface CardAvailability {
  enabled: boolean;
  /** Safepay's sandbox: no real money moves. */
  test: boolean;
}

const OFF: CardAvailability = { enabled: false, test: false };
let asked: Promise<CardAvailability> | null = null;
let askedFor: string | null = null;

async function token(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Asked once per account per page load, and only where it is needed. */
export function useCardAvailability(email: string | null | undefined): CardAvailability {
  const [state, setState] = React.useState(OFF);
  React.useEffect(() => {
    if (!email) {
      setState(OFF);
      return;
    }
    if (!asked || askedFor !== email) {
      askedFor = email;
      asked = (async () => {
        try {
          const t = await token();
          const res = await fetch("/api/payments/safepay/config", { headers: t ? { Authorization: `Bearer ${t}` } : {} });
          return res.ok ? ((await res.json()) as CardAvailability) : OFF;
        } catch {
          return OFF;
        }
      })();
    }
    let alive = true;
    asked.then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, [email]);
  return state;
}

/** Sends the browser to Safepay. Resolves only when it could not. */
export async function openCardPayment(table: string, bookingId: string): Promise<string> {
  const failed = "The payment page could not be opened. You have not been charged. Please try again.";
  try {
    const t = await token();
    if (!t) return "Your session has ended. Please sign in again.";
    const res = await fetch("/api/payments/safepay/start", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
      body: JSON.stringify({ table, bookingId }),
    });
    const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !j.url) return j.error ?? failed;
    window.location.assign(j.url);
    return await new Promise<string>(() => {}); // the page is leaving
  } catch {
    return failed;
  }
}

export interface PaymentOutcome {
  status: "started" | "paid" | "partially_refunded" | "refunded" | "voided" | "review";
  attention: boolean;
  declined: boolean;
  reference: string;
  title: string | null;
  amount: number;
  remaining: number;
  test: boolean;
}

export async function fetchPaymentOutcome(id: string): Promise<PaymentOutcome | { error: string; status?: undefined }> {
  const t = await token();
  if (!t) return { error: "signin" };
  const res = await fetch(`/api/payments/safepay/status?p=${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${t}` },
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  return res.ok ? (j as PaymentOutcome) : { error: (j as { error?: string }).error ?? "Payment not found." };
}
