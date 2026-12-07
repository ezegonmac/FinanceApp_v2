# Design

## Context

`apps/web/middleware.ts` returns early (no session check) when
`pathname.includes(".")`. Next.js parses an id such as `1.0` as a valid path
segment, so protected API routes and dynamic pages are reachable unauthenticated.
The matcher already excludes `/_next/static`, `/_next/image` and `/favicon.ico`.

`apps/web/public` contains only root-level `.svg` files and an `icons/` folder
with `.png` and `.jpeg` files.

## Approach

Replace the `includes(".")` condition with a helper `isStaticAsset(pathname)`:

- Return false when the path starts with `/api/`.
- Return true when the path matches `^/[^/]+\.(svg|png|jpe?g|gif|webp|ico)$`
  (a file at the root of `public`).
- Return true when the path matches `^/icons/[^/]+\.(png|jpe?g|svg|webp)$`.
- Return false otherwise.

Why this shape, compared with a plain extension check:

- A plain extension allowlist would still skip authentication for a dynamic page
  such as `/accounts/1.svg`. Restricting to root files and `/icons/` means no
  dynamic route can match, because the app has no root-level dynamic segment.
- The extension list is explicit, so an id like `1.0` never matches.

Adding a new public folder later requires adding its prefix to the helper. This
fails closed (new files need a login) and is called out in a code comment.

## Scope boundaries

- Only `apps/web/middleware.ts` changes.
- The other bypass entries and the 401 and redirect behavior are unchanged.
- No change to the matcher.

## Risks / notes

- If a static asset exists in a place the helper does not cover, it will redirect
  to `/login` for an unauthenticated user. Check the login page and the app
  shell after the change.
- Path normalization (for example encoded dots such as `%2e`) is handled by
  Next.js before the middleware sees the pathname. The tasks include a manual
  check of `1%2e0`.
