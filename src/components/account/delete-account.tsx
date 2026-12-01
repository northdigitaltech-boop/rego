"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Trash2, TriangleAlert } from "lucide-react";

import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/components/auth/auth-context";
import { isAndroidApp } from "@/lib/installed-app";
import { accountDeletion, siteConfig } from "@/lib/site";

/* ============================================================
 * Request account deletion (phase142).
 *
 * The request is filed through request_account_deletion(), which takes
 * the identity from the session — nobody can ask for someone else's
 * account to be removed. An admin completes it from the admin dashboard
 * (Deletion requests), using the same delete route as before.
 *
 * The lists below describe what /api/admin/delete-user actually removes.
 * Keep them in step with that route.
 * ============================================================ */

type Request = {
  id: string;
  status: "pending" | "completed" | "cancelled" | "rejected";
  created_at: string;
};

const DELETED = [
  "Your login (email and password, or Google sign-in)",
  "Your profile: name, photo, phone number",
  "Business partners: your listings, rooms, packages and their photos on Rego",
];

const KEPT = [
  "Bookings you made or received — the other party and our accounts need them. Your name and email stay on those booking records.",
  "Reviews you posted and messages already sent to providers",
  "A record that you asked for deletion and when it was done",
];

export function DeleteAccount() {
  const { user, ready } = useAuth();
  const loading = !ready;
  /* The real signed-in address. A "guest" session is local only and has no
     account to delete, so it is treated as signed out. */
  const [email, setEmail] = React.useState<string | null>(null);
  const [req, setReq] = React.useState<Request | null | undefined>(undefined);
  const [reason, setReason] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    if (!isSupabaseConfigured) {
      setEmail(null);
      setReq(null);
      return;
    }
    const { data: s } = await supabase.auth.getSession();
    setEmail(s.session?.user.email ?? null);
    if (!s.session) {
      setReq(null);
      return;
    }
    const { data } = await supabase
      .from("account_deletion_requests")
      .select("id, status, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setReq((data as Request | null) ?? null);
    /* `user` is not read here, but signing in or out changes the answer, so
       it must re-run when it changes. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  React.useEffect(() => {
    if (!loading) void load();
  }, [loading, load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirm.trim().toUpperCase() !== "DELETE") {
      setError('Type DELETE to confirm.');
      return;
    }
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("request_account_deletion", {
      p_reason: reason.trim() || null,
      p_source: isAndroidApp() ? "android_app" : "web",
    });
    setBusy(false);
    if (err) {
      setError(
        /does not exist|schema cache/i.test(err.message)
          ? `Online requests aren't switched on yet. Email ${siteConfig.contactEmail} from your account's email address and we will delete it.`
          : err.message
      );
      return;
    }
    setConfirm("");
    await load();
  };

  const cancel = async () => {
    setBusy(true);
    setError("");
    const { error: err } = await supabase.rpc("cancel_account_deletion");
    setBusy(false);
    if (err) setError(err.message);
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest sm:text-3xl">Delete your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ask us to delete your Rego account and the data linked to it. We complete requests within{" "}
          {accountDeletion.completeWithinDays} days. This works the same in the Rego app and on the website.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-bold text-forest">What is deleted</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {DELETED.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-bold text-forest">What is kept</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {KEPT.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        {loading || req === undefined ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your account…
          </p>
        ) : !email ? (
          <div>
            <p className="text-sm text-forest">
              Sign in to the account you want to delete, so we know the request is really from you.
            </p>
            <Link
              href={`/signin?redirect=${encodeURIComponent("/account/delete")}`}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-forest-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-700"
            >
              Sign in to continue
            </Link>
            <p className="mt-4 text-xs text-muted-foreground">
              Can&apos;t sign in? Email{" "}
              <a href={`mailto:${siteConfig.contactEmail}`} className="font-semibold text-forest-600 underline">
                {siteConfig.contactEmail}
              </a>{" "}
              from the address on your account.
            </p>
          </div>
        ) : req ? (
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-forest">
              <CheckCircle2 className="h-5 w-5 text-forest-600" /> Deletion requested
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              We received your request on{" "}
              {new Date(req.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}{" "}
              for <b className="text-forest">{email}</b>. You can keep using Rego until it is done. Changed your
              mind? Cancel it below.
            </p>
            {error && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{error}</p>}
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border bg-white px-5 py-2.5 text-sm font-semibold text-forest hover:bg-muted disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Cancel my request
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You are asking us to delete <b>{email}</b>. Once done it can&apos;t be undone.
              </span>
            </p>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Why are you leaving? (optional)</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={1000}
                rows={3}
                className="auth-input resize-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Type DELETE to confirm</span>
              <input
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoCapitalize="characters"
                placeholder="DELETE"
                className="auth-input"
              />
            </label>
            {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy || confirm.trim().toUpperCase() !== "DELETE"}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Request account deletion
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
