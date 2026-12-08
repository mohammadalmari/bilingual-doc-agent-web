/**
 * The stand-in for the API in the browser tests: the paths the real one
 * serves, answered with recorded streams.
 *
 * It is a process of its own because the browser never calls the API; the
 * app's server does. Playwright's `page.route` only sees what the browser
 * sends, so it cannot stand in here. The app is pointed at this by
 * `API_URL`, the setting that points it at the real API, and its
 * forwarding is in every test.
 *
 * Run by Node as it is (`node e2e/fake-api.mts`, Node 22.18 or later). Keep
 * it small: a stand-in with logic of its own needs tests of its own.
 */
import { createServer, type ServerResponse } from "node:http";
import { setTimeout as wait } from "node:timers/promises";

import { documentFiles, documentSheets, spreadsheetId } from "./documents.ts";
import { conversations, recordingFor } from "./mocks.ts";

const PORT = Number(process.env.PORT ?? 8099);
// The service credential the app must send, as the real API will require
// (ticket 29).
const SERVICE_TOKEN = process.env.API_SERVICE_TOKEN;

// Between events, so the page is seen mid-stream; and before the last one
// of a stream a test wants to look at before it ends.
const GAP_MS = 20;
const HOLD_MS = 1500;

function refuse(response: ServerResponse, status: number, detail: string) {
  // Loud on purpose: a silent empty answer would hide a wrong address or a
  // question no stream was recorded for.
  console.error(`fake API: ${status} ${detail}`);
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ detail }));
}

/**
 * A document's file, as the API serves it: whole, or the one range of
 * bytes asked for (`Range: bytes=0-99`, `bytes=100-`, `bytes=-100`).
 */
function sendFile(
  response: ServerResponse,
  documentId: string,
  range: string | undefined
) {
  const bytes = documentFiles[documentId];
  if (bytes === undefined) {
    refuse(response, 404, "No document of the corpus has this id");
    return;
  }
  const headers = {
    "Content-Type":
      documentId === spreadsheetId
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/pdf",
    "Accept-Ranges": "bytes",
  };
  const asked = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!asked || (asked[1] === "" && asked[2] === "")) {
    response.writeHead(200, { ...headers, "Content-Length": bytes.length });
    response.end(bytes);
    return;
  }
  const size = bytes.length;
  const start =
    asked[1] === "" ? Math.max(0, size - Number(asked[2])) : Number(asked[1]);
  const end =
    asked[1] === "" || asked[2] === ""
      ? size - 1
      : Math.min(Number(asked[2]), size - 1);
  if (start >= size || start > end) {
    response.writeHead(416, { "Content-Range": `bytes */${size}` });
    response.end();
    return;
  }
  response.writeHead(206, {
    ...headers,
    "Content-Length": end - start + 1,
    "Content-Range": `bytes ${start}-${end}/${size}`,
  });
  response.end(bytes.subarray(start, end + 1));
}

/**
 * A sheet's rows from `first_row` to `last_row`, as the API answers them:
 * empty rows left out, 404 for a sheet with no table.
 */
function sendRows(
  response: ServerResponse,
  documentId: string,
  sheet: string,
  query: URLSearchParams
) {
  const found = documentSheets[documentId]?.[sheet];
  if (found === undefined) {
    refuse(
      response,
      404,
      "The document has no sheet of this name with a table"
    );
    return;
  }
  const first = Number(query.get("first_row"));
  const last = Number(query.get("last_row"));
  if (!(Number.isInteger(first) && first >= 1 && last >= first)) {
    refuse(response, 422, `the app passed on the rows ${query}`);
    return;
  }
  const rows = Object.entries(found.rows)
    .map(([row, values]) => ({ source_row: Number(row), values }))
    .filter(({ source_row }) => source_row >= first && source_row <= last);
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(
    JSON.stringify({
      document_id: documentId,
      sheet,
      first_row: first,
      last_row: last,
      columns: found.columns,
      rows,
      truncated: false,
    })
  );
}

/** The list of conversations, or one with its turns, as the API sends them. */
function sendConversations(
  response: ServerResponse,
  threadId: string | undefined
) {
  const timed = (turn: object, index: number) => ({
    ...turn,
    position: index + 1,
    report: null,
    asked_at: "2026-12-06T14:00:00Z",
  });
  let body: unknown;
  if (threadId === undefined) {
    body = conversations.map((each) => ({
      thread_id: each.thread_id,
      title: each.turns[0].question,
      turns: each.turns.length,
      created_at: "2026-12-06T14:00:00Z",
      updated_at: each.updated_at,
    }));
  } else {
    const found = conversations.find((each) => each.thread_id === threadId);
    if (found === undefined) {
      refuse(response, 404, "No conversation has this thread id");
      return;
    }
    body = {
      thread_id: found.thread_id,
      created_at: "2026-12-06T14:00:00Z",
      updated_at: found.updated_at,
      turns: found.turns.map(timed),
    };
  }
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }
  const file = request.url?.match(/^\/documents\/([^/?]+)\/file$/);
  const sheetRows = request.url?.match(
    /^\/documents\/([^/?]+)\/sheets\/([^/?]+)\/rows\?(.*)$/
  );
  const conversation = request.url?.match(/^\/conversations(?:\/([^/?]+))?$/);
  const asking = request.method === "POST" && request.url === "/questions";
  if (
    !asking &&
    !(request.method === "GET" && (file || sheetRows || conversation))
  ) {
    refuse(
      response,
      404,
      `nothing is served at ${request.method} ${request.url}`
    );
    return;
  }
  if (
    SERVICE_TOKEN === undefined ||
    request.headers.authorization !== `Bearer ${SERVICE_TOKEN}`
  ) {
    refuse(response, 401, "the service credential is missing or wrong");
    return;
  }
  // The app sends the API what it asks for and nothing of the visitor's. A
  // test that gives the browser a cookie fails here if that stops.
  if (request.headers.cookie !== undefined) {
    refuse(response, 400, "the visitor's cookie was forwarded");
    return;
  }
  const documentId = (file ?? sheetRows)?.[1];
  // The app passes on only an id the manifest could hold. A test of an
  // address typed by hand fails here if that stops.
  if (
    documentId !== undefined &&
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(documentId)
  ) {
    refuse(response, 400, `the app passed on the id ${documentId}`);
    return;
  }
  // The app passes on only a thread id. A test of an address typed by hand
  // fails here if that stops.
  if (
    conversation?.[1] !== undefined &&
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(conversation[1])
  ) {
    refuse(response, 400, `the app passed on the thread id ${conversation[1]}`);
    return;
  }
  if (conversation) {
    sendConversations(response, conversation[1]);
    return;
  }
  if (file) {
    sendFile(response, file[1], request.headers.range);
    return;
  }
  if (sheetRows) {
    // The app passes on only a name a workbook could give a sheet.
    const sheet = decodeURIComponent(sheetRows[2]);
    if (sheet.includes("/")) {
      refuse(response, 400, `the app passed on the sheet ${sheet}`);
      return;
    }
    sendRows(response, sheetRows[1], sheet, new URLSearchParams(sheetRows[3]));
    return;
  }

  let body = "";
  for await (const piece of request) {
    body += piece;
  }
  let question: unknown;
  let threadId: unknown;
  try {
    ({ question, thread_id: threadId } = JSON.parse(body) as {
      question?: unknown;
      thread_id?: unknown;
    });
  } catch {
    question = undefined;
  }
  const recording =
    typeof question === "string" ? recordingFor(question) : undefined;
  if (recording === undefined) {
    refuse(
      response,
      500,
      `no stream is recorded for ${JSON.stringify(question)}`
    );
    return;
  }
  // As the API does for a thread id no conversation has: a follow-up sent
  // without its conversation's id, or a new question sent with one, is
  // not answered.
  if (
    recording.kind === "stream" &&
    recording.threadId !== undefined &&
    (threadId ?? null) !== recording.threadId
  ) {
    refuse(
      response,
      404,
      `${JSON.stringify(question)} was sent with the thread id ${JSON.stringify(threadId)}`
    );
    return;
  }
  if (recording.kind === "unavailable") {
    response.writeHead(503, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ detail: "unavailable" }));
    return;
  }

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
  });
  const last = recording.events.length - 1;
  for (const [index, event] of recording.events.entries()) {
    await wait(index === last && recording.holdBeforeLast ? HOLD_MS : GAP_MS);
    if (response.destroyed) {
      return;
    }
    response.write(
      `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`
    );
  }
  response.end();
});

// Loopback unless told otherwise: the app in a container reaches this
// through the host's network, not its loopback (`playwright.config.ts`).
const HOST = process.env.FAKE_API_HOST ?? "127.0.0.1";

server.listen(PORT, HOST, () => {
  console.log(`fake API on http://${HOST}:${PORT}`);
});
