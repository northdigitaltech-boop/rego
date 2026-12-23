"use client";

import * as React from "react";
import { Loader2, Plus, Trash2, TriangleAlert, ShieldCheck, RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { OAUTH_PROVIDERS, normalizeDomainInput, type OAuthProviderId } from "@/lib/email-policy";

/* ============================================================
 * Super Admin → Authentication & Security  (phase141)
 *
 * Everything on this screen reads and writes real rows:
 *   auth_email_domains      trusted / blocked domains
 *   auth_security_settings  registrations, allow-list, provider buttons
 *   auth_rejections         refused sign-ups (domain + masked address only)
 *   auth_security_audit     who changed what, written by a DB trigger
 *   auth_unsupported_accounts()  existing accounts outside the policy
 *
 * RLS limits all of it to admins, so this component is a view of the
 * policy, not the thing enforcing it.
 *
 * WHAT IS NOT HERE, ON PURPOSE
 *   Email confirmation, OTP expiry, send-rate limits, the captcha secret,
 *   provider client secrets and the Before-User-Created hook live in the
 *   Supabase dashboard and cannot be changed from the browser without a
 *   management token. A switch here that only pretended to change them
 *   would be worse than none, so they are listed as a checklist instead.
 * ============================================================ */

type DomainRow = { domain: string; list: "trusted" | "blocked"; note: string | null; created_at: string };
type Settings = { registrations_enabled: boolean; enforce_allowlist: boolean; oauth_providers: string[] };
type Rejection = { id: number; created_at: string; email_domain: string | null; email_masked: string | null; provider: string | null; reason: string; source: string };
type Audit = { id: number; at: string; actor_email: string | null; action: string; detail: unknown };
type Unsupported = { user_id: string; email: string; email_domain: string | null; reason: string; created_at: string; last_sign_in_at: string | null };

const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

type View = "domains" | "settings" | "rejections" | "accounts" | "audit" | "checklist";

export function AdminAuthSecurity() {
  const [view, setView] = React.useState<View>("domains");
  const [loading, setLoading] = React.useState(true);
  const [missing, setMissing] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [ok, setOk] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const [domains, setDomains] = React.useState<DomainRow[]>([]);
  const [settings, setSettings] = React.useState<Settings | null>(null);
  const [rejections, setRejections] = React.useState<Rejection[]>([]);
  const [audit, setAudit] = React.useState<Audit[]>([]);
  const [accounts, setAccounts] = React.useState<Unsupported[] | null>(null);

  const [newDomain, setNewDomain] = React.useState("");
  const [newList, setNewList] = React.useState<"trusted" | "blocked">("trusted");
  const [newNote, setNewNote] = React.useState("");
  const [filter, setFilter] = React.useState("");

  const load = React.useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setMissing(true);
      return;
    }
    setLoading(true);
    setErr("");
    const [d, s, r, a] = await Promise.all([
      supabase.from("auth_email_domains").select("domain, list, note, created_at").order("domain"),
      supabase.from("auth_security_settings").select("registrations_enabled, enforce_allowlist, oauth_providers").maybeSingle(),
      supabase.from("auth_rejections").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("auth_security_audit").select("id, at, actor_email, action, detail").order("at", { ascending: false }).limit(100),
    ]);
    if (d.error) {
      /* 42P01 / PGRST205 = the table is not there: the migration has not run. */
      setMissing(/does not exist|schema cache|PGRST205|42P01/i.test(`${d.error.code} ${d.error.message}`));
      setErr(d.error.message);
      setLoading(false);
      return;
    }
    setMissing(false);
    setDomains((d.data ?? []) as DomainRow[]);
    setSettings((s.data as Settings | null) ?? null);
    setRejections((r.data ?? []) as Rejection[]);
    setAudit((a.data ?? []) as Audit[]);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const loadAccounts = React.useCallback(async () => {
    setBusy(true);
    setErr("");
    const { data, error } = await supabase.rpc("auth_unsupported_accounts");
    setBusy(false);
    if (error) return setErr(error.message);
    setAccounts((data ?? []) as Unsupported[]);
  }, []);

  const flash = (m: string) => {
    setOk(m);
    window.setTimeout(() => setOk(""), 3500);
  };

  const addDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const domain = normalizeDomainInput(newDomain);
    if (!DOMAIN_RE.test(domain)) return setErr("Enter a domain like example.com (no @, no spaces).");
    const existing = domains.find((x) => x.domain === domain);
    if (existing && existing.list === newList) return setErr(`${domain} is already on the ${newList} list.`);
    if (existing && !window.confirm(`${domain} is currently ${existing.list}. Move it to ${newList}?`)) return;
    setBusy(true);
    const { error } = await supabase
      .from("auth_email_domains")
      .upsert({ domain, list: newList, note: newNote.trim() || null }, { onConflict: "domain" });
    setBusy(false);
    if (error) return setErr(error.message);
    setNewDomain("");
    setNewNote("");
    flash(`${domain} is now ${newList}.`);
    load();
  };

  const removeDomain = async (row: DomainRow) => {
    const consequence =
      row.list === "trusted"
        ? settings?.enforce_allowlist
          ? "New sign-ups and email changes to this domain will be refused. Existing accounts are not affected."
          : "It can still register while “Only trusted domains may register” is off."
        : settings?.enforce_allowlist
          ? "It will no longer be treated as disposable. It still cannot register unless it is on the trusted list."
          : "People with an address on this domain will be able to register.";
    if (!window.confirm(`Remove ${row.domain} from the ${row.list} list?\n\n${consequence}`)) return;
    setBusy(true);
    const { error } = await supabase.from("auth_email_domains").delete().eq("domain", row.domain);
    setBusy(false);
    if (error) return setErr(error.message);
    flash(`${row.domain} removed.`);
    load();
  };

  const saveSettings = async (patch: Partial<Settings>, confirmText?: string) => {
    if (!settings) return;
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setErr("");
    const { error } = await supabase
      .from("auth_security_settings")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", true);
    setBusy(false);
    if (error) return setErr(error.message);
    setSettings({ ...settings, ...patch });
    flash("Saved.");
    load();
  };

  const toggleProvider = (id: OAuthProviderId) => {
    if (!settings) return;
    const on = settings.oauth_providers.includes(id);
    const next = on ? settings.oauth_providers.filter((p) => p !== id) : [...settings.oauth_providers, id];
    const label = OAUTH_PROVIDERS.find((p) => p.id === id)?.label ?? id;
    saveSettings(
      { oauth_providers: next },
      on
        ? undefined
        : `Show "Continue with ${label}" on the sign-in page?\n\n${label} must already be switched on and configured in Supabase → Authentication → Providers, or the button will show an error.`
    );
  };

  /* ---------------- derived ---------------- */
  const trusted = domains.filter((d) => d.list === "trusted");
  const blocked = domains.filter((d) => d.list === "blocked");
  const f = filter.trim().toLowerCase();
  const shown = (rows: DomainRow[]) => (f ? rows.filter((r) => r.domain.includes(f)) : rows);

  const topRejected = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rejections) {
      const k = r.email_domain ?? "(none)";
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [rejections]);

  const downloadAccounts = () => {
    if (!accounts?.length) return;
    const esc = (v: string | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      "email,domain,reason,created_at,last_sign_in_at",
      ...accounts.map((a) => [a.email, a.email_domain, a.reason, a.created_at, a.last_sign_in_at].map(esc).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "accounts-outside-email-policy.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  /* ---------------- render ---------------- */
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading authentication settings…
      </div>
    );
  }

  if (missing) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert className="h-4 w-4" /> Not set up yet
        </p>
        <p className="mt-2">
          Run <code className="rounded bg-white px-1.5 py-0.5">supabase/phase141-trusted-email-domains.sql</code> in
          Supabase → SQL Editor, then reload this page. Until then temporary addresses are refused
          in the browser only.
        </p>
        {err && <p className="mt-2 text-xs opacity-80">{err}</p>}
      </div>
    );
  }

  const tabs: { id: View; label: string; count?: number }[] = [
    { id: "domains", label: "Domains", count: domains.length },
    { id: "settings", label: "Sign-in settings" },
    { id: "rejections", label: "Rejected attempts", count: rejections.length },
    { id: "accounts", label: "Existing accounts" },
    { id: "audit", label: "Change log", count: audit.length },
    { id: "checklist", label: "Supabase checklist" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-forest-800">
            <ShieldCheck className="h-5 w-5 text-forest-600" /> Authentication &amp; Security
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {settings?.enforce_allowlist
              ? "Only addresses on a trusted domain can register or become an account's email."
              : "Any genuine email address can register, company addresses included. Blocked domains are refused."}{" "}
            This covers the form, social sign-in and invitations, and is enforced in the database.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-muted"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {settings && (settings.enforce_allowlist || !settings.registrations_enabled) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {!settings.registrations_enabled && <p>New registrations are closed. Nobody can create an account.</p>}
          {settings.enforce_allowlist && (
            <p>
              Company addresses such as info@hotel.com are being refused. To allow them, switch off “Only trusted
              domains may register” under Sign-in settings.
            </p>
          )}
        </div>
      )}

      {err && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {err}
        </div>
      )}
      {ok && (
        <div role="status" className="rounded-xl border border-forest-200 bg-forest-50 px-4 py-3 text-sm font-medium text-forest-700">
          {ok}
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setView(t.id);
              if (t.id === "accounts" && accounts === null) loadAccounts();
            }}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors",
              view === t.id ? "border-forest-600 bg-forest-600 text-white" : "border-border bg-white text-forest-800 hover:bg-muted"
            )}
          >
            {t.label}
            {typeof t.count === "number" && <span className="ml-1.5 opacity-70">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* ---------------- Domains ---------------- */}
      {view === "domains" && (
        <div className="space-y-5">
          <form onSubmit={addDomain} className="rounded-2xl border border-border bg-white p-4">
            <p className="text-sm font-semibold text-forest-800">Add a domain</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto]">
              <input
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="company.com"
                autoCapitalize="none"
                spellCheck={false}
                aria-label="Domain"
                className="rounded-lg border border-border px-3 py-2.5 text-sm text-forest-800 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/25"
              />
              <select
                value={newList}
                onChange={(e) => setNewList(e.target.value as "trusted" | "blocked")}
                aria-label="List"
                className="rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-forest-800"
              >
                <option value="trusted">Trusted (may register)</option>
                <option value="blocked">Blocked (disposable)</option>
              </select>
              <input
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Note (optional) — e.g. partner hotel group"
                maxLength={200}
                aria-label="Note"
                className="rounded-lg border border-border px-3 py-2.5 text-sm text-forest-800 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/25"
              />
              <button
                type="submit"
                disabled={busy || !newDomain.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-forest-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Matching is exact: approving <b>company.com</b> does not approve <b>mail.company.com</b> or{" "}
              <b>company.com.fake.net</b>. A blocked domain is refused even if it is also trusted.
            </p>
          </form>

          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search domains…"
            aria-label="Search domains"
            className="w-full rounded-lg border border-border px-3 py-2.5 text-sm text-forest-800 sm:max-w-xs"
          />

          <div className="grid gap-5 lg:grid-cols-2">
            {([
              ["Trusted domains", trusted, "trusted"],
              ["Blocked / disposable domains", blocked, "blocked"],
            ] as const).map(([title, rows, kind]) => (
              <div key={kind} className="rounded-2xl border border-border bg-white">
                <p className="border-b border-border px-4 py-3 text-sm font-semibold text-forest-800">
                  {title} <span className="font-normal text-muted-foreground">({rows.length})</span>
                </p>
                <ul className="max-h-[26rem] divide-y divide-border overflow-y-auto">
                  {shown(rows).length === 0 && (
                    <li className="px-4 py-6 text-sm text-muted-foreground">Nothing here.</li>
                  )}
                  {shown(rows).map((r) => (
                    <li key={r.domain} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-forest-800">{r.domain}</p>
                        {r.note && <p className="truncate text-xs text-muted-foreground">{r.note}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDomain(r)}
                        disabled={busy}
                        aria-label={`Remove ${r.domain}`}
                        className="shrink-0 rounded-lg p-2.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- Settings ---------------- */}
      {view === "settings" && settings && (
        <div className="space-y-4">
          <Toggle
            label="Allow new registrations"
            help="Off closes sign-up for everyone, including social sign-in and invitations. Existing users can still sign in."
            checked={settings.registrations_enabled}
            disabled={busy}
            onChange={(v) =>
              saveSettings(
                { registrations_enabled: v },
                v ? undefined : "Close registration? Nobody will be able to create an account until you switch this back on."
              )
            }
          />
          <Toggle
            label="Only trusted domains may register"
            help="Off (recommended): any genuine domain may register, blocked ones are refused. On: only domains on the trusted list, so company addresses are refused until you add each one."
            checked={settings.enforce_allowlist}
            disabled={busy}
            onChange={(v) =>
              saveSettings(
                { enforce_allowlist: v },
                v ? "Allow only trusted domains? Hotels and companies using their own email domain will not be able to register until you add each one." : undefined
              )
            }
          />
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-sm font-semibold text-forest-800">Social sign-in buttons</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Controls which buttons the sign-in page shows. Each provider also needs its client ID and secret
              in Supabase → Authentication → Providers. The same email rules apply to new accounts
              created through them.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {OAUTH_PROVIDERS.map((p) => {
                const on = settings.oauth_providers.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-semibold",
                      on ? "border-forest-600 bg-forest-50 text-forest-800" : "border-border bg-white text-forest-800"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={busy}
                      onChange={() => toggleProvider(p.id)}
                      className="h-4 w-4 accent-forest-600"
                    />
                    {p.label}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Rejections ---------------- */}
      {view === "rejections" && (
        <div className="space-y-5">
          <p className="text-xs text-muted-foreground">
            Latest {rejections.length} refused sign-ups. Recorded by the Before-User-Created hook; full addresses
            are never stored. If this stays empty while people report being refused, the hook is not enabled —
            see the Supabase checklist.
          </p>
          {topRejected.length > 0 && (
            <div className="rounded-2xl border border-border bg-white p-4">
              <p className="text-sm font-semibold text-forest-800">Most refused domains</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {topRejected.map(([d, n]) => (
                  <li key={d} className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-forest-800">
                    {d} <span className="text-muted-foreground">× {n}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Table
            head={["When", "Address", "Domain", "Reason", "Via"]}
            empty="No refused sign-ups recorded."
            rows={rejections.map((r) => [
              fmt(r.created_at),
              r.email_masked ?? "—",
              r.email_domain ?? "—",
              r.reason,
              `${r.provider ?? "email"} · ${r.source}`,
            ])}
          />
        </div>
      )}

      {/* ---------------- Existing accounts ---------------- */}
      {view === "accounts" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-xs text-muted-foreground">
              Accounts whose email would be refused under the current rules. Nothing has been changed,
              suspended or deleted — this is for your review.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={loadAccounts}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-muted disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Run report
              </button>
              <button
                type="button"
                onClick={downloadAccounts}
                disabled={!accounts?.length}
                className="rounded-lg bg-forest-600 px-3 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-50"
              >
                Download CSV
              </button>
            </div>
          </div>
          {accounts !== null && (
            <Table
              head={["Email", "Domain", "Reason", "Created", "Last sign-in"]}
              empty="Every existing account is allowed under the current rules."
              rows={accounts.map((a) => [a.email, a.email_domain ?? "—", a.reason, fmt(a.created_at), fmt(a.last_sign_in_at)])}
            />
          )}
        </div>
      )}

      {/* ---------------- Audit ---------------- */}
      {view === "audit" && (
        <Table
          head={["When", "Admin", "Change", "Detail"]}
          empty="No changes recorded yet."
          rows={audit.map((a) => [fmt(a.at), a.actor_email ?? "system / SQL editor", a.action, a.detail ? JSON.stringify(a.detail) : "—"])}
        />
      )}

      {/* ---------------- Checklist ---------------- */}
      {view === "checklist" && (
        <div className="rounded-2xl border border-border bg-white p-5 text-sm text-forest-800">
          <p className="font-semibold">Set these once in the Supabase dashboard</p>
          <p className="mt-1 text-xs text-muted-foreground">
            They cannot be changed from this page, and this page cannot read whether they are set.
          </p>
          <ol className="mt-3 list-decimal space-y-2.5 pl-5">
            <li>
              <b>Authentication → Hooks → Before User Created</b>: enable, type Postgres, function{" "}
              <code className="rounded bg-muted px-1.5 py-0.5">public.hook_before_user_created</code>. This gives
              refused sign-ups the exact message and fills the “Rejected attempts” log. Without it the database
              triggers still refuse the account, but with a generic error.
            </li>
            <li>
              <b>Authentication → Sign In / Providers → Email</b>: “Confirm email” ON, so an account is inactive
              until the address is verified. Set the email OTP / link expiry here too.
            </li>
            <li>
              <b>Authentication → Providers</b>: for each social button enabled on this page, add that
              provider&apos;s client ID and secret and its callback URL.
            </li>
            <li>
              <b>Authentication → Rate Limits</b>: sign-up, sign-in, OTP and email-send limits.
            </li>
            <li>
              <b>Authentication → Attack Protection</b>: Cloudflare Turnstile secret (the site key is already in
              the app), and leaked-password protection if your plan includes it.
            </li>
            <li>
              <b>Authentication → URL Configuration</b>: the site URL and redirect URLs for rego.services.
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}

function Toggle({
  label,
  help,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  help: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-white p-4">
      <div>
        <p className="text-sm font-semibold text-forest-800">{label}</p>
        <p className="mt-1 text-xs text-muted-foreground">{help}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60",
          checked ? "bg-forest-600" : "bg-gray-300"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]",
            checked ? "left-[22px]" : "left-0.5"
          )}
        />
      </button>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: string[][]; empty: string }) {
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-border bg-white px-4 py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="max-w-[22rem] break-words px-4 py-2.5 text-forest-800">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
