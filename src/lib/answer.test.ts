import { describe, expect, it } from "vitest";

import {
  type Answer,
  applyEvent,
  endStream,
  noAnswerYet,
  turnAnswer,
} from "@/lib/answer";
import type { AnswerEvent, Citation } from "@/lib/stream-contract";

function citation(handle: string, page: number): Citation {
  return {
    handle,
    document_id: "annual-report-2023",
    document_title: { en: "Annual Report 2023", ar: null },
    locator: { type: "page", page, page_label: null },
    snippet: "",
  };
}

function after(...events: AnswerEvent[]): Answer {
  return events.reduce(applyEvent, noAnswerYet);
}

const token = (text: string): AnswerEvent => ({
  event: "token",
  data: { text },
});

const p1 = citation("P1", 4);
const p2 = citation("P2", 7);

describe("applyEvent", () => {
  it("joins the tokens into the text so far", () => {
    const answer = after(token("Leakage"), token(" fell."));

    expect(answer).toEqual({
      phase: "streaming",
      step: null,
      parts: [{ type: "text", text: "Leakage fell." }],
    });
  });

  it("puts a citation after the text it arrived after", () => {
    const answer = after(
      token("Leakage fell."),
      { event: "citation", data: p1 },
      token(" The network grew.")
    );

    expect(answer).toMatchObject({
      parts: [
        { type: "text", text: "Leakage fell." },
        { type: "citation", citation: p1 },
        { type: "text", text: " The network grew." },
      ],
    });
  });

  it("keeps the latest step", () => {
    const answer = after(
      { event: "status", data: { step: "searching" } },
      { event: "status", data: { step: "answering" } }
    );

    expect(answer).toMatchObject({ phase: "streaming", step: "answering" });
  });

  it("replaces what was streamed with the final answer", () => {
    const answer = after(
      token("Leakage fell."),
      { event: "citation", data: p1 },
      token(" Leakage will reach zero."),
      {
        event: "final",
        data: {
          refusal: false,
          answer: "Leakage fell.",
          sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
          citations: [p1],
          usage: null,
          thread_id: null,
          report: null,
        },
      }
    );

    expect(answer).toEqual({
      phase: "final",
      report: null,
      parts: [
        { type: "text", text: "Leakage fell." },
        { type: "citation", citation: p1 },
      ],
    });
  });

  it("puts each final sentence's citations after that sentence", () => {
    const answer = after({
      event: "final",
      data: {
        refusal: false,
        answer: "Leakage fell. The network grew.",
        sentences: [
          { text: "Leakage fell.", handles: ["P1", "P2"] },
          { text: "The network grew.", handles: ["P2"] },
        ],
        citations: [p1, p2],
        usage: null,
        thread_id: null,
        report: null,
      },
    });

    expect(answer).toEqual({
      phase: "final",
      report: null,
      parts: [
        { type: "text", text: "Leakage fell." },
        { type: "citation", citation: p1 },
        { type: "citation", citation: p2 },
        { type: "text", text: " The network grew." },
        { type: "citation", citation: p2 },
      ],
    });
  });

  it("replaces a streamed report with the final report's sections", () => {
    const answer = after(
      token("## Leakage\n\nLeakage fell."),
      { event: "citation", data: p1 },
      token("\n\nLeakage will reach zero."),
      {
        event: "final",
        data: {
          refusal: false,
          answer: "## Leakage\n\nLeakage fell.",
          sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
          citations: [p1],
          usage: null,
          thread_id: null,
          report: {
            sections: [
              {
                heading: "Leakage",
                paragraphs: [{ text: "Leakage fell.", handles: ["P1"] }],
              },
            ],
          },
        },
      }
    );

    expect(answer).toMatchObject({
      phase: "final",
      report: [
        {
          heading: "Leakage",
          paragraphs: [{ text: "Leakage fell.", citations: [p1] }],
        },
      ],
    });
  });

  it("makes no chip for a handle the final citations do not have", () => {
    const answer = after({
      event: "final",
      data: {
        refusal: false,
        answer: "Leakage fell.",
        sentences: [{ text: "Leakage fell.", handles: ["P9"] }],
        citations: [p1],
        usage: null,
        thread_id: null,
        report: null,
      },
    });

    expect(answer).toEqual({
      phase: "final",
      report: null,
      parts: [{ type: "text", text: "Leakage fell." }],
    });
  });

  it("shows a final answer that has no sentences as its text", () => {
    const answer = after({
      event: "final",
      data: {
        refusal: false,
        answer: "No answer.",
        sentences: [],
        citations: [],
        usage: null,
        thread_id: null,
        report: null,
      },
    });

    expect(answer).toEqual({
      phase: "final",
      report: null,
      parts: [{ type: "text", text: "No answer." }],
    });
  });

  it("replaces what was streamed, chips and all, with a refusal", () => {
    const answer = after(
      token("Leakage will reach zero."),
      { event: "citation", data: p1 },
      {
        event: "final",
        data: {
          refusal: true,
          answer: "The documents do not contain an answer to this question.",
          sentences: [],
          citations: [],
          usage: null,
          thread_id: null,
          report: null,
        },
      }
    );

    expect(answer).toEqual({
      phase: "refusal",
      message: "The documents do not contain an answer to this question.",
    });
  });

  it("drops what was streamed when an error arrives", () => {
    const answer = after(
      token("Leakage fell"),
      { event: "citation", data: p1 },
      { event: "error", data: { message: "Something went wrong." } }
    );

    expect(answer).toEqual({
      phase: "error",
      message: "Something went wrong.",
    });
  });

  it.each([
    [
      "final",
      after({
        event: "final",
        data: {
          refusal: false,
          answer: "Done.",
          sentences: [],
          citations: [],
          usage: null,
          thread_id: null,
          report: null,
        },
      }),
    ],
    [
      "a refusal",
      after({
        event: "final",
        data: {
          refusal: true,
          answer: "Not in the documents.",
          sentences: [],
          citations: [],
          usage: null,
          thread_id: null,
          report: null,
        },
      }),
    ],
    ["error", after({ event: "error", data: { message: "No." } })],
  ])("ignores whatever follows %s", (_name, ended) => {
    expect(applyEvent(ended, token(" more"))).toBe(ended);
  });
});

describe("endStream", () => {
  it("fails an answer the stream ended without finishing", () => {
    expect(endStream(after(token("Leakage fell")))).toEqual({
      phase: "failed",
    });
  });

  it("leaves a finished answer as it is", () => {
    const finished = after({
      event: "error",
      data: { message: "Something went wrong." },
    });

    expect(endStream(finished)).toBe(finished);
  });
});

describe("turnAnswer", () => {
  it("shows a kept answer with each sentence's citations after it", () => {
    const answer = turnAnswer({
      question: "What about leakage?",
      refusal: false,
      answer: "Leakage fell. The network grew.",
      sentences: [
        { text: "Leakage fell.", handles: ["P1"] },
        { text: "The network grew.", handles: ["P2"] },
      ],
      citations: [p1, p2],
      report: null,
    });

    expect(answer).toEqual({
      phase: "final",
      report: null,
      parts: [
        { type: "text", text: "Leakage fell." },
        { type: "citation", citation: p1 },
        { type: "text", text: " The network grew." },
        { type: "citation", citation: p2 },
      ],
    });
  });

  it("shows a kept report as its sections, each paragraph with its citations", () => {
    const answer = turnAnswer({
      question: "Write a report on leakage.",
      refusal: false,
      answer: "## Leakage\n\nLeakage fell.",
      sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
      citations: [p1],
      report: {
        sections: [
          {
            heading: "Leakage",
            paragraphs: [{ text: "Leakage fell.", handles: ["P1"] }],
          },
        ],
      },
    });

    expect(answer).toMatchObject({
      phase: "final",
      report: [
        {
          heading: "Leakage",
          paragraphs: [{ text: "Leakage fell.", citations: [p1] }],
        },
      ],
    });
  });

  it("shows a kept refusal as a refusal, in its own words", () => {
    const answer = turnAnswer({
      question: "How many people live on Mars?",
      refusal: true,
      answer: "The documents do not contain an answer to this question.",
      sentences: [],
      citations: [],
      report: null,
    });

    expect(answer).toEqual({
      phase: "refusal",
      message: "The documents do not contain an answer to this question.",
    });
  });
});
