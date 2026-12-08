import { describe, expect, it } from "vitest";

import type { AnswerPart } from "@/lib/answer";
import {
  reportMarkdown,
  type ReportSections,
  reportSections,
  type ReportText,
  streamedReport,
} from "@/lib/report";
import type { Citation } from "@/lib/stream-contract";

const p4: Citation = {
  handle: "P1",
  document_id: "annual-report-2023",
  document_title: { en: "Annual Report 2023", ar: "التقرير السنوي 2023" },
  locator: { type: "page", page: 4, page_label: "4" },
  snippet: "Leakage fell",
};

const labelled: Citation = {
  ...p4,
  handle: "P2",
  locator: { type: "page", page: 3, page_label: "1" },
};

const rows: Citation = {
  handle: "T1",
  document_id: "water-tariffs-2023",
  document_title: { en: "Water Tariffs 2023", ar: null },
  locator: { type: "sheet", sheet: "Tariffs", first_row: 3, last_row: 6 },
  snippet: "Irbid 0.98",
};

const english: ReportText = {
  citation: "{document}, {locator}",
  citationSeparator: "; ",
  page: "page {page}",
  pageWithLabel: "page {label} (page {page} of the file)",
  row: "row {range}",
  rows: "rows {range}",
};

const arabic: ReportText = {
  citation: "{document}، {locator}",
  citationSeparator: "؛ ",
  page: "صفحة {page}",
  pageWithLabel: "صفحة {label} (الصفحة {page} من الملف)",
  row: "الصف {range}",
  rows: "الصفوف {range}",
};

const text = (value: string): AnswerPart => ({ type: "text", text: value });
const cite = (citation: Citation): AnswerPart => ({
  type: "citation",
  citation,
});

describe("reportSections", () => {
  it("gives each paragraph the citations of its handles, in order", () => {
    expect(
      reportSections(
        {
          sections: [
            {
              heading: "Leakage",
              paragraphs: [
                { text: "Leakage fell.", handles: ["P2", "P1"] },
                { text: "Tariffs rose.", handles: ["T1"] },
              ],
            },
          ],
        },
        [p4, labelled, rows]
      )
    ).toEqual([
      {
        heading: "Leakage",
        paragraphs: [
          { text: "Leakage fell.", citations: [labelled, p4] },
          { text: "Tariffs rose.", citations: [rows] },
        ],
      },
    ]);
  });

  it("makes no citation of a handle the final citations do not have", () => {
    const [section] = reportSections(
      {
        sections: [
          {
            heading: "Leakage",
            paragraphs: [{ text: "Leakage fell.", handles: ["P9", "P1"] }],
          },
        ],
      },
      [p4]
    );

    expect(section.paragraphs[0].citations).toEqual([p4]);
  });
});

describe("streamedReport", () => {
  it("keeps a citation that arrives before any paragraph, under its heading", () => {
    // An answer that opens with `## ` and never leaves a blank line.
    expect(streamedReport([text("## Leakage fell."), cite(p4)])).toEqual([
      {
        heading: "Leakage fell.",
        paragraphs: [{ text: "", citations: [p4] }],
      },
    ]);
  });

  it("is not a report when the streamed text does not open with a heading", () => {
    expect(streamedReport([text("Leakage fell."), cite(p4)])).toBeNull();
  });

  it("is nothing yet before any text is streamed", () => {
    expect(streamedReport([])).toBeNull();
  });

  it("reads sections and paragraphs from the streamed Markdown, each paragraph with the citations after it", () => {
    expect(
      streamedReport([
        text("## Leakage\n\nLeakage fell."),
        cite(p4),
        cite(labelled),
        text("\n\nIt fell again."),
        cite(labelled),
        text("\n\n## Tariffs\n\nTariffs rose."),
        cite(rows),
      ])
    ).toEqual([
      {
        heading: "Leakage",
        paragraphs: [
          { text: "Leakage fell.", citations: [p4, labelled] },
          { text: "It fell again.", citations: [labelled] },
        ],
      },
      {
        heading: "Tariffs",
        paragraphs: [{ text: "Tariffs rose.", citations: [rows] }],
      },
    ]);
  });

  it.each([
    ["a list mark", "\\- 5 percent was lost.", "- 5 percent was lost."],
    ["a quote mark", "\\> Leakage fell.", "> Leakage fell."],
    ["a numbered item", "2023\\. was a dry year.", "2023. was a dry year."],
    ["an Arabic-Indic numbered item", "١\\. انخفض التسرب.", "١. انخفض التسرب."],
  ])(
    "shows %s the API escaped at a paragraph's start as it was written",
    (_, streamed, shown) => {
      const sections = streamedReport([
        text(`## Leakage\n\n${streamed}`),
        cite(p4),
      ]);

      expect(sections?.[0].paragraphs[0].text).toBe(shown);
    }
  );
});

describe("reportMarkdown", () => {
  const report: ReportSections = [
    {
      heading: "Leakage",
      paragraphs: [
        { text: "Leakage fell to 18 percent.", citations: [p4, labelled] },
      ],
    },
    {
      heading: "Tariffs",
      paragraphs: [{ text: "Tariffs rose.", citations: [rows] }],
    },
  ];

  it("writes each heading, then its paragraphs with their citations as document and locator", () => {
    expect(reportMarkdown(report, "en", english)).toBe(
      [
        "## Leakage",
        "",
        "Leakage fell to 18 percent. (Annual Report 2023, page 4; Annual Report 2023, page 1 (page 3 of the file))",
        "",
        "## Tariffs",
        "",
        "Tariffs rose. (Water Tariffs 2023, Tariffs · rows \u20663–6\u2069)",
        "",
      ].join("\n")
    );
  });

  it("writes the citations in the interface language, a title in it when the document has one", () => {
    expect(reportMarkdown(report, "ar", arabic)).toBe(
      [
        "## Leakage",
        "",
        "Leakage fell to 18 percent. (التقرير السنوي 2023، صفحة 4؛ التقرير السنوي 2023، صفحة 1 (الصفحة 3 من الملف))",
        "",
        "## Tariffs",
        "",
        "Tariffs rose. (Water Tariffs 2023، Tariffs · الصفوف \u20663–6\u2069)",
        "",
      ].join("\n")
    );
  });

  it.each([
    [
      "raw HTML",
      `<img src=x onerror="alert(1)"> fell.`,
      `\\<img src=x onerror="alert(1)"\\> fell.`,
    ],
    [
      "a javascript: link",
      "See [the report](javascript:alert(1)).",
      "See \\[the report\\](javascript:alert(1)).",
    ],
    [
      "a remote image",
      "![](https://example.com/track.png) Leakage fell.",
      "!\\[\\](https://example.com/track.png) Leakage fell.",
    ],
    ["code", "Run `rm -rf`.", "Run \\`rm -rf\\`."],
    ["a heading", "# Leakage fell.", "\\# Leakage fell."],
    ["a list item", "- Leakage fell.", "\\- Leakage fell."],
    ["a numbered item", "2023. Leakage fell.", "2023\\. Leakage fell."],
    ["a quote", "> Leakage fell.", "\\> Leakage fell."],
    ["a rule", "***", "\\***"],
    [
      "a second paragraph",
      "Leakage fell.\n\n# Inserted",
      "Leakage fell. # Inserted",
    ],
    ["a backslash", "C:\\water", "C:\\\\water"],
  ])("writes %s in a paragraph as text", (_, written, markdown) => {
    const [, paragraph] = reportMarkdown(
      [{ heading: "Leakage", paragraphs: [{ text: written, citations: [] }] }],
      "en",
      english
    ).split("\n\n");

    expect(paragraph).toBe(`${markdown}\n`);
  });

  it.each([
    ["a closing mark", "Leakage ##", "## Leakage \\#\\#"],
    ["raw HTML", "<b>Leakage</b>", "## \\<b\\>Leakage\\</b\\>"],
    ["a line break", "Leakage\nfell", "## Leakage fell"],
  ])("writes %s in a heading as text", (_, heading, markdown) => {
    const [line] = reportMarkdown(
      [{ heading, paragraphs: [] }],
      "en",
      english
    ).split("\n");

    expect(line).toBe(markdown);
  });

  it.each([
    [
      "a title",
      { ...p4, document_title: { en: "Revenue US$'000", ar: null } },
      "(Revenue US$'000, page 4)",
    ],
    [
      "a sheet name",
      { ...rows, locator: { ...rows.locator, sheet: "Revenue ($'000)" } },
      "(Water Tariffs 2023, Revenue ($'000) · rows \u20663–6\u2069)",
    ],
  ] as const)("writes a dollar sign in %s as it is", (_, citation, written) => {
    const [, paragraph] = reportMarkdown(
      [
        {
          heading: "Revenue",
          paragraphs: [{ text: "Revenue rose.", citations: [citation] }],
        },
      ],
      "en",
      english
    ).split("\n\n");

    expect(paragraph).toBe(`Revenue rose. ${written}\n`);
  });

  it("isolates a sheet citation's rows left to right, so that an Arabic line keeps them in order", () => {
    const [, paragraph] = reportMarkdown(
      [
        {
          heading: "التعرفة",
          paragraphs: [{ text: "ارتفعت التعرفة.", citations: [rows] }],
        },
      ],
      "ar",
      arabic
    ).split("\n\n");

    expect(paragraph).toBe(
      "ارتفعت التعرفة. (Water Tariffs 2023، Tariffs · الصفوف \u20663–6\u2069)\n"
    );
  });

  it("writes markup in a document's title as text", () => {
    const [, paragraph] = reportMarkdown(
      [
        {
          heading: "Leakage",
          paragraphs: [
            {
              text: "Leakage fell.",
              citations: [
                {
                  ...p4,
                  document_title: { en: "<script>x</script> [a](b)", ar: null },
                },
              ],
            },
          ],
        },
      ],
      "en",
      english
    ).split("\n\n");

    expect(paragraph).toBe(
      "Leakage fell. (\\<script\\>x\\</script\\> \\[a\\](b), page 4)\n"
    );
  });
});
