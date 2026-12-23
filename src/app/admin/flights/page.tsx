"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Percent, Plane } from "lucide-react";

import { cn } from "@/lib/utils";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { AdminShell } from "@/components/admin/admin-shell";
import { useAuth } from "@/components/auth/auth-context";
import { AdminFlightRequests } from "@/components/dashboard/admin-flight-requests";
import { AdminFlightMarkup } from "@/components/dashboard/admin-flight-markup";

/* ============================================================
 * /admin/flights — the flights hub.
 *
 * A separate route rather than more tabs in admin-dashboard.tsx,
 * which is already ~2,700 lines in one client component. Eight
 * flight tabs would make the hardest file in the project harder.
 *
 * THIS PAGE IS NOT THE ACCESS CONTROL
 *   The role check below decides what to render. Every write goes
 *   through /api/admin/flight-requests or
 *   /api/admin/flight-markup, each of which reads the caller's
 *   role from the database, and the phase117/118 policies limit
 *   the tables to admins regardless. A non-admin who reaches this
 *   URL gets a screen whose every action the server refuses.
 * ============================================================ */

type Tab = "requests" | "markup";

const TABS: { id: Tab; label: string; icon: typeof Plane }[] = [
  { id: "requests", label: "Requests", icon: Plane },
  { id: "markup", label: "Markup", icon: Percent },
];

export default function AdminFlightsPage() {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const signOut = () => {
    logout();
    router.push("/");
  };
  const [tab, setTab] = React.useState<Tab>("requests");

  if (!ready) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-background">
          <p className="container-px py-24 text-center text-muted-foreground">Loading…</p>
        </main>
        <Footer />
      </>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-background">
          <div className="container-px py-24 text-center">
            <p className="font-display text-xl font-bold text-forest">Admins only</p>
            <p className="mt-1 text-sm text-muted-foreground">
              This page is for the Rego team.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-forest-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Back to Rego
            </Link>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <AdminShell active="flights" startOnContent user={user} onSignOut={signOut}>
      <div role="tablist" aria-label="Flights" className="mb-6 inline-flex gap-1 rounded-xl border border-border bg-white p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors",
                tab === t.id ? "bg-forest-50 text-forest-800" : "text-muted-foreground hover:text-forest-800"
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "requests" && <AdminFlightRequests />}
      {tab === "markup" && <AdminFlightMarkup />}
    </AdminShell>
  );
}
