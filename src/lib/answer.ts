import type { Turn } from "@/lib/conversation";
import { type ReportSections, reportSections } from "@/lib/report";
import type { AnswerEvent, Citation, Report } from "@/lib/stream-contract";

/** A piece of an answer in the order it is read: text, or a citation. */
export type AnswerPart =
  { type: "text"; text: string } | { type: "citation"; citation: Citation };

/**
 * What the page knows about one answer.
 *
 * - `streaming`: events are arriving. `parts` is what has been streamed so
 *   far and may still be withdrawn.
 * - `final`: the complete answer. Only this is an answer a person can rely
 *   on (ADR 2). `report` is set when it is a drafted report.
 * - `refusal`: the documents do not contain the answer. The message is the
 *   API's, in the language of the question.
 * - `error`: the API said the question could not be answered. Its message
 *   is safe to show.
 * - `failed`: the stream itself broke: no connection, or it ended without a
 *   `final` or an `error`. The interface says so in its own language.
 */
export type Answer =
  | { phase: "streaming"; step: string | null; parts: AnswerPart[] }
  | { phase: "final"; parts: AnswerPart[]; report: ReportSections | null }
  | { phase: "refusal"; message: string }
  | { phase: "error"; message: string }
  | { phase: "failed" };

export const noAnswerYet: Answer = {
  phase: "streaming",
  step: null,
  parts: [],
};

/** The answer after one more event. */
export function applyEvent(answer: Answer, event: AnswerEvent): Answer {
  // A stream ends with one `final` or one `error`. Nothing after it counts.
  if (answer.phase !== "streaming") {
    return answer;
  }
  switch (event.event) {
    case "status":
      return { ...answer, step: event.data.step };
    case "token": {
      const last = answer.parts.at(-1);
      const parts: AnswerPart[] =
        last?.type === "text"
          ? [
              ...answer.parts.slice(0, -1),
              { type: "text", text: last.text + event.data.text },
            ]
          : [...answer.parts, { type: "text", text: event.data.text }];
      return { ...answer, parts };
    }
    case "citation":
      return {
        ...answer,
        parts: [...answer.parts, { type: "citation", citation: event.data }],
      };
    case "final":
      // A refusal replaces what was streamed and its chips too: an answer
      // that was retried and still not cited is refused (ADR 2).
      if (event.data.refusal) {
        return { phase: "refusal", message: event.data.answer };
      }
      // Replaces everything streamed: a sentence whose citations did not
      // hold was streamed and is not in `final`.
      return finalAnswer(event.data);
    case "error":
      // What was streamed before an error is not an answer. It goes.
      return { phase: "error", message: event.data.message };
  }
}

/**
 * The answer of a turn kept in a conversation: what its `final` made it
 * when it was asked.
 */
export function turnAnswer(turn: Turn): Answer {
  return turn.refusal
    ? { phase: "refusal", message: turn.answer }
    : finalAnswer(turn);
}

/** The answer when the stream ends: an unfinished one has failed. */
export function endStream(answer: Answer): Answer {
  return answer.phase === "streaming" ? { phase: "failed" } : answer;
}

type Final = {
  answer: string;
  sentences: { text: string; handles: string[] }[];
  citations: Citation[];
  report: Report | null;
};

function finalAnswer(final: Final): Answer {
  return {
    phase: "final",
    parts: finalParts(final),
    report:
      final.report === null
        ? null
        : reportSections(final.report, final.citations),
  };
}

function finalParts(final: Final): AnswerPart[] {
  // An answer with no sentences is still shown, as the text it came with.
  if (final.sentences.length === 0) {
    return final.answer ? [{ type: "text", text: final.answer }] : [];
  }
  const cited = new Map(
    final.citations.map((citation) => [citation.handle, citation])
  );
  const parts: AnswerPart[] = [];
  final.sentences.forEach((sentence, index) => {
    // The same space the API puts between sentences in `answer`.
    parts.push({ type: "text", text: (index > 0 ? " " : "") + sentence.text });
    for (const handle of sentence.handles) {
      const citation = cited.get(handle);
      if (citation !== undefined) {
        parts.push({ type: "citation", citation });
      }
    }
  });
  return parts;
}
