"use client";

import * as React from "react";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";

import { ImageUpload } from "@/components/ui/image-upload";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { feedAllListings } from "@/lib/home-feed";
import type { Listing } from "@/lib/data";
import {
  DEFAULT_SECTIONS,
  SECTION_DEFS,
  SECTION_KEYS,
  decideLandingIndex,
  exactListingCount,
  landingContentChars,
  landingDescription,
  landingH1,
  landingPath,
  landingTitle,
  normalizeLandingSlug,
  rowToLandingPage,
  seoChecklist,
  slugProblem,
  type LandingFaq,
  type LandingKind,
  type LandingPage,
  type LandingSection,
} from "@/lib/landing-pages";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/lib/site";

const SITE_HOST = siteConfig.url.replace(/^https?:\/\//, "");

/* ============================================================
 * Admin → Keyword Pages (supabase/phase143).
 *
 * One row is one page on the website. Creating a row creates the page;
 * nothing has to be added to the code. The form below is every field
 * the template reads.
 *
 * Writes go straight to the table. Row-level security lets only an
 * admin insert, update or delete, so this screen has no powers the
 * database has not granted.
 * ============================================================ */

type Draft = Omit<LandingPage, "id" | "created_at" | "updated_at" | "filter_places" | "fallback_places" | "related_slugs" | "blog_slugs"> & {
  id: string | null;
  /** Comma-separated in the form; arrays in the database. */
  filter_places: string;
  fallback_places: string;
  related_slugs: string;
  blog_slugs: string;
};

const EMPTY: Draft = {
  id: null,
  slug: "",
  kind: "destination",
  name: "",
  h1: null,
  keyword: "",
  short_line: null,
  seo_title: null,
  meta_description: null,
  hero_image: null,
  hero_alt: null,
  hero_credit: null,
  hero_credit_url: null,
  intro: null,
  article: null,
  faq: [],
  filter_places: "",
  fallback_places: "",
  sections: DEFAULT_SECTIONS,
  related_slugs: "",
  blog_slugs: "",
  status: "draft",
  robots_index: true,
  monthly_searches: null,
  sort_order: 0,
};

const list = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

const toDraft = (p: LandingPage): Draft => ({
  ...p,
  filter_places: p.filter_places.join(", "),
  fallback_places: p.fallback_places.join(", "),
  related_slugs: p.related_slugs.join(", "),
  blog_slugs: p.blog_slugs.join(", "),
});

/** The draft as the page the public template would receive. */
const toPage = (d: Draft): LandingPage => ({
  ...d,
  slug: normalizeLandingSlug(d.slug),
  id: d.id ?? "",
  created_at: null,
  updated_at: null,
  faq: d.faq.filter((f) => f.q.trim() && f.a.trim()),
  filter_places: list(d.filter_places),
  fallback_places: list(d.fallback_places),
  related_slugs: list(d.related_slugs).map(normalizeLandingSlug),
  blog_slugs: list(d.blog_slugs).map(normalizeLandingSlug),
});

/** Slug clean-up that does not fight the keyboard: a trailing hyphen is
 *  kept while typing ("attabad-" on the way to "attabad-lake") and removed
 *  on save. */
const typingSlug = (raw: string) =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 80);

const nil = (s: string | null | undefined) => {
  const t = (s ?? "").trim();
  return t ? t : null;
};

export function AdminLandingPages() {
  const [rows, setRows] = React.useState<LandingPage[] | null>(null);
  const [listings, setListings] = React.useState<Listing[] | null>(null);
  const [missing, setMissing] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState("");

  const load = React.useCallback(async () => {
    if (!isSupabaseConfigured) return setRows([]);
    setErr("");
    const { data, error } = await supabase
      .from("landing_pages")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .limit(2000);
    if (error) {
      setMissing(/does not exist|schema cache|PGRST205|42P01/i.test(`${error.code} ${error.message}`));
      setErr(error.message);
      setRows([]);
      return;
    }
    setMissing(false);
    setRows(((data ?? []) as Record<string, unknown>[]).map(rowToLandingPage));
  }, []);

  React.useEffect(() => {
    void load();
    /* Listings are only needed to tell the admin how many a page matches. */
    feedAllListings()
      .then(setListings)
      .catch(() => setListings([]));
  }, [load]);

  const decisionFor = React.useCallback(
    (p: LandingPage) =>
      decideLandingIndex({
        status: p.status,
        robotsIndex: p.robots_index,
        exactListings: listings ? exactListingCount(p, listings) : 0,
        contentChars: landingContentChars(p),
      }),
    [listings]
  );

  const revalidate = async (slugs: string[], blogSlugs: string[]) => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      await fetch("/api/admin/landing-revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slugs, blogSlugs }),
      });
    } catch {
      /* The page still refreshes by itself within ten minutes. */
    }
  };

  const save = async () => {
    if (!draft) return;
    setErr("");
    setSaved("");
    const page = toPage(draft);
    const problem =
      slugProblem(page.kind, page.slug) ||
      (page.name.trim().length < 2 ? "Enter the page name." : null) ||
      (page.keyword.trim().length < 2 ? "Enter the keyword this page targets." : null) ||
      (rows?.some((r) => r.slug === page.slug && r.id !== draft.id)
        ? `Another page already uses the slug "${page.slug}".`
        : null);
    if (problem) return setErr(problem);

    const payload = {
      slug: page.slug,
      kind: page.kind,
      name: page.name.trim(),
      h1: nil(page.h1),
      keyword: page.keyword.trim().toLowerCase(),
      short_line: nil(page.short_line),
      seo_title: nil(page.seo_title),
      meta_description: nil(page.meta_description),
      hero_image: nil(page.hero_image),
      hero_alt: nil(page.hero_alt),
      hero_credit: nil(page.hero_credit),
      hero_credit_url: nil(page.hero_credit_url),
      intro: nil(page.intro),
      article: nil(page.article),
      faq: page.faq,
      filter_places: page.filter_places,
      fallback_places: page.fallback_places,
      sections: page.sections,
      related_slugs: page.related_slugs,
      blog_slugs: page.blog_slugs,
      status: page.status,
      robots_index: page.robots_index,
      monthly_searches: page.monthly_searches,
      sort_order: page.sort_order,
    };

    setBusy(true);
    try {
      const before = rows?.find((r) => r.id === draft.id);
      const write = (body: Record<string, unknown>) =>
        draft.id
          ? supabase.from("landing_pages").update(body).eq("id", draft.id).select().single()
          : supabase.from("landing_pages").insert(body).select().single();
      let res = await write(payload);
      /* The photo-credit columns arrive with phase146. Until that file has
         been run, save everything else rather than failing the whole save. */
      let creditSkipped = false;
      if (res.error && /hero_credit/i.test(res.error.message)) {
        const { hero_credit: _c, hero_credit_url: _u, ...rest } = payload;
        void _c;
        void _u;
        res = await write(rest);
        creditSkipped = true;
      }
      if (res.error) throw res.error;
      const row = rowToLandingPage(res.data as Record<string, unknown>);
      await revalidate(
        [row.slug, ...(before && before.slug !== row.slug ? [before.slug] : [])],
        [...row.blog_slugs, ...(before?.blog_slugs ?? [])]
      );
      setDraft(toDraft(row));
      setSaved(
        (row.status === "published"
          ? "Saved. The page is updated on the website."
          : "Saved as a draft. It is not on the website until you publish it.") +
          (creditSkipped
            ? " The photo credit was not saved: run supabase/phase146-landing-photos.sql first."
            : "")
      );
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    if (!window.confirm(`Delete the page "${draft.name}"? Its address will stop working. This cannot be undone.`)) return;
    setBusy(true);
    setErr("");
    try {
      const { error } = await supabase.from("landing_pages").delete().eq("id", draft.id);
      if (error) throw error;
      await revalidate([draft.slug], list(draft.blog_slugs));
      setDraft(null);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not delete.");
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
          Run <code className="rounded bg-white px-1.5 py-0.5">supabase/phase143-landing-pages.sql</code> in
          Supabase → SQL Editor, then reload this tab.
        </p>
      </div>
    );
  }

  /* ---------------- Editor ---------------- */
  if (draft) {
    const page = toPage(draft);
    const decision = decisionFor(page);
    const checks = seoChecklist(page);
    const own = listings ? exactListingCount(page, listings) : null;
    const title = landingTitle(page);
    const desc = landingDescription(page);
    const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
      setSaved("");
      setDraft((d) => (d ? { ...d, [k]: v } : d));
    };
    const slugIssue = draft.slug ? slugProblem(draft.kind, page.slug) : null;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setErr("");
              setSaved("");
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-600 hover:text-forest"
          >
            <ArrowLeft className="h-4 w-4" /> All keyword pages
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {draft.id && draft.status === "published" && (
              <a
                href={landingPath(page)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-muted"
              >
                <ExternalLink className="h-4 w-4" /> View page
              </a>
            )}
            {draft.id && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </button>
          </div>
        </div>

        {err && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {err}
          </p>
        )}
        {saved && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
            {saved}
          </p>
        )}

        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            {/* ---- Page ---- */}
            <Card title="Page">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Type">
                  <select
                    value={draft.kind}
                    onChange={(e) => set("kind", e.target.value as LandingKind)}
                    className={input}
                  >
                    <option value="destination">Destination — /destinations/…</option>
                    <option value="page">Service or topic page — /…</option>
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    value={draft.status}
                    onChange={(e) => set("status", e.target.value as Draft["status"])}
                    className={input}
                  >
                    <option value="draft">Draft (not on the website)</option>
                    <option value="published">Published</option>
                  </select>
                </Field>
                <Field label="Page name" hint='Shown in the H1, e.g. "Attabad Lake, Hunza"'>
                  <input
                    value={draft.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setSaved("");
                      setDraft((d) =>
                        d
                          ? {
                              ...d,
                              name,
                              /* A new page gets its slug from its name until
                                 someone types a slug of their own. */
                              slug: !d.id && d.slug === normalizeLandingSlug(d.name) ? normalizeLandingSlug(name) : d.slug,
                            }
                          : d
                      );
                    }}
                    className={input}
                  />
                </Field>
                <Field label="Keyword" hint="The search this page should rank for">
                  <input value={draft.keyword} onChange={(e) => set("keyword", e.target.value)} className={input} placeholder="attabad lake" />
                </Field>
                <Field
                  label="URL slug"
                  hint={`Address: ${draft.kind === "destination" ? "/destinations/" : "/"}${draft.slug || "…"}`}
                  error={slugIssue}
                >
                  <input
                    value={draft.slug}
                    onChange={(e) => set("slug", typingSlug(e.target.value))}
                    className={input}
                    placeholder="attabad-lake"
                  />
                </Field>
                <Field label="Short line" hint="Under the name on the card and in the hero">
                  <input value={draft.short_line ?? ""} onChange={(e) => set("short_line", e.target.value)} className={input} maxLength={160} />
                </Field>
                <Field label="H1 (optional)" hint={`Leave empty for: ${landingH1({ ...page, h1: null })}`}>
                  <input value={draft.h1 ?? ""} onChange={(e) => set("h1", e.target.value)} className={input} maxLength={160} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Order" hint="Lower shows first">
                    <input
                      type="number"
                      value={draft.sort_order}
                      onChange={(e) => set("sort_order", Number(e.target.value) || 0)}
                      className={input}
                    />
                  </Field>
                  <Field label="Searches / month" hint="From your keyword list">
                    <input
                      type="number"
                      min={0}
                      value={draft.monthly_searches ?? ""}
                      onChange={(e) => set("monthly_searches", e.target.value === "" ? null : Math.max(0, Number(e.target.value) || 0))}
                      className={input}
                    />
                  </Field>
                </div>
              </div>
            </Card>

            {/* ---- Search result ---- */}
            <Card title="Search result">
              <Field label="SEO title" hint={`${title.length} characters — keep it under 60, keyword first`}>
                <input value={draft.seo_title ?? ""} onChange={(e) => set("seo_title", e.target.value)} className={input} placeholder={landingTitle({ ...page, seo_title: null })} maxLength={120} />
              </Field>
              <Field label="Meta description" hint={`${desc.length} characters — aim for 140 to 160`}>
                <textarea value={draft.meta_description ?? ""} onChange={(e) => set("meta_description", e.target.value)} rows={3} className={input} maxLength={320} />
              </Field>
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <p className="truncate text-base text-[#1a0dab]">{title}</p>
                <p className="text-xs text-emerald-800">{SITE_HOST}{landingPath(page)}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{desc}</p>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-forest-800">
                <input type="checkbox" checked={draft.robots_index} onChange={(e) => set("robots_index", e.target.checked)} />
                Allow search engines to index this page
              </label>
            </Card>

            {/* ---- Hero ---- */}
            <Card title="Hero photo">
              <p className="text-sm text-muted-foreground">
                A real photograph of the place that REGO has the right to use. No AI-generated or stock images.
              </p>
              <ImageUpload
                value={draft.hero_image ?? ""}
                onChange={(url) => {
                  /* A different photo has a different author. Clearing the
                     credit here means the old photographer is never left
                     credited under somebody else's picture. */
                  setSaved("");
                  setDraft((d) =>
                    d ? { ...d, hero_image: url || null, hero_credit: null, hero_credit_url: null } : d
                  );
                }}
                folder="destinations"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Photo credit"
                  hint="Required for Creative Commons photos: author and licence, shown on the page. Leave empty for REGO's own photos."
                >
                  <input
                    value={draft.hero_credit ?? ""}
                    onChange={(e) => set("hero_credit", e.target.value)}
                    className={input}
                    maxLength={300}
                    placeholder="Photo: Name, CC BY-SA 4.0, via Wikimedia Commons"
                  />
                </Field>
                <Field label="Photo source link" hint="The page the photo came from">
                  <input
                    value={draft.hero_credit_url ?? ""}
                    onChange={(e) => set("hero_credit_url", e.target.value)}
                    className={input}
                    maxLength={1000}
                    placeholder="https://commons.wikimedia.org/wiki/File:…"
                  />
                </Field>
              </div>
              <Field label="Alt text" hint="Describe the photo, with the keyword in it">
                <input value={draft.hero_alt ?? ""} onChange={(e) => set("hero_alt", e.target.value)} className={input} maxLength={300} placeholder={`e.g. ${page.name || "Attabad Lake"} seen from the road`} />
              </Field>
            </Card>

            {/* ---- Listings ---- */}
            <Card title="Listings on this page">
              <Field
                label="Places to match"
                hint="Comma-separated. A listing appears when its location or title contains one of these. Leave empty for all of Gilgit-Baltistan."
              >
                <input value={draft.filter_places} onChange={(e) => set("filter_places", e.target.value)} className={input} placeholder="attabad" />
              </Field>
              <Field
                label="If nothing matches, show listings from"
                hint="Comma-separated nearby places. The page says clearly that these are from there."
              >
                <input value={draft.fallback_places} onChange={(e) => set("fallback_places", e.target.value)} className={input} placeholder="hunza" />
              </Field>
              <div>
                <p className="mb-1.5 text-sm font-semibold text-forest-800">Sections, in this order</p>
                <div className="flex flex-wrap gap-2">
                  {draft.sections.map((k, i) => (
                    <span key={k} className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-white">
                      {i + 1}. {SECTION_DEFS[k].label}
                      <button
                        type="button"
                        aria-label={`Remove ${SECTION_DEFS[k].label}`}
                        onClick={() => set("sections", draft.sections.filter((x) => x !== k))}
                        className="-mr-1 rounded-full p-0.5 hover:bg-white/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  {SECTION_KEYS.filter((k) => !draft.sections.includes(k)).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => set("sections", [...draft.sections, k] as LandingSection[])}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-3 py-1 text-xs font-semibold text-forest-800 hover:bg-muted"
                    >
                      <Plus className="h-3 w-3" /> {SECTION_DEFS[k].label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {own === null
                  ? "Counting listings…"
                  : `${own} listing${own === 1 ? "" : "s"} on REGO match this place right now.`}
              </p>
            </Card>

            {/* ---- Content ---- */}
            <Card title="Intro and guide article">
              <Field label="Intro" hint="2–3 lines, with the keyword in the first sentence. Shown above the listings.">
                <textarea value={draft.intro ?? ""} onChange={(e) => set("intro", e.target.value)} rows={4} className={input} maxLength={2000} />
              </Field>
              <Field
                label="Guide article"
                hint="Shown below the listings. Formatting: “## Heading” for H2, “### Heading” for H3, “- item” for bullets, **bold**, and links like [REGO map](/map) or [Skardu](/destinations/skardu)."
              >
                <textarea value={draft.article ?? ""} onChange={(e) => set("article", e.target.value)} rows={18} className={cn(input, "font-mono text-[13px]")} />
              </Field>
            </Card>

            {/* ---- FAQ ---- */}
            <Card title="FAQ (4–6 questions)">
              <FaqEditor value={draft.faq} onChange={(faq) => set("faq", faq)} />
            </Card>

            {/* ---- Links ---- */}
            <Card title="Links">
              <Field label="Related destinations" hint="Slugs, comma-separated, shown first at the bottom of the page. Leave empty to choose automatically.">
                <input value={draft.related_slugs} onChange={(e) => set("related_slugs", e.target.value)} className={input} placeholder="skardu, shigar" />
              </Field>
              <Field label="Blog posts on the same keyword" hint="Blog slugs, comma-separated. Each of those articles will link to this page as the main page.">
                <input value={draft.blog_slugs} onChange={(e) => set("blog_slugs", e.target.value)} className={input} placeholder="skardu-tour-packages" />
              </Field>
            </Card>
          </div>

          {/* ---- Side: checks ---- */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div
              className={cn(
                "rounded-2xl border p-4 text-sm",
                decision.index ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"
              )}
            >
              <p className="font-semibold">{decision.index ? "Will be indexed" : "Not indexed yet"}</p>
              <p className="mt-1">{decision.reason}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold text-forest-800">On-page SEO</p>
              <ul className="mt-2 space-y-1.5">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-start gap-2 text-sm">
                    {c.ok ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <span className={c.ok ? "text-muted-foreground" : "text-foreground"}>{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  /* ---------------- List ---------------- */
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-forest-800">
            <FileText className="h-5 w-5 text-gold" /> Keyword pages
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            One page per search keyword. Each shows REGO&apos;s listings for the place, then your guide article and FAQ.
            Create a page here and it is live at its address — no code change.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-muted"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setErr("");
              setSaved("");
              setDraft({ ...EMPTY, sort_order: (rows?.reduce((m, r) => Math.max(m, r.sort_order), 0) ?? 0) + 10 });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700"
          >
            <Plus className="h-4 w-4" /> New page
          </button>
        </div>
      </div>

      {err && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {err}
        </p>
      )}

      {rows === null ? (
        <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No keyword pages yet. Press “New page” to create the first one.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Page</th>
                <th className="px-3 py-2.5">Keyword</th>
                <th className="px-3 py-2.5 text-right">Searches</th>
                <th className="px-3 py-2.5 text-right">Listings</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const d = decisionFor(r);
                return (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-forest-800">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{landingPath(r)}</p>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{r.keyword}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {r.monthly_searches != null ? r.monthly_searches.toLocaleString("en-US") : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {listings ? exactListingCount(r, listings) : "…"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        title={d.reason}
                        className={cn(
                          "inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
                          r.status === "draft"
                            ? "bg-muted text-muted-foreground"
                            : d.index
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                        )}
                      >
                        {r.status === "draft" ? "Draft" : d.index ? "Live · indexed" : "Live · needs content"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setErr("");
                          setSaved("");
                          setDraft(toDraft(r));
                        }}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-forest-800 hover:bg-muted"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

const input =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-forest-600 focus:ring-2 focus:ring-forest-600/20";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h3 className="font-display text-base font-semibold text-forest-800">{title}</h3>
      {children}
    </section>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-forest-800">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
      ) : null}
    </label>
  );
}

function FaqEditor({ value, onChange }: { value: LandingFaq[]; onChange: (v: LandingFaq[]) => void }) {
  const update = (i: number, patch: Partial<LandingFaq>) =>
    onChange(value.map((f, n) => (n === i ? { ...f, ...patch } : f)));

  return (
    <div className="space-y-3">
      {value.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No questions yet. Questions and answers appear on the page and in Google&apos;s FAQ markup.
        </p>
      )}
      {value.map((f, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Question {i + 1}</span>
            <button
              type="button"
              onClick={() => onChange(value.filter((_, n) => n !== i))}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
          <input value={f.q} onChange={(e) => update(i, { q: e.target.value })} className={input} placeholder="Question" />
          <textarea value={f.a} onChange={(e) => update(i, { a: e.target.value })} rows={3} className={input} placeholder="Answer" />
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...value, { q: "", a: "" }])}
        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-muted"
      >
        <Plus className="h-4 w-4" /> Add question
      </button>
    </div>
  );
}
