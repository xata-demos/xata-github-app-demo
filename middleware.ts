import { NextResponse, type NextRequest } from "next/server";

const DEMO_USER_COOKIE = "demo_user";

export function middleware(request: NextRequest) {
  const hasDemoUser = Boolean(request.cookies.get(DEMO_USER_COOKIE)?.value);
  if (hasDemoUser) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/kb/:path*",
    "/access/:path*",
    "/admin/:path*",
    "/public/:path*",
    "/internal/:path*",
    "/leadership/:path*",
    "/generated/:path*",
  ],
};
