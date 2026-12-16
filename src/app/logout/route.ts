import { NextResponse } from "next/server";
import { sessionCookie } from "../../lib/auth";

export async function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set({
    ...sessionCookie(request, "", new Date(0)),
    maxAge: 0,
  });
  return response;
}
