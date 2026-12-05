import { type NextRequest, NextResponse } from "next/server";

import { preferredLanguage } from "@/lib/interface-language";

/**
 * The bare address opens the interface in the language the browser asks
 * for. Every other page already has its language in the address.
 */
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLanguage(request.headers.get("accept-language"))}`;
  const response = NextResponse.redirect(url);
  // The answer differs by this header: a cache must not give one
  // browser's language to another.
  response.headers.set("Vary", "Accept-Language");
  return response;
}

export const config = { matcher: "/" };
