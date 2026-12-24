"use client";

import * as React from "react";
import { Loader2, RefreshCw, Trash2, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { accountDeletion } from "@/lib/site";
import { DeletionScope, useDeletionPreview } from "@/components/dashboard/deletion-scope";

/* ============================================================
 * Admin → Deletion requests (phase142).
 *
 * Users ask at /account/delete. Completing a request calls the existing
 * /api/admin/delete-user route (same checks, same audit log) with the
 * request id, and the route marks the request completed. Rejecting only
 * changes the request — the account is untouched.
 * ============================================================ */

type Row = {
  id: string;
  user_id: string;
  email: string;
  reason: string | null;
  status: "pending" | "completed" | "cancelled" | "rejected";
  source: "web" | "android_app";
  created_at: string;
  processed_at: string | null;
  admin_note: string | null;
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

function daysLeft(created: string): number {
  const due = new Date(created).getTime() + accountDeletion.completeWithinDays * 86_400_000;
  return Math.ceil((due - Date.now()) / 86_400_000);
}

export function AdminDeletionRequests() {
  const [rows, setRows] = React.useState<Row[] | null>(null);
  const [view, setView] = React.useState<"pending" | "all">("pending");
  const [err, setErr] = React.useState("");
  const [missing, setMissing] = React.useState(false);
  const [open, setOpen] = React.useState<{ id: string; action: "delete" | "reject" } | null>(null);
  const [note, setNote] = React.useState("");
  const [alsoListings, setAlsoListings] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const openRow = open?.action === "delete" ? rows?.find((r) => r.id === open.id) : undefined;
  const preview = useDeletionPreview(openRow?.user_id);

  const load = React.useCallback(async () => {
    if (!isSupabaseConfigured) return setRows([]);
    setErr("");
    let q = supabase
      .from("account_deletion_requests")
      .select("*")
      .order("created_at", { ascending: view === "pending" })
      .limit(300);
    if (view === "pending") q = q.eq("status", "pending");
    const { data, error } = await q;
    if (error) {
      setMissing(/does not exist|schema cache|PGRST205|42P01/i.test(`${error.code} ${error.message}`));
      setErr(error.message);
      setRows([]);
      return;
    }
    setMissing(false);
    setRows((data ?? []) as Row[]);
  }, [view]);

  React.useEffect(() => {
    setRows(null);
    void load();
  }, [load]);

  const start = (id: string, action: "delete" | "reject") => {
    setOpen({ id, action });
    setNote(action === "delete" ? "Deleted at the user's request" : "");
    setAlsoListings(true);
    setErr("");
  };

  const complete = async (r: Row) => {
    if (!note.trim()) return setErr("A note is required.");
    setBusy(true);
    setErr("");
    try {
      if (open?.action === "reject") {
        const { error } = await supabase
          .from("account_deletion_requests")
          .update({ status: "rejected", processed_at: new Date().toISOString(), admin_note: note.trim() })
          .eq("id", r.id)
          .eq("status", "pending");
        if (error) throw error;
      } else {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Your session expired. Please sign in again.");
        const res = await fetch("/api/admin/delete-user", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            userId: r.user_id,
            deleteListings: alsoListings,
            note: note.trim(),
            deletionRequestId: r.id,
          }),
        });
        const json = await res.json().catch(() => ({ ok: false }));
        if (!json.ok) throw new Error(json.error || "Could not delete this account.");
        if (json.warning) window.alert(json.warning);
      }
      setOpen(null);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (missing) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert className="h-4 w-4" /> Not set up yet
        </p>
        <p className="mt-2">
          Run <code className="rounded bg-white px-1.5 py-0.5">supabase/phase142-account-deletion-requests.sql</code>{" "}
          in Supabase → SQL Editor, then reload.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-forest-800">
            <Trash2 className="h-5 w-5 text-red-600" /> Deletion requests
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Users ask at /account/delete. Users are told requests are completed within{" "}
            {accountDeletion.completeWithinDays} days.
          </p>
        </div>
        <div className="flex gap-2">
          {(["pending", "all"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "rounded-full border px-3.5 py-2 text-sm font-semibold",
                view === v ? "border-forest-600 bg-forest-600 text-white" : "border-border bg-white text-forest-800 hover:bg-muted"
              )}
            >
              {v === "pending" ? "Pending" : "All"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh"
            className="rounded-full border border-border bg-white p-2.5 text-forest-800 hover:bg-muted"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {err && !open && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{err}</p>
      )}

      {rows === null ? (
        <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-white px-4 py-10 text-center text-sm text-muted-foreground">
          {view === "pending" ? "No pending requests." : "No requests yet."}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const left = daysLeft(r.created_at);
            return (
              <li key={r.id} className="rounded-2xl border border-border bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-all text-sm font-semibold text-forest-800">{r.email}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Asked {fmt(r.created_at)} · {r.source === "android_app" ? "Android app" : "website"}
                      {r.status !== "pending" && ` · ${r.status} ${fmt(r.processed_at)}`}
                    </p>
                    {r.reason && <p className="mt-2 text-sm text-forest-800">&ldquo;{r.reason}&rdquo;</p>}
                    {r.admin_note && <p className="mt-1 text-xs text-muted-foreground">Note: {r.admin_note}</p>}
                  </div>
                  {r.status === "pending" && (
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                        left <= 3 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                      )}
                    >
                      {left > 0 ? `${left} days left` : "Overdue"}
                    </span>
                  )}
                </div>

                {r.status === "pending" && open?.id !== r.id && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => start(r.id, "delete")}
                      className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                    >
                      Delete account
                    </button>
                    <button
                      type="button"
                      onClick={() => start(r.id, "reject")}
                      className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-forest-800 hover:bg-muted"
                    >
                      Reject
                    </button>
                  </div>
                )}

                {open?.id === r.id && (
                  <div className="mt-3 space-y-3 rounded-xl border border-border bg-muted/40 p-3">
                    {open.action === "delete" ? (
                      <>
                        <p className="text-sm font-semibold text-red-700">
                          Permanently delete {r.email}? This can&apos;t be undone.
                        </p>
                        <DeletionScope
                          preview={preview}
                          alsoListings={alsoListings}
                          onChange={setAlsoListings}
                        />
                      </>
                    ) : (
                      <p className="text-sm font-semibold text-forest-800">
                        Reject this request? The account stays. Say why — e.g. an unpaid booking to settle first.
                      </p>
                    )}
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={500}
                      placeholder="Note (recorded)"
                      aria-label="Note"
                      className="auth-input"
                    />
                    {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => complete(r)}
                        disabled={busy || !note.trim() || (open.action === "delete" && Boolean(preview?.onTeam))}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60",
                          open.action === "delete" ? "bg-red-600 hover:bg-red-700" : "bg-forest-600 hover:bg-forest-700"
                        )}
                      >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                        {open.action === "delete" ? "Delete permanently" : "Reject request"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen(null)}
                        className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-forest-800 hover:bg-muted"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
