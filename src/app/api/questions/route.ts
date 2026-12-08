import { cookies } from "next/headers";

import { questionsAddress } from "@/lib/api";
import { serviceToken } from "@/lib/demo-login-settings";
import { parseQuestion } from "@/lib/question";
import { isSignedIn, SESSION_COOKIE } from "@/lib/session";

// A question is at most 2000 characters. Written as JSON escapes, the
// longest one is under 32 KiB; anything larger is not a question.
const MAX_BODY_BYTES = 32 * 1024;

// The API gives its model 120 seconds. A stream still open well after that
// is stuck, and is closed so it does not hold a connection for ever.
const STREAM_LIMIT_MS = 180_000;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** The body as text, or null once it is longer than `limit` bytes. */
async function readBody(
  request: Request,
  limit: number
): Promise<string | null> {
  if (request.body === null) {
    return "";
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return text + decoder.decode();
    }
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Forwards a question to the API and streams its answer back as it comes:
 * the server-sent events of the stream contract, untouched.
 *
 * Only for a signed-in session. The browser's request is not passed on.
 * The API is sent the question, the thread id of the conversation it
 * continues if any, and the service credential, and nothing else: no cookie, no header of the visitor's.
 */
export async function POST(request: Request): Promise<Response> {
  // Checked here, not only before the page: this is where the API is
  // reached, and anyone can send a request here without the page.
  if (!(await isSignedIn((await cookies()).get(SESSION_COOKIE)?.value))) {
    return refuse(401, "Sign in first.");
  }

  // Also what stops another site's form from posting here: a form cannot
  // send JSON, and a script that tries is stopped by the browser's
  // cross-origin check before the request is made.
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
    return refuse(415, "The body must be JSON.");
  }

  const body = await readBody(request, MAX_BODY_BYTES);
  if (body === null) {
    return refuse(413, "The body is too large.");
  }
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return refuse(400, "The body is not JSON.");
  }
  const asked = parseQuestion(json);
  if (asked === null) {
    return refuse(
      400,
      "A question of 1 to 2000 characters is required, and a thread id if any."
    );
  }

  const address = questionsAddress();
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
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        // How the API knows the request came through this app (ticket 29).
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        question: asked.question,
        // Only for a follow-up: without one the API starts a conversation.
        ...(asked.threadId === null ? {} : { thread_id: asked.threadId }),
      }),
      cache: "no-store",
      // The API answers here or not at all: a redirect is never followed
      // to another address.
      redirect: "error",
      // Stops the API's work when the person leaves, and at the limit.
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(STREAM_LIMIT_MS),
      ]),
    });
  } catch (error) {
    // The reason is for the log. It may name the API's address.
    console.error("The API could not be reached.", error);
    return refuse(502, "The API is not available.");
  }

  if (upstream.status === 404) {
    // The API knows no conversation by this thread id.
    await upstream.body?.cancel();
    return refuse(404, "No conversation has this thread id.");
  }

  const upstreamType = upstream.headers.get("content-type") ?? "";
  if (
    !upstream.ok ||
    upstream.body === null ||
    !upstreamType.startsWith("text/event-stream")
  ) {
    console.error(`The API answered ${upstream.status} (${upstreamType}).`);
    await upstream.body?.cancel();
    return refuse(502, "The API is not available.");
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // An answer is one person's, and is never stored or reshaped on the
      // way.
      "Cache-Control": "no-store, no-transform",
      // Tells a reverse proxy such as nginx not to hold the events back.
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
