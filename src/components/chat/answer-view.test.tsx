import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import type { Answer } from "@/lib/answer";
import type { Dictionary } from "@/lib/dictionaries";
import type { ReportSections } from "@/lib/report";
import type { Citation } from "@/lib/stream-contract";

import { AnswerView } from "@/components/chat/answer-view";

const text: Dictionary["chat"] = {
  heading: "",
  introduction: "",
  conversation: "",
  question: "",
  answer: "",
  questionLabel: "",
  questionPlaceholder: "",
  send: "",
  scrollToLatest: "",
  steps: {
    searching: "Searching the documents",
    answering: "Writing the answer",
    other: "Working",
  },
  page: "page {page}",
  pageWithLabel: "page {label} (page {page} of the file)",
  row: "row {range}",
  rows: "rows {range}",
  citationPanel: {
    close: "",
    loading: "",
    failed: "",
    rowNumber: "",
    noRows: "",
    truncated: "",
  },
  report: {
    download: "Download the report as Markdown",
    fileName: "report.md",
    citation: "{document}, {locator}",
    citationSeparator: "; ",
  },
  refusalTitle: "Not found in the documents",
  errorTitle: "This question could not be answered",
  failed: "The answer could not be loaded.",
  conversations: {
    open: "",
    title: "",
    close: "",
    loading: "",
    failed: "",
    empty: "",
    start: "",
    opening: "",
    notFound: "",
    openFailed: "",
  },
};

function show(answer: Answer) {
  return render(
    <AnswerView
      answer={answer}
      language="en"
      text={text}
      onOpenCitation={() => {}}
    />
  );
}

const streamed = [{ type: "text", text: "Leakage fell." }] as const;

const p4: Citation = {
  handle: "P1",
  document_id: "annual-report-2023",
  document_title: { en: "Annual Report 2023", ar: null },
  locator: { type: "page", page: 4, page_label: null },
  snippet: "",
};

const report: ReportSections = [
  {
    heading: "Leakage",
    paragraphs: [{ text: "Leakage fell.", citations: [p4] }],
  },
  {
    heading: "التعرفة",
    paragraphs: [{ text: "ارتفعت التعرفة.", citations: [p4] }],
  },
];

const reportStreamed = [
  { type: "text", text: "## Leakage\n\nLeakage fell." },
  { type: "citation", citation: p4 },
] as const;

describe("AnswerView", () => {
  it.each([
    ["searching", "Searching the documents"],
    ["answering", "Writing the answer"],
    // A step added to the API before this app has a name for it.
    ["querying_table", "Working"],
    [null, "Working"],
  ])("names the step %s as the work going on", (step, shown) => {
    show({ phase: "streaming", step, parts: [] });

    expect(screen.getByRole("status")).toHaveTextContent(shown);
  });

  it("holds a screen reader back while the answer is still being written", () => {
    show({ phase: "streaming", step: "answering", parts: [...streamed] });

    expect(screen.getByText("Leakage fell.").parentElement).toHaveAttribute(
      "aria-busy",
      "true"
    );
  });

  it("gives the final answer as a new paragraph, to be read out once and whole", () => {
    const { rerender } = show({
      phase: "streaming",
      step: "answering",
      parts: [...streamed],
    });
    const whileStreaming = screen.getByText("Leakage fell.");

    rerender(
      <AnswerView
        answer={{ phase: "final", parts: [...streamed], report: null }}
        language="en"
        text={text}
        onOpenCitation={() => {}}
      />
    );

    const final = screen.getByText("Leakage fell.");
    expect(final).not.toBe(whileStreaming);
    expect(final.parentElement).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows a report's headings as headings and its paragraphs as paragraphs, each in its own direction", () => {
    show({ phase: "final", parts: [...streamed], report });

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Leakage",
      "التعرفة",
    ]);
    for (const heading of headings) {
      expect(heading).toHaveAttribute("dir", "auto");
    }
    const paragraphs = screen.getAllByRole("paragraph");
    expect(paragraphs.map((paragraph) => paragraph.textContent)).toEqual([
      expect.stringContaining("Leakage fell."),
      expect.stringContaining("ارتفعت التعرفة."),
    ]);
    for (const paragraph of paragraphs) {
      expect(paragraph).toHaveAttribute("dir", "auto");
    }
  });

  it("puts each report paragraph's citation chips inside that paragraph", () => {
    show({ phase: "final", parts: [...streamed], report });

    for (const paragraph of screen.getAllByRole("paragraph")) {
      expect(
        within(paragraph).getByRole("button", {
          name: "Annual Report 2023 · page 4",
        })
      ).toBeInTheDocument();
    }
  });

  it("shows a report as sections while it is still being written", () => {
    show({ phase: "streaming", step: "answering", parts: [...reportStreamed] });

    expect(screen.getByRole("heading", { name: "Leakage" })).toBeVisible();
    expect(screen.queryByText(/##/)).not.toBeInTheDocument();
  });

  it("offers a report for download only once it is final", () => {
    const { rerender } = show({
      phase: "streaming",
      step: "answering",
      parts: [...reportStreamed],
    });
    const download = { name: "Download the report as Markdown" };
    expect(screen.queryByRole("button", download)).not.toBeInTheDocument();

    rerender(
      <AnswerView
        answer={{ phase: "final", parts: [...streamed], report }}
        language="en"
        text={text}
        onOpenCitation={() => {}}
      />
    );

    expect(screen.getByRole("button", download)).toBeVisible();
  });

  it("offers no download for an answer that is not a report", () => {
    show({ phase: "final", parts: [...streamed], report: null });

    expect(
      screen.queryByRole("button", { name: "Download the report as Markdown" })
    ).not.toBeInTheDocument();
  });

  it("shows markup in a report as text, not as an element or a link", () => {
    const { container } = show({
      phase: "final",
      parts: [...streamed],
      report: [
        {
          heading: "<b>Leakage</b>",
          paragraphs: [
            {
              text: `<img src=x onerror="alert(1)"> [here](javascript:alert(1)) ![](https://example.com/t.png)`,
              citations: [p4],
            },
          ],
        },
      ],
    });

    expect(
      screen.getByRole("heading", { name: "<b>Leakage</b>" })
    ).toBeVisible();
    expect(screen.getByRole("paragraph")).toHaveTextContent(
      "[here](javascript:alert(1))"
    );
    expect(container.querySelector("img, b, a")).toBeNull();
  });

  it("shows a refusal as a titled note, not as an answer or an error", () => {
    show({
      phase: "refusal",
      message: "لا تحتوي الوثائق على إجابة عن هذا السؤال.",
    });

    const refusal = screen.getByRole("note");
    expect(refusal).toHaveTextContent("Not found in the documents");
    // Worded in the question's language, which may not be the interface's.
    expect(
      screen.getByText("لا تحتوي الوثائق على إجابة عن هذا السؤال.")
    ).toHaveAttribute("dir", "auto");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument();
  });

  it("shows the API's message for an error", () => {
    show({ phase: "error", message: "No answer could be supported." });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No answer could be supported."
    );
  });

  it("shows the interface's own text when the stream itself failed", () => {
    show({ phase: "failed" });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The answer could not be loaded."
    );
  });
});
