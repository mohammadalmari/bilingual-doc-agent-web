import { describe, expect, it } from "vitest";

import { type Citation, parseAnswerEvent } from "@/lib/stream-contract";

const citation: Citation = {
  handle: "P1",
  document_id: "annual-report-2023",
  document_title: { en: "Annual Report 2023", ar: null },
  locator: { type: "page", page: 4, page_label: "iv" },
  snippet: "Leakage fell",
};

const sheetCitation: Citation = {
  handle: "T1",
  document_id: "water-tariffs-2023",
  document_title: { en: "Water Tariffs 2023", ar: null },
  locator: { type: "sheet", sheet: "التعرفة", first_row: 4, last_row: 9 },
  snippet: "Irbid 0.98",
};

const final = {
  refusal: false,
  answer: "Leakage fell.",
  sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
  citations: [citation],
  usage: null,
  thread_id: "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e01",
  report: null,
};

describe("parseAnswerEvent", () => {
  it.each([
    ["status", { step: "searching" }],
    ["token", { text: "Leakage" }],
    ["citation", citation],
    ["citation", sheetCitation],
    ["final", final],
    [
      "final",
      {
        refusal: true,
        answer: "The documents do not contain an answer to this question.",
        sentences: [],
        citations: [],
        usage: null,
        thread_id: null,
        report: null,
      },
    ],
    ["error", { message: "Something went wrong." }],
  ])("reads a %s event", (event, data) => {
    expect(parseAnswerEvent(event, JSON.stringify(data))).toEqual({
      event,
      data,
    });
  });

  it("reads a final with no thread id as kept in no conversation", () => {
    const { thread_id: _kept, ...keptNowhere } = final;

    expect(
      parseAnswerEvent("final", JSON.stringify(keptNowhere))
    ).toMatchObject({ data: { thread_id: null } });
  });

  it("reads a drafted report's sections, with direction overrides taken out", () => {
    const report = {
      sections: [
        {
          heading: "Leakage\u202E",
          paragraphs: [{ text: "Leakage\u202E fell.", handles: ["P1"] }],
        },
      ],
    };

    expect(
      parseAnswerEvent("final", JSON.stringify({ ...final, report }))
    ).toMatchObject({
      data: {
        report: {
          sections: [
            {
              heading: "Leakage",
              paragraphs: [{ text: "Leakage fell.", handles: ["P1"] }],
            },
          ],
        },
      },
    });
  });

  it("reads a final with no report, from an API older than reports, as no report", () => {
    const { report: _none, ...older } = final;

    expect(parseAnswerEvent("final", JSON.stringify(older))).toMatchObject({
      data: { report: null },
    });
  });

  it("reads a step it has no name for, so that it can still be shown", () => {
    expect(parseAnswerEvent("status", '{"step":"querying_table"}')).toEqual({
      event: "status",
      data: { step: "querying_table" },
    });
  });

  it.each([
    ["data that is not JSON", "token", "Leakage"],
    ["data that is a list", "token", "[]"],
    ["an event the contract does not have", "done", "{}"],
    ["a token with no text", "token", "{}"],
    ["a token whose text is not a string", "token", '{"text":1}'],
    ["a status with no step", "status", "{}"],
    ["an error with no message", "error", "{}"],
    [
      "a citation to page 0",
      "citation",
      JSON.stringify({
        ...citation,
        locator: { type: "page", page: 0, page_label: null },
      }),
    ],
    [
      "a citation whose locator is neither a page nor a sheet",
      "citation",
      JSON.stringify({
        ...citation,
        // A page's fields too, so only its type says it is not one.
        locator: { type: "table", page: 1, page_label: null },
      }),
    ],
    [
      "a citation with no title",
      "citation",
      JSON.stringify({ ...citation, document_title: undefined }),
    ],
    [
      "a final that does not say whether it is a refusal",
      "final",
      JSON.stringify({ ...final, refusal: undefined }),
    ],
    [
      "a final whose refusal is not true or false",
      "final",
      JSON.stringify({ ...final, refusal: "false" }),
    ],
    [
      "a final whose sentence has no handles",
      "final",
      JSON.stringify({ ...final, sentences: [{ text: "Leakage fell." }] }),
    ],
    [
      "a final whose thread id is not a UUID",
      "final",
      JSON.stringify({ ...final, thread_id: "../conversations" }),
    ],
    [
      "a final whose thread id is not text",
      "final",
      JSON.stringify({ ...final, thread_id: 7 }),
    ],
    [
      "a final whose report has no sections",
      "final",
      JSON.stringify({ ...final, report: {} }),
    ],
    [
      "a final whose report section has no heading",
      "final",
      JSON.stringify({
        ...final,
        report: { sections: [{ paragraphs: [] }] },
      }),
    ],
    [
      "a final whose report paragraph has no handles",
      "final",
      JSON.stringify({
        ...final,
        report: {
          sections: [
            { heading: "Leakage", paragraphs: [{ text: "Leakage fell." }] },
          ],
        },
      }),
    ],
    [
      "a final with a citation that is not one",
      "final",
      JSON.stringify({ ...final, citations: [{ handle: "P1" }] }),
    ],
  ])("skips %s", (_name, event, data) => {
    expect(parseAnswerEvent(event, data)).toBeNull();
  });

  // U+202E and its kind set the direction of everything after them, to the
  // end of the paragraph: in an answer, that moves the citation chips.
  it.each([
    ["an override", "\u202E"],
    ["an embedding", "\u202B"],
    ["the end of an embedding", "\u202C"],
    ["an isolate", "\u2067"],
    ["the end of an isolate", "\u2069"],
  ])("takes %s out of every text that is shown", (_name, character) => {
    const dirty = `Leakage${character} fell.`;

    expect(
      parseAnswerEvent("token", JSON.stringify({ text: dirty }))
    ).toMatchObject({ data: { text: "Leakage fell." } });
    expect(
      parseAnswerEvent("error", JSON.stringify({ message: dirty }))
    ).toMatchObject({ data: { message: "Leakage fell." } });
    expect(
      parseAnswerEvent(
        "citation",
        JSON.stringify({
          ...citation,
          document_title: { en: dirty, ar: dirty },
          locator: { type: "page", page: 4, page_label: dirty },
          snippet: dirty,
        })
      )
    ).toMatchObject({
      data: {
        document_title: { en: "Leakage fell.", ar: "Leakage fell." },
        locator: { page_label: "Leakage fell." },
        snippet: "Leakage fell.",
      },
    });
    expect(
      parseAnswerEvent(
        "final",
        JSON.stringify({
          ...final,
          answer: dirty,
          sentences: [{ text: dirty, handles: ["P1"] }],
          citations: [{ ...citation, document_title: { en: dirty, ar: null } }],
        })
      )
    ).toMatchObject({
      data: {
        answer: "Leakage fell.",
        sentences: [{ text: "Leakage fell.", handles: ["P1"] }],
        citations: [{ document_title: { en: "Leakage fell.", ar: null } }],
      },
    });
  });

  it.each([
    ["with no sheet's name", { sheet: undefined }],
    ["with a blank sheet's name", { sheet: " " }],
    ["from row 0", { first_row: 0 }],
    ["ending before it starts", { first_row: 9, last_row: 4 }],
    ["from a row that is not whole", { first_row: 4.5 }],
    ["with rows as text", { last_row: "9" }],
  ])("skips a sheet citation %s", (_name, change) => {
    const data = JSON.stringify({
      ...sheetCitation,
      locator: { ...sheetCitation.locator, ...change },
    });

    expect(parseAnswerEvent("citation", data)).toBeNull();
  });

  it("keeps a sheet's name as sent, since the sheet's rows are asked for by it", () => {
    const sheet = "Tariffs\u202E";

    expect(
      parseAnswerEvent(
        "citation",
        JSON.stringify({
          ...sheetCitation,
          locator: { ...sheetCitation.locator, sheet },
        })
      )
    ).toMatchObject({ data: { locator: { sheet } } });
  });

  it.each([
    ["a right-to-left mark", "\u200F"],
    ["a left-to-right mark", "\u200E"],
    ["an Arabic letter mark", "\u061C"],
  ])(
    "keeps %s, which Arabic text uses and which opens nothing",
    (_name, mark) => {
      const text = `تسرب${mark} 18`;

      expect(parseAnswerEvent("token", JSON.stringify({ text }))).toMatchObject(
        {
          data: { text },
        }
      );
    }
  );
});
