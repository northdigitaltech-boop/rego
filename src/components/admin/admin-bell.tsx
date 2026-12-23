"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";

import { type NotificationRow } from "@/lib/notifications";
import { timeAgo } from "@/lib/blog-engagement";
import { cn } from "@/lib/utils";

/** The account's own notifications. They sat in the public navbar, which the
    admin area no longer shows. Same data, same "read" write. */
export function AdminBell({ email }: { email: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [rows, setRows] = React.useState<NotificationRow[]>([]);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      const { fetchNotifications } = await import("@/lib/navbar-alerts");
      const list = await fetchNotifications(email).catch(() => []);
      if (active) setRows(list);
    };
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [email]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const unread = rows.filter((n) => !n.is_read).length;

  const openRow = (n: NotificationRow) => {
    if (!n.is_read) {
      setRows((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      void import("@/lib/notifications").then(({ markRead }) => markRead(n.id)).catch(() => {});
    }
    setOpen(false);
    if (n.action_url) router.push(n.action_url);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-lg text-forest-800 transition-colors hover:bg-forest-50"
      >
        <Bell className="h-5 w-5" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold tabular-nums text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-white shadow-premium-lg">
            <p className="border-b border-border px-4 py-3 text-sm font-semibold text-forest-800">Notifications</p>
            <div className="max-h-96 divide-y divide-border overflow-y-auto">
              {rows.length === 0 && (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications yet</p>
              )}
              {rows.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => openRow(n)}
                  className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
                >
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-red-600")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-3">
                      <span className={cn("truncate text-sm text-forest-800", !n.is_read && "font-semibold")}>{n.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
                    </span>
                    {n.message && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.message}</span>}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
