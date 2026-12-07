import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

// Static assets served from apps/web/public: image files at its root or under
// /icons/. API paths never qualify. Any new public folder must be added here,
// otherwise its files require a session.
const ROOT_ASSET = /^\/[^/]+\.(svg|png|jpe?g|gif|webp|ico)$/i;
const ICON_ASSET = /^\/icons\/[^/]+\.(svg|png|jpe?g|webp)$/i;

function isStaticAsset(pathname: string): boolean {
  if (pathname.startsWith("/api/")) return false;
  return ROOT_ASSET.test(pathname) || ICON_ASSET.test(pathname);
}

// AUT-002 Route Protection
// AUT-003 Access Bypass List
// AUT-006 Dotted Paths Require Authentication
export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Bypass: login page, auth API, internal API, Next.js internals, static assets
  if (
    pathname === "/login" ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/internal/") ||
    pathname.startsWith("/_next") ||
    isStaticAsset(pathname)
  ) {
    return NextResponse.next();
  }

  // Unauthenticated
  if (!req.auth) {
    // API routes return 401 JSON
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Page routes redirect to /login
    const loginUrl = new URL("/login", req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
