import { NextResponse } from "next/server";
import {
  checkPassword,
  createSession,
  hasAdminPassword,
  sessionCookie,
} from "../../../lib/auth";

function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/admin";
  if (!value.startsWith("/") || value.startsWith("//")) return "/admin";
  return value;
}

export async function POST(request: Request) {
  if (!hasAdminPassword()) {
    return new NextResponse("закрыто: задай ADMIN_PASSWORD", { status: 503 });
  }

  const form = await request.formData();
  const password = form.get("password");
  const next = safeNext(form.get("next"));

  if (typeof password !== "string" || !checkPassword(password)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", next);
    url.searchParams.set("error", "1");
    return NextResponse.redirect(url, 303);
  }

  const session = createSession();
  if (!session) {
    return new NextResponse("закрыто: задай ADMIN_PASSWORD", { status: 503 });
  }

  const response = NextResponse.redirect(new URL(next, request.url), 303);
  response.cookies.set(
    sessionCookie(request, session.value, session.expiresAt),
  );
  return response;
}
