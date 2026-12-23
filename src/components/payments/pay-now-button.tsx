"use client";

import * as React from "react";
import { CreditCard, Loader2 } from "lucide-react";

import { openCardPayment } from "@/lib/online-payments";
import { cn } from "@/lib/utils";

/** Opens Safepay's page for one booking, and says why when it cannot. */
export function PayNowButton({
  table,
  bookingId,
  label,
  className,
}: {
  table: string;
  bookingId: string;
  label: string;
  className?: string;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  return (
    <div className="w-full">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setError("");
          setBusy(true);
          setError(await openCardPayment(table, bookingId));
          setBusy(false);
        }}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg bg-forest-600 font-semibold text-white transition-colors hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2 disabled:opacity-70",
          className ?? "h-12 w-full px-6 text-base"
        )}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
        {busy ? "Opening the payment page…" : label}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
