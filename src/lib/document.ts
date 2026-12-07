/**
 * Documents as the browser addresses them: through this app, never the API
 * (ADR 5).
 */

// The API's own rule for a manifest id (`app/ingestion/manifest.py`):
// lower-case letters and digits in runs joined by single hyphens.
const DOCUMENT_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DOCUMENT_ID_MAX_LENGTH = 100;

/** Whether `value` could be a document's manifest id. */
export function isDocumentId(value: string): boolean {
  return value.length <= DOCUMENT_ID_MAX_LENGTH && DOCUMENT_ID.test(value);
}

/** Where the browser fetches a document's file: this app's own route. */
export function documentFileUrl(documentId: string): string {
  return `/api/documents/${encodeURIComponent(documentId)}/file`;
}

/**
 * The whole file's length from a range's `Content-Range`
 * (`bytes 0-65535/2269844`), or null when it does not say.
 */
export function totalLength(contentRange: string | null): number | null {
  const total = contentRange?.match(/^bytes \d+-\d+\/(\d+)$/)?.[1];
  return total === undefined ? null : Number(total);
}
