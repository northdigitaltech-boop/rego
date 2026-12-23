import type { Metadata } from "next";
import { Suspense } from "react";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { PaymentReturn } from "@/components/payments/payment-return";
import { noindexMetadata } from "@/lib/seo";

/* Where Safepay sends the customer back to. */
export const metadata: Metadata = noindexMetadata("Your payment");

export default function PaymentReturnPage() {
  return (
    <>
      <Navbar />
      <main className="container-px flex min-h-[70vh] items-center justify-center py-12">
        <Suspense>
          <PaymentReturn />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
