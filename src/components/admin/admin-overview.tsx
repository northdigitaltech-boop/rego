"use client";

import * as React from "react";
import {
  BadgeCheck, Briefcase, CheckCircle2, ChevronRight, LayoutGrid, MessageSquare, Newspaper,
  Pencil, Plane, PlusCircle, Send, ShieldCheck, UserX, type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { type AdminTab } from "@/components/admin/admin-nav";
import { loadAdminQueue, loadNewAccounts, type AdminQueue, type NewAccount } from "@/lib/admin-queue";
import { timeAgo } from "@/lib/blog-engagement";
import { tidyName, tidyPlace } from "@/lib/display-text";
import { getAdminOverviewStats, type AdminOverviewStats } from "@/lib/platform-stats";
import { photo } from "@/lib/utils";

export interface WaitingListing {
  id: string;
  title: string;
  category_label: string;
  location: string;
  image: string | null;
}

/* What an admin opens the panel to find out: is anything waiting for me? The
   old overview was four numbers and a sentence. Every figure is a live count;
   a queue that cannot be read is left out, never shown as zero. */
export function AdminOverview({
  approvals,
  approvalsLoaded,
  waiting,
  edits,
  unread,
  unverified,
  added,
  onGo,
}: {
  approvals: number;
  /** False until the first load, so "nothing waiting" is never a guess. */
  approvalsLoaded: boolean;
  waiting: WaitingListing[];
  edits: number;
  unread: number;
  unverified: number;
  added: number;
  onGo: (tab: AdminTab) => void;
}) {
  const [stats, setStats] = React.useState<AdminOverviewStats | null>(null);
  const [queue, setQueue] = React.useState<AdminQueue | null>(null);
  const [accounts, setAccounts] = React.useState<NewAccount[] | null>(null);

  React.useEffect(() => {
    let active = true;
    getAdminOverviewStats().then((s) => active && setStats(s));
    loadAdminQueue().then((s) => active && setQueue(s));
    loadNewAccounts(6).then((s) => active && setAccounts(s));
    return () => {
      active = false;
    };
  }, []);

  const figures = [
    { label: "Total listings", value: stats ? stats.listings + added : null },
    { label: "Registered users", value: stats?.users ?? null },
    { label: "Bookings", value: stats?.bookings ?? null },
    { label: "Not verified yet", value: approvalsLoaded ? unverified : null },
  ];

  const rows: { key: string; n: number; text: string; icon: LucideIcon; tab?: AdminTab; href?: string }[] = [
    { key: "approvals", n: approvals, text: "waiting for approval", icon: ShieldCheck, tab: "approvals" as const },
    { key: "edits", n: edits, text: "with edits to review", icon: Pencil, tab: "edits" as const },
    { key: "service", n: queue?.serviceRequests ?? 0, text: "asking to add a service", icon: LayoutGrid, tab: "service-requests" as const },
    { key: "flights", n: queue?.flights ?? 0, text: "not answered yet", icon: Plane, href: "/admin/flights" },
    { key: "messages", n: unread, text: "with an unread message", icon: MessageSquare, tab: "messages" as const },
    { key: "deletion", n: queue?.deletions ?? 0, text: "asking to be deleted", icon: UserX, tab: "deletion-requests" as const },
    { key: "applications", n: queue?.applications ?? 0, text: "not looked at yet", icon: Briefcase, tab: "applications" as const },
  ].filter((r) => r.n > 0);

  const NOUN: Record<string, [string, string]> = {
    approvals: ["listing", "listings"],
    edits: ["listing", "listings"],
    service: ["partner", "partners"],
    flights: ["flight request", "flight requests"],
    messages: ["provider", "providers"],
    deletion: ["account", "accounts"],
    applications: ["job application", "job applications"],
  };
  const settled = approvalsLoaded && queue !== null;

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-white lg:grid-cols-4">
        {figures.map((f, i) => (
          <div
            key={f.label}
            className={
              "p-4 sm:p-5 " +
              (i % 2 === 1 ? "border-l border-border " : "") +
              (i > 1 ? "border-t border-border lg:border-t-0 " : "") +
              (i === 2 ? "lg:border-l" : "")
            }
          >
            <dt className="text-[13px] text-muted-foreground">{f.label}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold leading-none text-forest-900 sm:text-[2rem]">
              {f.value === null ? <span className="text-muted-foreground/50">–</span> : f.value.toLocaleString("en-GB")}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-white">
          <h2 className="px-5 pb-3 pt-4 font-display text-base font-semibold text-forest-900">Waiting for you</h2>
          {rows.length > 0 && (
            <ul className="divide-y divide-border border-t border-border">
              {rows.map((r) => {
                const Icon = r.icon;
                const inner = (
                  <>
                    <Icon className="h-5 w-5 shrink-0 text-forest-600" strokeWidth={1.75} />
                    <span className="min-w-0 flex-1 text-sm text-forest-900/80">
                      <span className="font-semibold tabular-nums text-forest-900">
                        {r.n} {NOUN[r.key][r.n === 1 ? 0 : 1]}
                      </span>{" "}
                      {r.text}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </>
                );
                const cls =
                  "group flex min-h-14 w-full items-center gap-4 px-5 text-left transition-colors hover:bg-forest-50/60 focus-visible:bg-forest-50 focus-visible:outline-none";
                return (
                  <li key={r.key}>
                    {r.href ? (
                      <Link href={r.href} className={cls}>{inner}</Link>
                    ) : (
                      <button type="button" onClick={() => onGo(r.tab!)} className={cls}>{inner}</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {rows.length === 0 && (
            <p className="flex items-center gap-3 border-t border-border px-5 py-6 text-sm text-muted-foreground">
              {settled ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-forest-600" strokeWidth={1.75} /> Nothing is waiting. New requests show up here
                </>
              ) : (
                "Checking every queue…"
              )}
            </p>
          )}

          {waiting.length > 0 && (
            <div className="border-t border-border bg-[#f6f8f7]/70 p-5">
              <h3 className="text-[13px] font-medium text-muted-foreground">Listings to approve</h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {waiting.slice(0, 4).map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => onGo("approvals")}
                      className="flex w-full items-center gap-3 rounded-xl border border-border bg-white p-2.5 text-left transition-colors hover:border-forest-300"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo(w.image, 160)} alt="" className="h-14 w-16 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-forest-900">{tidyName(w.title)}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[w.category_label.replace(/ · $/, ""), tidyPlace(w.location)].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border bg-white">
            <div className="flex items-center justify-between px-5 pb-3 pt-4">
              <h2 className="font-display text-base font-semibold text-forest-900">New accounts</h2>
              <button type="button" onClick={() => onGo("users")} className="text-sm font-medium text-forest-600 hover:text-forest-800">
                All users
              </button>
            </div>
            <ul className="divide-y divide-border border-t border-border">
              {accounts === null && <li className="px-5 py-6 text-sm text-muted-foreground">Loading…</li>}
              {accounts?.length === 0 && <li className="px-5 py-6 text-sm text-muted-foreground">No accounts yet</li>}
              {accounts?.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-forest-900">{tidyName(a.full_name) || a.email || "No name"}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.email}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs leading-relaxed text-muted-foreground">
                    <span className="block text-forest-800">{a.role === "partner" ? "Partner" : a.role === "admin" ? "Admin" : "Traveller"}</span>
                    {timeAgo(a.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-border bg-white p-3">
            <h2 className="px-2 pb-2 pt-1 font-display text-base font-semibold text-forest-900">Do something</h2>
            <div className="grid gap-1 sm:grid-cols-2">
              {(
                [
                  ["add", "Add a listing", PlusCircle],
                  ["blog", "Write a blog post", Newspaper],
                  ["notify", "Send a notification", Send],
                  ["verification", "Verify a provider", BadgeCheck],
                ] as [AdminTab, string, LucideIcon][]
              ).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onGo(tab)}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-left text-sm font-medium text-forest-800 transition-colors hover:bg-forest-50"
                >
                  <Icon className="h-[18px] w-[18px] text-forest-600" strokeWidth={1.75} /> {label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
