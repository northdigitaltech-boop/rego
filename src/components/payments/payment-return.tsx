"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, Clock, Loader2, type LucideIcon } from "lucide-react";

import { useAuth } from "@/components/auth/auth-context";
import { fetchPaymentOutcome, type PaymentOutcome } from "@/lib/online-payments";
import { siteConfig } from "@/lib/site";
import { formatPrice } from "@/lib/utils";

/* Arriving here proves nothing about the money, so this page never says "paid"
   on its own account: it asks the server, which asks Safepay, every three
   seconds for up to a minute. */
const EVERY_MS = 3000;
const TRIES = 20;

export function PaymentReturn() {
  const params = useSearchParams();
  const id = params.get("p") ?? "";
  const cancelled = params.get("cancelled") === "1";
  const { user, ready } = useAuth();
  const [out, setOut] = React.useState<PaymentOutcome | null>(null);
  const [error, setError] = React.useState("");
  const [waited, setWaited] = React.useState(false);

  React.useEffect(() => {
    if (!ready || !user || !id) return;
    let alive = true;
    let timer = 0;
    let n = 0;
    // Someone who pressed Cancel is not waiting for anything: ask once.
    const tries = cancelled ? 1 : TRIES;
    const ask = async () => {
      const r = await fetchPaymentOutcome(id).catch(() => null);
      if (!alive) return;
      if (r && r.status === undefined) return setError(r.error);
      if (r) setOut(r);
      n += 1;
      if (r && r.status !== "started") return;
      if (n >= tries) return setWaited(true);
      timer = window.setTimeout(ask, EVERY_MS);
    };
    void ask();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [ready, user, id, cancelled]);

  if ((ready && !user) || error === "signin") {
    return (
      <Card icon={CircleAlert} title="Sign in to see your payment" text="Your payment is safe. Sign in with the account you booked with to see its result.">
        <Primary href="/signin">Sign in</Primary>
      </Card>
    );
  }
  if (!id || error) {
    return (
      <Card icon={CircleAlert} title="We could not find this payment" text={error || "Open your bookings to see what has been paid."}>
        <Primary href="/dashboard">My bookings</Primary>
      </Card>
    );
  }

  if (out && out.status === "paid" && !out.attention) {
    return (
      <Card icon={CheckCircle2} good title="Payment received" text={`Your booking for ${out.title ?? "your trip"} is confirmed.`} out={out}>
        <Primary href="/dashboard">See my booking</Primary>
      </Card>
    );
  }
  if (out && (out.status === "review" || (out.status === "paid" && out.attention))) {
    return (
      <Card icon={Clock} title="We have your payment and are checking it" text="Your booking changed while you were paying, so a person is looking at it. You do not need to pay again. We will contact you." out={out}>
        <Primary href="/contact">Contact us</Primary>
      </Card>
    );
  }
  if (out && ["refunded", "partially_refunded", "voided"].includes(out.status)) {
    return (
      <Card icon={CheckCircle2} title={out.status === "partially_refunded" ? "Part of this payment was refunded" : "This payment was refunded"} text="Your bank decides when it appears on your statement." out={out}>
        <Primary href="/dashboard">My bookings</Primary>
      </Card>
    );
  }
  if (cancelled && out) {
    return (
      <Card icon={CircleAlert} title={out.declined ? "The card was declined" : "Payment not completed"} text="You have not been charged. Your booking is still there: pay from My bookings when you are ready, or choose another way to pay with the provider." out={out}>
        <Primary href="/dashboard">My bookings</Primary>
      </Card>
    );
  }
  if (waited) {
    return (
      <Card icon={Clock} title="Still waiting for the bank" text={`This can take a few minutes. If money has left your account, do not pay again: your booking will show as paid once the bank confirms. Questions? Call ${siteConfig.contactPhoneDisplay}.`} out={out ?? undefined}>
        <Primary href="/dashboard">My bookings</Primary>
      </Card>
    );
  }
  return (
    <Card icon={Loader2} spin title="Checking your payment" text="This takes a few seconds. Please keep this page open." />
  );
}

function Card({
  icon: Icon,
  title,
  text,
  good = false,
  spin = false,
  out,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  good?: boolean;
  spin?: boolean;
  out?: PaymentOutcome;
  children?: React.ReactNode;
}) {
  return (
    <section aria-live="polite" className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
      <Icon
        className={`h-9 w-9 ${good ? "text-forest-600" : spin ? "animate-spin text-forest-600" : "text-gold-600"}`}
        strokeWidth={1.75}
      />
      <h1 className="mt-4 font-display text-2xl font-semibold leading-tight text-forest-800">{title}</h1>
      <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
      {out && (
        <dl className="mt-5 divide-y divide-border border-y border-border text-sm">
          <Line k="Booking" v={out.reference} />
          <Line k={out.status === "started" ? "Amount" : "Paid"} v={formatPrice(out.amount)} />
          {out.status === "paid" && out.remaining > 0 && <Line k="Left to pay the provider" v={formatPrice(out.remaining)} />}
          {out.test && <Line k="Test payment" v="No real money moved" />}
        </dl>
      )}
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-semibold text-forest-800">{v}</dd>
    </div>
  );
}

function Primary({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center rounded-xl bg-forest-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
    >
      {children}
    </Link>
  );
}
