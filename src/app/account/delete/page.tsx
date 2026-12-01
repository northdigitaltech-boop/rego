import type { Metadata } from "next";

import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { buildMetadata } from "@/lib/seo";
import { DeleteAccount } from "@/components/account/delete-account";

/* Public URL for Google Play's "account deletion" requirement: anyone can
   read what is deleted and what is kept; signing in is what proves the
   request comes from the account owner. */
export const metadata: Metadata = buildMetadata({
  title: "Delete your account",
  description: "Request deletion of your Rego account and the data linked to it.",
  path: "/account/delete",
  noindex: true,
});

export default function DeleteAccountPage() {
  return (
    <>
      <Navbar />
      <main className="bg-muted/30">
        <div className="container-px mx-auto max-w-2xl py-10 sm:py-14">
          <DeleteAccount />
        </div>
      </main>
      <Footer />
    </>
  );
}
