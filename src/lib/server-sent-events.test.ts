import { describe, expect, it } from "vitest";

import {
  readServerSentEvents,
  type ServerSentEvent,
  ServerSentEventParser,
} from "@/lib/server-sent-events";

function parse(...pieces: string[]): ServerSentEvent[] {
  const parser = new ServerSentEventParser();
  return pieces.flatMap((piece) => parser.feed(piece));
}

function bodyOf(...pieces: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const piece of pieces) {
        controller.enqueue(piece);
      }
      controller.close();
    },
  });
}

describe("ServerSentEventParser", () => {
  it("reads an event's name and data", () => {
    const events = parse('event: token\ndata: {"text":"Hi"}\n\n');

    expect(events).toEqual([{ event: "token", data: '{"text":"Hi"}' }]);
  });

  it("reads the same events wherever the text is cut", () => {
    const text =
      'event: status\r\ndata: {"step":"searching"}\r\n\r\n' +
      'event: token\ndata: {"text":"Hi"}\n\n';
    const whole = parse(text);

    for (let cut = 1; cut < text.length; cut++) {
      expect(parse(text.slice(0, cut), text.slice(cut))).toEqual(whole);
    }
    expect(whole).toHaveLength(2);
  });

  it.each([
    ["line feeds", "event: a\ndata: 1\n\n"],
    ["carriage returns and line feeds", "event: a\r\ndata: 1\r\n\r\n"],
    ["carriage returns alone", "event: a\rdata: 1\r\rdata: 2\r\r"],
  ])("ends lines with %s", (_name, text) => {
    expect(parse(text)[0]).toEqual({ event: "a", data: "1" });
  });

  it("joins the data lines of one event with a line feed", () => {
    expect(parse("data: one\ndata: two\n\n")).toEqual([
      { event: "message", data: "one\ntwo" },
    ]);
  });

  it("skips the comments a server sends to keep the connection open", () => {
    const events = parse(": ping\n\n", "event: token\ndata: 1\n\n");

    expect(events).toEqual([{ event: "token", data: "1" }]);
  });

  it("does not give an event that has not ended yet", () => {
    expect(parse("event: token\ndata: 1\n")).toEqual([]);
  });

  it("keeps a colon and the spaces after the first inside the data", () => {
    expect(parse("data:  a: b\n\n")).toEqual([
      { event: "message", data: " a: b" },
    ]);
  });
});

describe("readServerSentEvents", () => {
  it("keeps an Arabic letter whole when its bytes arrive in two pieces", async () => {
    const bytes = new TextEncoder().encode("event: token\ndata: تسرب\n\n");
    // "ت" is two bytes. Cut between them.
    const cut = bytes.indexOf(0xd8) + 1;

    const events = [];
    for await (const event of readServerSentEvents(
      bodyOf(bytes.slice(0, cut), bytes.slice(cut))
    )) {
      events.push(event);
    }

    expect(events).toEqual([{ event: "token", data: "تسرب" }]);
  });
});
