"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  type InterfaceLanguage,
  isInterfaceLanguage,
} from "@/lib/interface-language";
import {
  isDemoCredential,
  newSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";

// The username is given back after a failure, so only the password has to
// be typed again.
export type SignInState = { failed: boolean; username: string };

// Anything longer is not the credential, and is not hashed to find out.
const MAX_FIELD_LENGTH = 256;

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.slice(0, MAX_FIELD_LENGTH + 1) : "";
}

/** The language to send the visitor on in: the one given, if it is one. */
function languageOf(value: unknown): InterfaceLanguage {
  return typeof value === "string" && isInterfaceLanguage(value) ? value : "en";
}

/**
 * Signs in with the demo credential and opens the chat. A wrong one says
 * only that it was wrong, not which half.
 *
 * Callable by anyone, like every Server Action: everything it is given is
 * checked here.
 */
export async function signIn(
  language: unknown,
  _previous: SignInState,
  formData: FormData
): Promise<SignInState> {
  const username = field(formData, "username");
  const password = field(formData, "password");
  if (
    username.length > MAX_FIELD_LENGTH ||
    password.length > MAX_FIELD_LENGTH ||
    !isDemoCredential(username, password)
  ) {
    return { failed: true, username: username.slice(0, MAX_FIELD_LENGTH) };
  }

  const token = await newSessionToken();
  if (token === null) {
    // Only when the server started without a secret, which it refuses to
    // do outside development.
    console.error("SESSION_SECRET is not set: no session can be signed.");
    return { failed: true, username };
  }
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
  redirect(`/${languageOf(language)}`);
}

/** Ends the session and goes back to the sign-in page. */
export async function signOut(language: unknown): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect(`/${languageOf(language)}/sign-in`);
}
