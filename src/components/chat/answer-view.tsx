import type { Answer } from "@/lib/answer";
import type { Dictionary } from "@/lib/dictionaries";
import type { InterfaceLanguage } from "@/lib/interface-language";
import { streamedReport } from "@/lib/report";
import type { Citation } from "@/lib/stream-contract";

import { CitationChip } from "@/components/chat/citation-chip";
import { MessageText } from "@/components/chat/message-text";
import { ReportView } from "@/components/chat/report-view";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace";

import {
  CircleAlertIcon,
  PenLineIcon,
  SearchIcon,
  SearchXIcon,
} from "lucide-react";

type ChatText = Dictionary["chat"];

function stepText(step: string | null, steps: ChatText["steps"]): string {
  // A step the dictionary has no name for is still shown as work going on.
  return step === "searching" || step === "answering"
    ? steps[step]
    : steps.other;
}

/**
 * One answer, in whichever phase it is in.
 *
 * Everything from the API is rendered as text: React escapes it, and
 * nothing here turns it into markup.
 */
export function AnswerView({
  answer,
  language,
  text,
  onOpenCitation,
}: {
  answer: Answer;
  language: InterfaceLanguage;
  text: ChatText;
  onOpenCitation: (citation: Citation, opener: HTMLElement) => void;
}) {
  if (answer.phase === "refusal") {
    return (
      // Boxed and titled, so it is not taken for an answer; not an alert,
      // since nothing went wrong. The conversation, a live region, already
      // reads it out once.
      <Alert role="note">
        <SearchXIcon />
        <AlertTitle>{text.refusalTitle}</AlertTitle>
        {/* The API words a refusal in the question's language, which may
            not be the interface's. */}
        <AlertDescription dir="auto" className="text-card-foreground">
          {answer.message}
        </AlertDescription>
      </Alert>
    );
  }

  if (answer.phase === "error" || answer.phase === "failed") {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>{text.errorTitle}</AlertTitle>
        {/* The API's message is in its own language, not the interface's. */}
        <AlertDescription dir="auto">
          {answer.phase === "error" ? answer.message : text.failed}
        </AlertDescription>
      </Alert>
    );
  }

  // A drafted report is shown as its sections, while it is streamed too.
  const report =
    answer.phase === "final" ? answer.report : streamedReport(answer.parts);

  return (
    <>
      {answer.phase === "streaming" && (
        <Trace>
          <TraceLine status="running" role="status">
            <TraceIcon>
              {answer.step === "answering" ? <PenLineIcon /> : <SearchIcon />}
            </TraceIcon>
            <TraceTitle>{stepText(answer.step, text.steps)}</TraceTitle>
          </TraceLine>
        </Trace>
      )}
      {answer.parts.length > 0 && (
        <Bubble
          variant="ghost"
          // The conversation is a live region. `aria-busy` keeps it from
          // reading the answer out a few words at a time, and the key makes
          // the final answer a new element, read out once and whole.
          key={answer.phase}
          aria-busy={answer.phase === "streaming"}
        >
          {/* `dir="auto"`: an answer reads in the direction of its own
              text, whatever the interface language is. A report's headings
              and paragraphs each do. */}
          {report !== null ? (
            <BubbleContent render={<div />}>
              <ReportView
                sections={report}
                final={answer.phase === "final"}
                language={language}
                text={text}
                onOpenCitation={onOpenCitation}
              />
            </BubbleContent>
          ) : (
            <BubbleContent render={<p dir="auto" />}>
              {answer.parts.map((part, index) =>
                part.type === "text" ? (
                  <MessageText key={index} text={part.text} />
                ) : (
                  <CitationChip
                    // Parts are only ever appended, or replaced all at once.
                    key={index}
                    citation={part.citation}
                    language={language}
                    text={text}
                    onOpen={onOpenCitation}
                  />
                )
              )}
            </BubbleContent>
          )}
        </Bubble>
      )}
    </>
  );
}
