import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ADMIN_COOKIE,
  checkBasicAuth,
  checkSession,
  createSession,
  hasAdminPassword,
  sessionCookie,
} from "./lib/auth";

export function proxy(request: NextRequest) {
  if (!hasAdminPassword()) {
    return NextResponse.next();
  }

  const session = checkSession(request.cookies.get(ADMIN_COOKIE)?.value);
  const authorized =
    session.ok || checkBasicAuth(request.headers.get("authorization"));

  if (!authorized) {
    if (request.method === "GET") {
      const url = new URL("/login", request.url);
      url.searchParams.set(
        "next",
        request.nextUrl.pathname + request.nextUrl.search,
      );
      return NextResponse.redirect(url);
    }
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const response = NextResponse.next();
  if (session.ok && session.renew) {
    const fresh = createSession();
    if (fresh) {
      response.cookies.set(
        sessionCookie(request, fresh.value, fresh.expiresAt),
      );
    }
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
