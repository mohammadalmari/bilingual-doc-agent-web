import { describe, expect, it } from "vitest";

import {
  parseConversation,
  parseConversationList,
  threadInPath,
} from "@/lib/conversation";
import type { Citation } from "@/lib/stream-contract";

const THREAD = "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e01";

const citation: Citation = {
  handle: "P1",
  document_id: "annual-report-2023",
  document_title: { en: "Annual Report 2023", ar: "التقرير السنوي 2023" },
  locator: { type: "page", page: 4, page_label: "4" },
  snippet: "Leakage fell",
};

// As the API lists one: with fields the list does not show.
const listed = {
  thread_id: THREAD,
  title: "ماذا يقول التقرير عن التسرب؟",
  turns: 2,
  created_at: "2026-12-06T14:00:00Z",
  updated_at: "2026-12-07T09:30:00Z",
};

// As the API sends one turn: with its position, time and report.
const answered = {
  position: 1,
  question: "What does the report say about leakage?",
  answer: "Leakage fell.",
  refusal: false,
  sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
  citations: [citation],
  report: null,
  asked_at: "2026-12-06T14:00:00Z",
};

const refused = {
  ...answered,
  position: 2,
  question: "How many people live on Mars?",
  answer: "The documents do not contain an answer to this question.",
  refusal: true,
  sentences: [],
  citations: [],
};

describe("parseConversationList", () => {
  it("keeps what the list shows of each conversation", () => {
    expect(parseConversationList([listed])).toEqual([
      {
        thread_id: THREAD,
        title: "ماذا يقول التقرير عن التسرب؟",
        updated_at: "2026-12-07T09:30:00Z",
      },
    ]);
  });

  it("reads an empty list", () => {
    expect(parseConversationList([])).toEqual([]);
  });

  it("takes direction overrides out of a title", () => {
    expect(
      parseConversationList([{ ...listed, title: "Leakage‮ fell?" }])
    ).toMatchObject([{ title: "Leakage fell?" }]);
  });

  it.each([
    ["a list that is not a list", { conversations: [listed] }],
    ["a thread id that is a path", [{ ...listed, thread_id: "../documents" }]],
    ["a title that is not text", [{ ...listed, title: null }]],
    ["no time", [{ ...listed, updated_at: undefined }]],
    ["a time that is not one", [{ ...listed, updated_at: "yesterday" }]],
    // One bad entry refuses the list, rather than showing it in part.
    ["one bad entry among good ones", [listed, { ...listed, title: 1 }]],
  ])("refuses %s", (_name, value) => {
    expect(parseConversationList(value)).toBeNull();
  });
});

describe("parseConversation", () => {
  it("keeps each turn's question, answer, citations and refusal", () => {
    expect(
      parseConversation({ thread_id: THREAD, turns: [answered, refused] })
    ).toEqual({
      thread_id: THREAD,
      turns: [
        {
          question: answered.question,
          refusal: false,
          answer: "Leakage fell.",
          sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
          citations: [citation],
          report: null,
        },
        {
          question: refused.question,
          refusal: true,
          answer: refused.answer,
          sentences: [],
          citations: [],
          report: null,
        },
      ],
    });
  });

  it("takes direction overrides out of everything a turn shows", () => {
    const dirty = "Leakage‮ fell.";

    expect(
      parseConversation({
        thread_id: THREAD,
        turns: [
          {
            ...answered,
            question: dirty,
            answer: dirty,
            sentences: [{ text: dirty, handles: ["P1"] }],
            citations: [{ ...citation, snippet: dirty }],
          },
        ],
      })
    ).toMatchObject({
      turns: [
        {
          question: "Leakage fell.",
          answer: "Leakage fell.",
          sentences: [{ text: "Leakage fell." }],
          citations: [{ snippet: "Leakage fell." }],
        },
      ],
    });
  });

  it("keeps a drafted report's sections, with direction overrides taken out", () => {
    const report = {
      sections: [
        {
          heading: "Leakage\u202E",
          paragraphs: [{ text: "Leakage fell.\u202E", handles: ["P1"] }],
        },
      ],
    };

    expect(
      parseConversation({ thread_id: THREAD, turns: [{ ...answered, report }] })
    ).toMatchObject({
      turns: [
        {
          report: {
            sections: [
              {
                heading: "Leakage",
                paragraphs: [{ text: "Leakage fell.", handles: ["P1"] }],
              },
            ],
          },
        },
      ],
    });
  });

  it.each([
    ["no thread id", { turns: [answered] }],
    ["no turns", { thread_id: THREAD }],
    [
      "a turn that does not say whether it is a refusal",
      { thread_id: THREAD, turns: [{ ...answered, refusal: undefined }] },
    ],
    [
      "a turn whose citation is not one",
      { thread_id: THREAD, turns: [{ ...answered, citations: [{}] }] },
    ],
    [
      "a turn whose sentence has no handles",
      {
        thread_id: THREAD,
        turns: [{ ...answered, sentences: [{ text: "Leakage fell." }] }],
      },
    ],
    [
      "a turn whose report is not one",
      { thread_id: THREAD, turns: [{ ...answered, report: { sections: 1 } }] },
    ],
    [
      "a turn with no question",
      { thread_id: THREAD, turns: [{ ...answered, question: undefined }] },
    ],
  ])("refuses %s", (_name, value) => {
    expect(parseConversation(value)).toBeNull();
  });
});

describe("threadInPath", () => {
  it.each([
    ["a conversation's page", `/en/conversations/${THREAD}`, THREAD],
    ["the chat page", "/en", null],
    ["another language's page", `/ar/conversations/${THREAD}`, null],
    ["an id that is not a thread id", "/en/conversations/abc", null],
    ["a path beyond the page", `/en/conversations/${THREAD}/x`, null],
  ])("reads %s", (_name, path, expected) => {
    expect(threadInPath(path, "en")).toBe(expected);
  });
});
