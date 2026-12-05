import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { demoCredential, sessionSecret } from "@/lib/demo-login-settings";

/**
 * The demo login's session: a cookie holding a signed token that says
 * "signed in until". There are no accounts, so it carries nothing else.
 * Changing `SESSION_SECRET`, `DEMO_USERNAME` or `DEMO_PASSWORD` ends every
 * session.
 */

export const SESSION_COOKIE = "demo-session";

// A working day. Signing in again after it costs a few seconds.
export const SESSION_SECONDS = 8 * 60 * 60;

const SUBJECT = "demo";

/**
 * The key sessions are signed with: the secret, bound to the credential.
 * After a leak, changing the password ends the sessions signed in with
 * it, and the token carries nothing a stolen cookie could reveal about
 * the password.
 */
function key(): Uint8Array | null {
  const secret = sessionSecret();
  const credential = demoCredential();
  if (secret === null || credential === null) {
    return null;
  }
  return new Uint8Array(
    createHmac("sha256", secret)
      .update(`${credential.username}\0${credential.password}`)
      .digest()
  );
}

/** Equal strings, in time that does not depend on where they differ. */
function sameText(a: string, b: string): boolean {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Whether the username and password are the demo credential. */
export function isDemoCredential(username: string, password: string): boolean {
  const credential = demoCredential();
  if (credential === null) {
    return false;
  }
  // Both are compared every time, so the answer takes as long whichever
  // one is wrong.
  const usernameMatches = sameText(username, credential.username);
  const passwordMatches = sameText(password, credential.password);
  return usernameMatches && passwordMatches;
}

/** A new session token, or null when there is no secret to sign it. */
export async function newSessionToken(): Promise<string | null> {
  const signingKey = key();
  if (signingKey === null) {
    return null;
  }
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(SUBJECT)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(signingKey);
}

/** Whether a cookie's value is a session that is signed and unexpired. */
export async function isSignedIn(token: string | undefined): Promise<boolean> {
  const signingKey = key();
  if (!token || signingKey === null) {
    return false;
  }
  try {
    await jwtVerify(token, signingKey, {
      algorithms: ["HS256"],
      subject: SUBJECT,
    });
    return true;
  } catch {
    return false;
  }
}

/** The options the session cookie is set with. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    // Over plain http in development, the browser would drop it.
    secure: process.env.NODE_ENV !== "development",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}
