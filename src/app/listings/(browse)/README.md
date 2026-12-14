# Why `/listings` lives in a route group

`loading.tsx` wraps its page **and every child segment** in a Suspense
boundary. When it sat at `src/app/listings/loading.tsx` it also wrapped
`/listings/[id]`, so the response started streaming (HTTP 200) before the
listing lookup finished. A missing listing then called `notFound()` too late:
the visitor saw the 404 page, but the status was already **200** — a soft 404
(five such URLs were in the sitemap, Dec 2026 audit).

The `(browse)` group scopes the skeleton to the `/listings` index only.
`/listings/[id]` has no Suspense above it, so `notFound()` yields a real 404.

Do not move `loading.tsx` back up. `tests/soft-404-guard.test.ts` fails if a
`loading.tsx` sits above a dynamic page that can call `notFound()`.
