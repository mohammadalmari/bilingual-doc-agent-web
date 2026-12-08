import "server-only";

/**
 * Where the API is. Only the server knows: the browser talks to this app,
 * and this app forwards (ADR 5). `server-only` makes importing this file
 * from a client component a build error.
 *
 * Read on each request, not when the module loads, so one build serves any
 * environment.
 *
 * Each address is null when `API_URL` is missing or is not an http(s)
 * address.
 */
function apiAddress(path: string): URL | null {
  const configured = process.env.API_URL;
  if (!configured) {
    return null;
  }
  let base: URL;
  try {
    // The trailing slash keeps a path in API_URL: without it, resolving
    // "questions" against "http://host/api" would drop "/api".
    base = new URL(configured.endsWith("/") ? configured : `${configured}/`);
  } catch {
    return null;
  }
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    return null;
  }
  return new URL(path, base);
}

export function questionsAddress(): URL | null {
  return apiAddress("questions");
}

/**
 * The original file of a document. `documentId` must already have passed
 * `isDocumentId`: it is encoded here, but only an id is ever put in a path.
 */
export function documentFileAddress(documentId: string): URL | null {
  return apiAddress(`documents/${encodeURIComponent(documentId)}/file`);
}

/**
 * The rows of a sheet locator. `documentId` must have passed `isDocumentId`
 * and `sheet` `isSheetName`: each is encoded here as one path segment.
 */
export function sheetRowsAddress(
  documentId: string,
  sheet: string,
  firstRow: number,
  lastRow: number
): URL | null {
  const address = apiAddress(
    `documents/${encodeURIComponent(documentId)}/sheets/${encodeURIComponent(sheet)}/rows`
  );
  address?.searchParams.set("first_row", String(firstRow));
  address?.searchParams.set("last_row", String(lastRow));
  return address;
}

/** The list of conversations, latest first. */
export function conversationsAddress(): URL | null {
  return apiAddress("conversations");
}

/**
 * One conversation. `threadId` must already have passed `isThreadId`: it is
 * encoded here, but only a thread id is ever put in a path.
 */
export function conversationAddress(threadId: string): URL | null {
  return apiAddress(`conversations/${encodeURIComponent(threadId)}`);
}
