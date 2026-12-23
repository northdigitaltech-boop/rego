"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, LogOut, Menu, Search, X } from "lucide-react";

import { AdminBell } from "@/components/admin/admin-bell";
import { ADMIN_NAV, adminNavItem, type AdminTab } from "@/components/admin/admin-nav";
import { useDashboardDrill } from "@/components/dashboard/dashboard-drill";
import { BrandLogo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

/* ============================================================
 * The frame around every admin screen: menu on the left, a bar with
 * the page's name on top, the work in the middle.
 *
 * It replaces the public navbar and footer here. Those are for
 * visitors — nobody approving a hotel needs "Events & Expo" above it —
 * and they left the 38-item menu starting 150px down and running off
 * the bottom of the screen with no way to scroll it.
 *
 * Phones keep the drill-down the partner dashboards use: the menu is
 * the first screen, a section is the second (see dashboard-drill.tsx).
 * ============================================================ */

export function AdminShell({
  active,
  onSelect,
  badges = {},
  user,
  onSignOut,
  startOnContent = false,
  children,
}: {
  active: string;
  /** Omit on pages of their own (Flights): items become links to /admin#tab. */
  onSelect?: (tab: AdminTab) => void;
  /** Number waiting, by item id. Zero shows nothing. */
  badges?: Record<string, number>;
  user: { name: string; email: string; avatar?: string };
  onSignOut: () => void;
  /** Phones: open on the page, not on the menu. */
  startOnContent?: boolean;
  children: React.ReactNode;
}) {
  const drill = useDashboardDrill(startOnContent ? "content" : "menu");
  const { back, open } = drill;
  const navRef = React.useRef<HTMLElement>(null);

  /* Phones: an address with a section in it opens the section, and the phone's
     own Back button leads from a section to the menu instead of out of admin. */
  React.useEffect(() => {
    if (startOnContent) return;
    const sync = () => (window.location.hash ? open() : back());
    if (window.location.hash) open();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startOnContent]);

  /* The menu is longer than the screen; keep the open section in view in it. */
  React.useEffect(() => {
    const nav = navRef.current;
    const on = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (!nav || !on) return;
    const a = on.getBoundingClientRect();
    const b = nav.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) nav.scrollTop += a.top - b.top - b.height / 2;
  }, [active]);

  const [q, setQ] = React.useState("");
  const item = adminNavItem(active);

  const term = q.trim().toLowerCase();
  const groups = ADMIN_NAV.map((g) => ({
    ...g,
    items: term
      ? g.items.filter((i) => `${i.label} ${i.hint} ${g.group}`.toLowerCase().includes(term))
      : g.items,
  })).filter((g) => g.items.length > 0);

  const row = (on: boolean) =>
    cn(
      "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold lg:min-h-9",
      on ? "bg-white/[0.12] font-semibold text-white" : "font-medium text-white/75 hover:bg-white/[0.06] hover:text-white"
    );

  return (
    <div className="rego-admin min-h-screen bg-[#f6f8f7]">
      <div className="rego-dash lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]" {...drill.gridProps}>
        {/* ---------- Menu ---------- */}
        <aside className="flex min-h-screen flex-col bg-forest-900 text-white lg:sticky lg:top-0 lg:h-screen lg:min-h-0">
          <div className="flex h-16 shrink-0 items-center gap-3 px-5">
            <Link href="/" aria-label="Rego website" onClick={(e) => e.stopPropagation()}>
              <BrandLogo className="h-9 w-auto" />
            </Link>
            <span className="border-l border-white/20 pl-3 text-sm font-medium text-white/70">Admin</span>
          </div>

          <div className="shrink-0 px-3 pb-3">
            <label className="flex h-11 items-center gap-2 rounded-lg bg-white/[0.08] px-3 text-white/60 focus-within:ring-2 focus-within:ring-white/30 lg:h-9">
              <Search className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Find a section"
                aria-label="Find a section"
                className="w-full min-w-0 bg-transparent text-sm text-white placeholder:text-white/50 focus:outline-none"
              />
              {q && (
                <button
                  type="button"
                  aria-label="Clear"
                  /* The grid treats any button in the menu as "open a section". */
                  onClick={(e) => {
                    e.stopPropagation();
                    setQ("");
                  }}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-white/70 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
          </div>

          <nav ref={navRef} aria-label="Admin sections" className="admin-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            {groups.map((g) => (
              <div key={g.group} className="pb-5">
                <p className="px-3 pb-1.5 text-xs font-medium text-white/45">{g.group}</p>
                <ul className="space-y-0.5">
                  {g.items.map((i) => {
                    const Icon = i.icon;
                    const on = i.id === active;
                    const n = badges[i.id] ?? 0;
                    const inner = (
                      <>
                        <Icon className={cn("h-[18px] w-[18px] shrink-0", on ? "text-gold" : "text-white/55")} strokeWidth={1.75} />
                        <span className="min-w-0 flex-1 truncate">{i.label}</span>
                        {n > 0 && (
                          <span className="rounded-md bg-gold px-1.5 text-xs font-semibold leading-5 tabular-nums text-forest-900">
                            {n > 99 ? "99+" : n}
                          </span>
                        )}
                      </>
                    );
                    return (
                      <li key={i.id}>
                        {i.href || !onSelect ? (
                          <Link href={i.href ?? `/admin#${i.id}`} aria-current={on ? "page" : undefined} className={row(on)}>
                            {inner}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            data-tab={i.id}
                            onClick={() => {
                              setQ("");
                              onSelect(i.id as AdminTab);
                            }}
                            aria-current={on ? "page" : undefined}
                            className={row(on)}
                          >
                            {inner}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {groups.length === 0 && <p className="px-3 py-6 text-sm text-white/60">No section matches “{q.trim()}”</p>}
          </nav>

          <div className="flex shrink-0 items-center gap-3 border-t border-white/10 p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10 text-sm font-semibold text-gold">
              {user.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                (user.name || user.email).charAt(0).toUpperCase()
              )}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium">{user.name || "Admin"}</span>
              <span className="block truncate text-xs text-white/55">{user.email}</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSignOut();
              }}
              aria-label="Sign out"
              title="Sign out"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
          </div>
        </aside>

        {/* ---------- Page ---------- */}
        <div className="rego-dash-main min-w-0">
          <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={back}
              aria-label="Open the menu"
              className="-ml-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-forest-800 hover:bg-forest-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-base font-semibold leading-tight text-forest-900 sm:text-lg">
                {item?.label ?? "Admin"}
              </h1>
              {item && <p className="truncate text-xs text-muted-foreground sm:text-[13px]">{item.hint}</p>}
            </div>
            <AdminBell email={user.email} />
            <Link
              href="/"
              className="hidden h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-forest-800 transition-colors hover:bg-forest-50 sm:inline-flex"
            >
              View website <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </header>
          <main className="rego-dash-body mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</main>
        </div>
      </div>
    </div>
  );
}
