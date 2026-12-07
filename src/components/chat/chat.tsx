"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";

import { useRouter } from "next/navigation";

import { type Answer, applyEvent, endStream, noAnswerYet } from "@/lib/answer";
import type { Dictionary } from "@/lib/dictionaries";
import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import { MAX_QUESTION_CHARACTERS } from "@/lib/question";
import { readServerSentEvents } from "@/lib/server-sent-events";
import { type Citation, parseAnswerEvent } from "@/lib/stream-contract";

import { AnswerView } from "@/components/chat/answer-view";
import { CitationPanel } from "@/components/chat/citation-panel";
import { MessageText } from "@/components/chat/message-text";

import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Message, MessageContent } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";

type Exchange = { id: number; question: string; answer: Answer };

/**
 * The chat: a question typed, its answer streamed in.
 *
 * It asks this app (`/api/questions`), never the API: the browser does not
 * know where the API is (ADR 5).
 */
export function Chat({
  language,
  text,
}: {
  language: InterfaceLanguage;
  text: Dictionary["chat"];
}) {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  // The citation last opened in the panel, kept while it closes.
  const [cited, setCited] = useState<Citation | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const nextId = useRef(0);
  const request = useRef<AbortController | null>(null);
  const questionBox = useRef<HTMLTextAreaElement | null>(null);
  const questionId = useId();
  const router = useRouter();

  // Leaving the page ends the request, and with it the API's work.
  useEffect(() => () => request.current?.abort(), []);

  async function ask(question: string) {
    const id = nextId.current++;
    const controller = new AbortController();
    request.current = controller;
    setExchanges((all) => [...all, { id, question, answer: noAnswerYet }]);
    setAsking(true);

    const change = (next: (answer: Answer) => Answer) =>
      setExchanges((all) =>
        all.map((exchange) =>
          exchange.id === id
            ? { ...exchange, answer: next(exchange.answer) }
            : exchange
        )
      );

    try {
      const response = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      });
      if (response.status === 401) {
        // The session ended while the page was open: sign in again.
        router.push(`/${language}/sign-in`);
        return;
      }
      if (response.ok && response.body !== null) {
        for await (const sent of readServerSentEvents(response.body)) {
          const event = parseAnswerEvent(sent.event, sent.data);
          if (event !== null) {
            change((answer) => applyEvent(answer, event));
          }
        }
      }
    } catch {
      // No connection, or one that broke. `endStream` below says so.
    }
    if (!controller.signal.aborted) {
      // Without a `final` or an `error` by now, the answer has failed.
      change(endStream);
      setAsking(false);
    }
  }

  const question = draft.trim();
  const canAsk = question !== "" && !asking;

  function submit() {
    if (canAsk) {
      setDraft("");
      // Send is disabled while the answer comes. Focus left on it would be
      // lost; the question box is where the next thing is typed.
      questionBox.current?.focus();
      void ask(question);
    }
  }

  return (
    <>
      <MessageScrollerProvider autoScroll>
        <MessageScroller className="flex-1">
          <MessageScrollerViewport aria-label={text.conversation}>
            <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-6">
              {exchanges.map((exchange) => (
                <Fragment key={exchange.id}>
                  <MessageScrollerItem
                    messageId={`question-${exchange.id}`}
                    scrollAnchor
                  >
                    <Message align="end">
                      <MessageContent>
                        <span className="sr-only">{text.question}</span>
                        <Bubble align="end">
                          {/* A question reads in its own direction too. */}
                          <BubbleContent
                            render={<p dir="auto" />}
                            className="whitespace-pre-wrap"
                          >
                            <MessageText text={exchange.question} />
                          </BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                  <MessageScrollerItem messageId={`answer-${exchange.id}`}>
                    <Message>
                      <MessageContent>
                        <span className="sr-only">{text.answer}</span>
                        <AnswerView
                          answer={exchange.answer}
                          language={language}
                          text={text}
                          onOpenCitation={(citation, chip) => {
                            opener.current = chip;
                            setCited(citation);
                            setPanelOpen(true);
                          }}
                        />
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                </Fragment>
              ))}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton>
            <ArrowDownIcon />
            <span className="sr-only">{text.scrollToLatest}</span>
          </MessageScrollerButton>
        </MessageScroller>
      </MessageScrollerProvider>

      <form
        className="mx-auto w-full max-w-3xl px-4 pb-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor={questionId} className="sr-only">
          {text.questionLabel}
        </label>
        <InputGroup>
          <InputGroupTextarea
            id={questionId}
            ref={questionBox}
            name="question"
            // What is typed sets the direction, not the interface language.
            // With no letters yet, `auto` would fall back to left to right:
            // the box takes the interface's direction until there are.
            dir={/\p{L}/u.test(draft) ? "auto" : directionOf(language)}
            rows={2}
            // The box grows with what is typed, up to here; past it, it
            // scrolls, so a long question cannot push the page off screen.
            className="max-h-40"
            maxLength={MAX_QUESTION_CHARACTERS}
            placeholder={text.questionPlaceholder}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter starts a new line. Not while an
              // input method is composing: there Enter picks a candidate.
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <InputGroupAddon
            align="block-end"
            className="justify-end"
            // The strip looks like part of the box. The component's own
            // handler looks for an `input`, and this box is a `textarea`.
            onClick={(event) => {
              if (!(event.target as HTMLElement).closest("button")) {
                questionBox.current?.focus();
              }
            }}
          >
            <InputGroupButton
              type="submit"
              variant="default"
              size="sm"
              disabled={!canAsk}
            >
              {text.send}
              <ArrowUpIcon data-icon="inline-end" />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>

      <CitationPanel
        citation={cited}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        // As when a question finds the session has ended.
        onSessionEnded={() => router.push(`/${language}/sign-in`)}
        // Back to the chip that opened it. The final answer replaces a
        // streamed one, chips and all: then the question box, rather than
        // nowhere.
        returnFocus={() =>
          opener.current?.isConnected ? opener.current : questionBox.current
        }
        language={language}
        text={text}
      />
    </>
  );
}
