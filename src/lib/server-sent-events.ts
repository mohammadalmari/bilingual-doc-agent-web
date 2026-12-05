/**
 * Reading server-sent events from a `fetch` response. The browser's own
 * `EventSource` can only send a GET, and a question is a POST.
 */

export type ServerSentEvent = { event: string; data: string };

/**
 * Turns the text of a stream into events, however the text is cut into
 * pieces: a piece may end in the middle of a line, or between the two
 * characters of a line ending.
 */
export class ServerSentEventParser {
  private buffer = "";
  private event = "";
  private data: string[] = [];

  /** The events that `text` completes. */
  feed(text: string): ServerSentEvent[] {
    this.buffer += text;
    const events: ServerSentEvent[] = [];
    for (;;) {
      const ending = /\r\n|\n|\r/.exec(this.buffer);
      if (ending === null) {
        break;
      }
      // A carriage return at the very end may be the first half of "\r\n".
      // Wait for the next piece before deciding.
      if (ending[0] === "\r" && ending.index === this.buffer.length - 1) {
        break;
      }
      const line = this.buffer.slice(0, ending.index);
      this.buffer = this.buffer.slice(ending.index + ending[0].length);
      const complete = this.readLine(line);
      if (complete !== null) {
        events.push(complete);
      }
    }
    return events;
  }

  private readLine(line: string): ServerSentEvent | null {
    // A blank line ends an event.
    if (line === "") {
      const complete =
        this.data.length > 0
          ? { event: this.event || "message", data: this.data.join("\n") }
          : null;
      this.event = "";
      this.data = [];
      return complete;
    }
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) {
      value = value.slice(1);
    }
    if (field === "event") {
      this.event = value;
    } else if (field === "data") {
      this.data.push(value);
    }
    // Any other field is not ours. So is a comment, a line that starts
    // with the colon: servers send those to keep the connection open.
    return null;
  }
}

/** The events of a response body, as they arrive. */
export async function* readServerSentEvents(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<ServerSentEvent> {
  const reader = body.getReader();
  // `stream: true` keeps a character whose bytes are split across two
  // pieces together, which Arabic text makes common.
  const decoder = new TextDecoder();
  const parser = new ServerSentEventParser();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        return;
      }
      yield* parser.feed(decoder.decode(value, { stream: true }));
    }
  } finally {
    // Reached on an early exit too: stop the download, don't just drop it.
    await reader.cancel().catch(() => undefined);
  }
}
