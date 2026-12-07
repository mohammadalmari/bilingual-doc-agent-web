import { cookies } from "next/headers";

import { documentFileAddress } from "@/lib/api";
import { serviceToken } from "@/lib/demo-login-settings";
import { isDocumentId } from "@/lib/document";
import { isSignedIn, SESSION_COOKIE } from "@/lib/session";

// One range of bytes, as a PDF viewer asks for a part of a file. Anything
// else is not passed on: the whole file is sent instead.
const ONE_RANGE = /^bytes=(\d+-\d*|-\d+)$/;

// A part of a PDF is a few hundred kilobytes, and a whole one a few tens of
// megabytes. A transfer still going after this is stuck.
const TRANSFER_LIMIT_MS = 120_000;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * A PDF of the corpus, fetched from the API for the citation panel: the
 * whole file, or the one range of bytes asked for.
 *
 * Only for a signed-in session. The API is sent the document's id, the
 * range and the service credential, and nothing of the visitor's.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/documents/[id]/file">
): Promise<Response> {
  // Checked here: the proxy leaves `/api/` alone, and a document's address
  // can be typed by hand.
  if (!(await isSignedIn((await cookies()).get(SESSION_COOKIE)?.value))) {
    return refuse(401, "Sign in first.");
  }

  const { id } = await context.params;
  // Only an id is ever put in the API's path.
  if (!isDocumentId(id)) {
    return refuse(404, "No document has this id.");
  }

  const address = documentFileAddress(id);
  if (address === null) {
    console.error("API_URL is not set, or is not an http(s) address.");
    return refuse(503, "The API is not available.");
  }
  const token = serviceToken();
  if (token === null) {
    console.error("API_SERVICE_TOKEN is not set.");
    return refuse(503, "The API is not available.");
  }

  const headers: Record<string, string> = {
    Accept: "application/pdf",
    // The bytes as stored: a compressed body would not match the ranges
    // and the length the viewer is told.
    "Accept-Encoding": "identity",
    // How the API knows the request came through this app (ticket 29).
    Authorization: `Bearer ${token}`,
  };
  const range = request.headers.get("range");
  if (range !== null && ONE_RANGE.test(range.trim())) {
    headers.Range = range.trim();
  }

  let upstream: Response;
  try {
    upstream = await fetch(address, {
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(TRANSFER_LIMIT_MS),
      ]),
    });
  } catch (error) {
    // The reason is for the log. It may name the API's address.
    console.error("The API could not be reached.", error);
    return refuse(502, "The API is not available.");
  }

  if (upstream.status === 404) {
    await upstream.body?.cancel();
    return refuse(404, "No document has this id.");
  }
  if (upstream.status === 416) {
    await upstream.body?.cancel();
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": upstream.headers.get("content-range") ?? "bytes */*",
      },
    });
  }

  const upstreamType = upstream.headers.get("content-type") ?? "";
  if (
    (upstream.status !== 200 && upstream.status !== 206) ||
    upstream.body === null
  ) {
    console.error(`The API answered ${upstream.status} (${upstreamType}).`);
    await upstream.body?.cancel();
    return refuse(502, "The API is not available.");
  }
  // The panel shows PDFs. A spreadsheet's file is not sent to the browser.
  if (upstreamType.split(";")[0].trim().toLowerCase() !== "application/pdf") {
    await upstream.body.cancel();
    return refuse(404, "No PDF has this id.");
  }

  const sent = new Headers({
    "Content-Type": "application/pdf",
    // Shown, not saved. No file name: the API's is not needed here.
    "Content-Disposition": "inline",
    // Behind the demo login: never kept by a shared cache.
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value !== null) {
      sent.set(name, value);
    }
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: sent,
  });
}
