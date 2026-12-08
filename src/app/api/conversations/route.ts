import { cookies } from "next/headers";

import { conversationsAddress } from "@/lib/api";
import { parseConversationList } from "@/lib/conversation";
import { serviceToken } from "@/lib/demo-login-settings";
import { isSignedIn, SESSION_COOKIE } from "@/lib/session";

const ANSWER_LIMIT_MS = 30_000;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * The earlier conversations, latest first, fetched from the API for the
 * conversation list: each one's thread id, first question and when it was
 * last asked in.
 *
 * Only for a signed-in session. The API is sent the service credential and
 * nothing of the visitor's. What it answers is checked, and only what the
 * list shows is passed on.
 */
export async function GET(request: Request): Promise<Response> {
  // Checked here: the proxy leaves `/api/` alone.
  if (!(await isSignedIn((await cookies()).get(SESSION_COOKIE)?.value))) {
    return refuse(401, "Sign in first.");
  }

  const address = conversationsAddress();
  if (address === null) {
    console.error("API_URL is not set, or is not an http(s) address.");
    return refuse(503, "The API is not available.");
  }
  const token = serviceToken();
  if (token === null) {
    console.error("API_SERVICE_TOKEN is not set.");
    return refuse(503, "The API is not available.");
  }

  let upstream: Response;
  try {
    upstream = await fetch(address, {
      headers: {
        Accept: "application/json",
        // How the API knows the request came through this app (ticket 29).
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(ANSWER_LIMIT_MS),
      ]),
    });
  } catch (error) {
    // The reason is for the log. It may name the API's address.
    console.error("The API could not be reached.", error);
    return refuse(502, "The API is not available.");
  }

  if (upstream.status !== 200) {
    console.error(`The API answered ${upstream.status}.`);
    await upstream.body?.cancel();
    return refuse(502, "The API is not available.");
  }
  let conversations: ReturnType<typeof parseConversationList>;
  try {
    conversations = parseConversationList(await upstream.json());
  } catch {
    conversations = null;
  }
  if (conversations === null) {
    console.error("The API's conversations are not the shape this app reads.");
    return refuse(502, "The API is not available.");
  }

  return Response.json(conversations, {
    // Behind the demo login: never kept by a shared cache.
    headers: { "Cache-Control": "private, no-store" },
  });
}
