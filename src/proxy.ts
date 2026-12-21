import { NextResponse, type NextRequest } from "next/server";

/**
 * Cheap edge gate: redirects anonymous visitors away from /admin and /account.
 * This is NOT the authorisation layer — every admin page/action re-checks
 * permissions server-side via requirePermission().
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.get("tp_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/account/:path*"] };
