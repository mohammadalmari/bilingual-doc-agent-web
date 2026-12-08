import { cookies } from "next/headers";

import { conversationAddress } from "@/lib/api";
import { parseConversation } from "@/lib/conversation";
import { serviceToken } from "@/lib/demo-login-settings";
import { isSignedIn, SESSION_COOKIE } from "@/lib/session";
import { isThreadId } from "@/lib/stream-contract";

const ANSWER_LIMIT_MS = 30_000;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * One earlier conversation with its turns, fetched from the API to reopen
 * it: each question as it was asked, and its answer, sentences, citations
 * and whether it was a refusal, as the `final` event gave them.
 *
 * Only for a signed-in session. The API is sent the thread id and the
 * service credential, and nothing of the visitor's. What it answers is
 * checked, and only what the chat shows is passed on.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/conversations/[threadId]">
): Promise<Response> {
  // Checked here: the proxy leaves `/api/` alone.
  if (!(await isSignedIn((await cookies()).get(SESSION_COOKIE)?.value))) {
    return refuse(401, "Sign in first.");
  }

  const { threadId } = await context.params;
  // Only a thread id is ever put in the API's path.
  if (!isThreadId(threadId)) {
    return refuse(404, "No conversation has this thread id.");
  }

  const address = conversationAddress(threadId);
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

  if (upstream.status === 404) {
    await upstream.body?.cancel();
    return refuse(404, "No conversation has this thread id.");
  }
  if (upstream.status !== 200) {
    console.error(`The API answered ${upstream.status}.`);
    await upstream.body?.cancel();
    return refuse(502, "The API is not available.");
  }
  let conversation: ReturnType<typeof parseConversation>;
  try {
    conversation = parseConversation(await upstream.json());
  } catch {
    conversation = null;
  }
  if (conversation === null || conversation.thread_id !== threadId) {
    console.error("The API's conversation is not the shape this app reads.");
    return refuse(502, "The API is not available.");
  }

  return Response.json(conversation, {
    // Behind the demo login: never kept by a shared cache.
    headers: { "Cache-Control": "private, no-store" },
  });
}
