import { NextResponse, type NextRequest } from "next/server";

// Legacy authentication URLs are no longer public product entry points.
// Drop their query strings so historical confirmation tokens cannot be carried forward.
export function proxy(request: NextRequest) {
  return NextResponse.redirect(new URL("/demo/analyze", request.url), 303);
}

export const config = {
  matcher: [
    "/login", "/signup", "/onboarding", "/verify-email", "/forgot-password",
    "/reset-password", "/auth/:path*", "/dashboard/:path*",
  ],
};
