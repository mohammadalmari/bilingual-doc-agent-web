import { type NextRequest, NextResponse } from "next/server";

import {
  type InterfaceLanguage,
  isInterfaceLanguage,
  preferredLanguage,
} from "@/lib/interface-language";
import { isSignedIn, SESSION_COOKIE } from "@/lib/session";

function redirectTo(request: NextRequest, pathname: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

/**
 * Before any page: the bare address opens the interface in the language
 * the browser asks for, and every page but the sign-in page needs the demo
 * login. A visitor without a session is sent to sign in, in the page's
 * language; one with a session is not shown the sign-in page again.
 *
 * `/api/questions` is not matched: it checks the session itself, and
 * answers a refusal rather than a page.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const browserLanguage = () =>
    preferredLanguage(request.headers.get("accept-language"));

  if (pathname === "/") {
    const response = redirectTo(request, `/${browserLanguage()}`);
    // The answer differs by this header: a cache must not give one
    // browser's language to another.
    response.headers.set("Vary", "Accept-Language");
    return response;
  }

  const first = pathname.split("/")[1];
  const language: InterfaceLanguage = isInterfaceLanguage(first)
    ? first
    : browserLanguage();
  const signInPage = `/${language}/sign-in`;
  const signedIn = await isSignedIn(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === signInPage) {
    return signedIn ? redirectTo(request, `/${language}`) : NextResponse.next();
  }
  if (!signedIn) {
    return redirectTo(request, signInPage);
  }
  return NextResponse.next();
}

export const config = {
  // Every page. Not the app's own files, which hold nothing of the demo's,
  // and not the API route, which refuses on its own.
  matcher: ["/((?!api/|_next/static/|_next/image/|favicon\\.ico$).*)"],
};
