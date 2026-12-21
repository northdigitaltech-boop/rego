import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock,
  UserRound,
} from "lucide-react";

import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { StoryMarkdown } from "@/components/safarnama/story-markdown";
import { PostCard } from "@/components/blog/post-card";
import { ShareButtons } from "@/components/blog/share-buttons";
import { Comments, LikeButton } from "@/components/blog/engagement";
import { BreadcrumbJsonLd, ArticleJsonLd } from "@/components/seo/json-ld";
import { buildMetadata } from "@/lib/seo";
import {
  CATEGORY_LABEL,
  formatPostDate,
  getAllPublishedPosts,
  getPostBySlug,
  getRelatedPosts,
  readingTime,
} from "@/lib/blog";
import { blogTripLinks } from "@/lib/blog-trip-links";
import { getLandingPagesForBlog } from "@/lib/landing-pages-data";
import { landingPath } from "@/lib/landing-pages";
import { absoluteUrl } from "@/lib/site";
import { photo } from "@/lib/utils";
import { canonicalTargetSlug, resolveBlogCanonical } from "@/lib/blog-canonical";

/* ============================================================
 * Article page.
 *
 * The body is MARKDOWN rendered by StoryMarkdown — the same
 * renderer traveller stories use. It builds React elements and
 * never parses HTML, so an article cannot introduce a script
 * tag, an iframe or an event handler no matter what is stored.
 *
 * Everything a reader or a crawler needs is server-rendered.
 * The only client component on the page is the share buttons,
 * which genuinely need the browser.
 * ============================================================ */

export const revalidate = 300;

/* ISR NEEDS THIS TO EXIST.
   `revalidate` alone does nothing on a dynamic route: without
   generateStaticParams, Next.js renders the page on every single request
   (measured in the Dec 2026 audit: 1.0–2.5 s to first byte). Returning an
   array — even an empty one — makes each page render once and then be
   served from cache until the revalidate window passes. Published articles
   are built ahead of time; one published later is built on its first visit. */
export async function generateStaticParams() {
  const posts = await getAllPublishedPosts().catch(() => []);
  return posts.filter((p) => p.slug).map((p) => ({ slug: p.slug }));
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return { title: "Article not found", robots: { index: false, follow: false } };
  }

  const description =
    post.meta_description?.trim() ||
    post.excerpt?.trim() ||
    `${post.title} — from the Rego Blog & News.`;

  /* An admin-typed canonical is used only if it resolves (lib/blog-canonical).
     The second lookup runs only when the value points at ANOTHER article. */
  const target = canonicalTargetSlug(post.canonical_url, post.slug);
  const targetExists = target ? Boolean(await getPostBySlug(target).catch(() => null)) : false;
  const canonical = resolveBlogCanonical(post, (s) => s === target && targetExists);

  return buildMetadata({
    title: post.seo_title?.trim() || post.title,
    description,
    path: canonical,
    image: post.og_image_url || post.featured_image_url,
    imageAlt: post.image_alt || post.title,
    type: "article",
    publishedTime: post.published_at ?? undefined,
    modifiedTime: post.updated_at,
  });
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  /* RLS already hides drafts and future-scheduled posts, so "not visible" and
     "does not exist" arrive here identically — and both should be a real 404
     rather than an empty page returning 200. */
  if (!post) notFound();

  const [related, tripLinks, mainPages] = await Promise.all([
    getRelatedPosts(post, 3),
    blogTripLinks(post),
    /* Keyword pages that are the main page for what this article is about
       (Admin → Keyword Pages → "Blog posts on the same keyword"). */
    getLandingPagesForBlog(post.slug),
  ]);
  const mins = readingTime(post.content);
  const date = formatPostDate(post.published_at ?? post.created_at);
  /* A visible "Updated" date when the article really changed after it was
     published — more than a day later, so the save that publishes it does
     not count. Readers and answer engines both weigh how current a travel
     page is; the date was already in the Article markup but not on the page,
     and markup should describe what the page shows. */
  const publishedMs = Date.parse(post.published_at ?? post.created_at);
  const updatedMs = Date.parse(post.updated_at);
  const updated =
    Number.isFinite(publishedMs) &&
    Number.isFinite(updatedMs) &&
    updatedMs - publishedMs > 86_400_000
      ? formatPostDate(post.updated_at)
      : "";
  const url = absoluteUrl(`/blog-news/${post.slug}`);
  const categoryLabel = CATEGORY_LABEL[post.category] ?? post.category;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Blog & News", path: "/blog-news" },
          { name: post.title, path: `/blog-news/${post.slug}` },
        ]}
      />
      <ArticleJsonLd
        headline={post.title}
        description={post.meta_description || post.excerpt}
        image={post.og_image_url || post.featured_image_url}
        path={`/blog-news/${post.slug}`}
        publishedAt={post.published_at}
        modifiedAt={post.updated_at}
        authorName={post.author_name}
        section={categoryLabel}
        tags={post.tags}
      />

      <Navbar />
      <main className="min-h-screen">
        <article>
          {/* ---- Header ---- */}
          <header className="border-b border-border bg-muted/40">
            <div className="container-px py-8 sm:py-12">
              {/* One content column for the whole article. The header used to
                  be left-aligned while the image and body were centred, which
                  looked fine on mobile (everything is full width) and clearly
                  broken on a desktop screen. */}
              <nav
                aria-label="Breadcrumb"
                className="mx-auto flex max-w-3xl flex-wrap items-center gap-1 text-sm text-muted-foreground"
              >
                <Link href="/" className="hover:text-forest">Home</Link>
                <ChevronRight className="h-3.5 w-3.5" />
                <Link href="/blog-news" className="hover:text-forest">Blog &amp; News</Link>
                <ChevronRight className="h-3.5 w-3.5" />
                {/* The article itself, as in the BreadcrumbJsonLd above. This
                    showed the category, so the visible trail and the marked-up
                    one disagreed; the category is the pill just below. */}
                <span aria-current="page" className="line-clamp-1 text-forest">
                  {post.title}
                </span>
              </nav>

              <div className="mx-auto mt-4 max-w-3xl">
                <Link
                  href={`/blog-news?category=${post.category}`}
                  className="inline-block rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-forest-600 hover:bg-forest-100"
                >
                  {categoryLabel}
                </Link>

                {/* The only h1 on the page. */}
                <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight text-forest sm:text-4xl">
                  {post.title}
                </h1>

                {post.excerpt?.trim() && (
                  <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
                    {post.excerpt}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {post.author_name && (
                    <span className="flex items-center gap-1.5">
                      <UserRound className="h-4 w-4" /> {post.author_name}
                    </span>
                  )}
                  {date && (
                    <time
                      dateTime={post.published_at ?? post.created_at}
                      className="flex items-center gap-1.5"
                    >
                      <CalendarDays className="h-4 w-4" /> {date}
                    </time>
                  )}
                  {updated && (
                    <span>
                      Updated <time dateTime={post.updated_at}>{updated}</time>
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4" /> {mins} min read
                  </span>
                </div>
              </div>
            </div>
          </header>

          {/* ---- Featured image ---- */}
          {post.featured_image_url && (
            <div className="container-px pt-8">
              <figure className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo(post.featured_image_url)}
                  /* Falls back to the title rather than an empty alt — this is
                     content, not decoration. */
                  alt={post.image_alt || post.title}
                  className="h-auto w-full object-cover"
                />
                {post.image_alt && (
                  <figcaption className="bg-muted/50 px-4 py-2 text-center text-xs text-muted-foreground">
                    {post.image_alt}
                  </figcaption>
                )}
              </figure>
            </div>
          )}

          {/* ---- Body ---- */}
          <div className="container-px py-10">
            <div className="mx-auto max-w-3xl">
              {/* ---- The main page for this topic ----
                  Where a keyword page targets the same search as this
                  article, the article points to it — first thing in the
                  body, so both a reader and a search engine learn which of
                  the two is the page to book from. */}
              {mainPages.length > 0 && (
                <aside className="mb-8 rounded-2xl border border-gold/40 bg-gold/10 p-4">
                  <p className="text-sm font-semibold text-forest">
                    Looking to book?{" "}
                    {mainPages.map((p, i) => (
                      <span key={p.slug}>
                        {i > 0 && " · "}
                        <Link
                          href={landingPath(p)}
                          className="underline underline-offset-2 hover:text-gold"
                        >
                          {p.name}: {p.short_line ? lowerFirst(p.short_line) : "compare and book on REGO"}
                        </Link>
                      </span>
                    ))}
                  </p>
                </aside>
              )}
              {/* trusted: articles are written by REGO's own editors in the
                  admin, so links between our pages are followed. Without it
                  every internal link in every article carried rel="nofollow"
                  (40 of them in the Dec 2026 audit) — telling search engines
                  not to count our own links to our own pages. Traveller
                  stories (Safarnama) are visitor-written and stay nofollow. */}
              <StoryMarkdown
                text={post.content}
                paragraphClassName="text-base leading-relaxed text-foreground"
                trusted
              />

              {/* ---- Plan your trip ----
                  Links from the article to the pages that can take a booking
                  for what it is about. Every href is checked to resolve —
                  see lib/blog-trip-links.ts. */}
              {tripLinks.length > 0 && (
                <aside
                  aria-labelledby="plan-trip"
                  className="mt-10 rounded-2xl border border-border bg-muted/40 p-5"
                >
                  <h2 id="plan-trip" className="font-display text-lg font-bold text-forest">
                    Plan your trip
                  </h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {tripLinks.map((l) => (
                      <li key={l.href}>
                        <Link
                          href={l.href}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-forest hover:border-forest-600 hover:bg-forest-50"
                        >
                          {l.label}
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </aside>
              )}

              {post.tags.length > 0 && (
                <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-border pt-5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Tags
                  </span>
                  {post.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
                <div className="flex flex-wrap items-center gap-4">
                  <LikeButton postId={post.id} />
                  <ShareButtons url={url} title={post.title} />
                </div>
                <Link
                  href="/blog-news"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-forest transition-colors hover:border-forest-600 hover:bg-forest-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Blog &amp; News
                </Link>
              </div>
            </div>
          </div>
        </article>

        {/* ---- Comments ----
            Below the article and outside <article>, so the discussion is not
            part of the piece itself in the document outline. */}
        <section className="container-px pb-12">
          <div className="border-t border-border pt-10">
            <Comments postId={post.id} />
          </div>
        </section>

        {/* ---- Related ---- */}
        {related.length > 0 && (
          <section className="border-t border-border bg-muted/30">
            <div className="container-px py-12">
              <h2 className="font-display text-2xl font-bold text-forest">
                More from Rego
              </h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

/** "Compare travel companies" → "compare travel companies", mid-sentence. */
function lowerFirst(s: string): string {
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}
