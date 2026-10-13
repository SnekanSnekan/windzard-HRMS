import { NextResponse } from "next/server";
import { isDemoMode } from "./lib/demo";

export function middleware(request) {
  let token = request.cookies.get("token")?.value;
  const { pathname } = request.nextUrl;
  const publicRoute = pathname === "/login" || pathname === "/register";

  // Demo mode (src/lib/demo.js): no login; the login page goes straight to the dashboard
  if (isDemoMode) {
    return publicRoute ? NextResponse.redirect(new URL("/dashboard", request.url)) : NextResponse.next();
  }
  // if the token is not present & if it is not a public route, redirect to login

  if (!token && !publicRoute) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // if the token is present & if it is a public route, redirect to the dashboard
  if (token && publicRoute) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // "/" is the public marketing page; the dashboard lives at /dashboard
  matcher: ["/login", "/register", "/dashboard"],
};
