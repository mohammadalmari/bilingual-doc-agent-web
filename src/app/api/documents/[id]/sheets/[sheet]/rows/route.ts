import { cookies } from "next/headers";

import { sheetRowsAddress } from "@/lib/api";
import { serviceToken } from "@/lib/demo-login-settings";
import { isDocumentId } from "@/lib/document";
import { isSignedIn, SESSION_COOKIE } from "@/lib/session";
import { isSheetName, parseSheetRows, rowNumber } from "@/lib/sheet";

// The API reads at most 500 rows from its database: well within this.
const ANSWER_LIMIT_MS = 30_000;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * The rows a sheet citation points at, fetched from the API for the
 * citation panel: `?first_row=4&last_row=9`, both included.
 *
 * Only for a signed-in session. The API is sent the document's id, the
 * sheet's name, the range and the service credential, and nothing of the
 * visitor's. What it answers is checked, and only what the panel shows is
 * passed on.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/documents/[id]/sheets/[sheet]/rows">
): Promise<Response> {
  // Checked here: the proxy leaves `/api/` alone, and an address can be
  // typed by hand.
  if (!(await isSignedIn((await cookies()).get(SESSION_COOKIE)?.value))) {
    return refuse(401, "Sign in first.");
  }

  const { id, sheet } = await context.params;
  // Only an id and a sheet's name are ever put in the API's path.
  if (!isDocumentId(id) || !isSheetName(sheet)) {
    return refuse(404, "No sheet has this name.");
  }
  const query = new URL(request.url).searchParams;
  const firstRow = rowNumber(query.get("first_row"));
  const lastRow = rowNumber(query.get("last_row"));
  if (firstRow === null || lastRow === null || lastRow < firstRow) {
    return refuse(400, "The rows are not a range.");
  }

  const address = sheetRowsAddress(id, sheet, firstRow, lastRow);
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
    return refuse(404, "No sheet has this name.");
  }
  if (upstream.status !== 200) {
    console.error(`The API answered ${upstream.status}.`);
    await upstream.body?.cancel();
    return refuse(502, "The API is not available.");
  }
  let rows: ReturnType<typeof parseSheetRows>;
  try {
    rows = parseSheetRows(await upstream.json());
  } catch {
    rows = null;
  }
  if (rows === null) {
    console.error("The API's rows are not the shape this app reads.");
    return refuse(502, "The API is not available.");
  }

  return Response.json(rows, {
    // Behind the demo login: never kept by a shared cache.
    headers: { "Cache-Control": "private, no-store" },
  });
}
