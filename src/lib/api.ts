import "server-only";

/**
 * Where the API is. Only the server knows: the browser talks to this app,
 * and this app forwards (ADR 5). `server-only` makes importing this file
 * from a client component a build error.
 *
 * Read on each request, not when the module loads, so one build serves any
 * environment.
 *
 * Null when `API_URL` is missing or is not an http(s) address.
 */
export function questionsAddress(): URL | null {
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
  return new URL("questions", base);
}
