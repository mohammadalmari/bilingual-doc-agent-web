import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import type { Answer } from "@/lib/answer";
import type { Dictionary } from "@/lib/dictionaries";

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
        answer={{ phase: "final", parts: [...streamed] }}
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
