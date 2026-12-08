"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";

import { usePathname, useRouter } from "next/navigation";

import {
  type Answer,
  applyEvent,
  endStream,
  noAnswerYet,
  turnAnswer,
} from "@/lib/answer";
import {
  conversationPath,
  conversationUrl,
  parseConversation,
  threadInPath,
} from "@/lib/conversation";
import type { Dictionary } from "@/lib/dictionaries";
import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import { MAX_QUESTION_CHARACTERS } from "@/lib/question";
import { readServerSentEvents } from "@/lib/server-sent-events";
import {
  type Citation,
  isThreadId,
  parseAnswerEvent,
} from "@/lib/stream-contract";

import { AnswerView } from "@/components/chat/answer-view";
import { CitationPanel } from "@/components/chat/citation-panel";
import { ConversationList } from "@/components/chat/conversation-list";
import { MessageText } from "@/components/chat/message-text";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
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

import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleAlertIcon,
  HistoryIcon,
  SquarePenIcon,
} from "lucide-react";

type Exchange = { id: number; question: string; answer: Answer };

// Reopening a conversation: its turns are fetched before anything can be
// asked in it.
type Reopening = "done" | "loading" | "notFound" | "failed";

// Set by "New conversation", and by choosing a conversation, for the chat
// they open, which is a new one: focus would otherwise be lost with the
// page left, which is hidden.
let focusNextChat = false;

type ChatProps = {
  language: InterfaceLanguage;
  // The conversation to reopen; null for a new one.
  threadId?: string | null;
  text: Dictionary["chat"];
};

/**
 * The chat, new on each visit to its page, kept on back and forward.
 *
 * Next.js keeps a page left behind, state and all, and shows it again when
 * it is next opened (Activity). A link or "New conversation" opens a chat
 * as the API keeps it; Back shows the one left, as it was.
 */
export function Chat({ threadId = null, ...props }: ChatProps) {
  const { bfcacheId } = useRouter();
  return (
    <ChatConversation
      key={`${threadId ?? ""}:${bfcacheId}`}
      threadId={threadId}
      {...props}
    />
  );
}

/**
 * The chat: a question typed, its answer streamed in. Each question after
 * the first is sent with its conversation's thread id, so the API reads it
 * as a follow-up.
 *
 * Given a thread id, it reopens that conversation first, with its turns as
 * they were answered.
 *
 * It asks this app (`/api/questions`, `/api/conversations`), never the API:
 * the browser does not know where the API is (ADR 5).
 */
function ChatConversation({ language, threadId = null, text }: ChatProps) {
  const pathname = usePathname();
  // The conversation to reopen, read once. A chat page whose new
  // conversation took its address (see `ask`) and is reached again by Back
  // is the chat page, not the conversation's: the address says which.
  const addressed = threadInPath(pathname, language);
  const [opened, setOpened] = useState(() => threadId ?? addressed);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  // The conversation the next question continues: null until the first
  // answer of a new one is kept.
  const [thread, setThread] = useState<string | null>(opened);
  const [reopening, setReopening] = useState<Reopening>(
    opened === null ? "done" : isThreadId(opened) ? "loading" : "notFound"
  );
  // Its turns, once fetched, are not fetched again when a page kept hidden
  // is shown again and its effects run once more.
  const reopened = useRef(false);
  const [listOpen, setListOpen] = useState(false);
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

  // Back or Forward between a new conversation's address and the chat
  // page's own changes the address, not the page: the chat follows it. Its
  // own `replaceState` names the conversation it already holds.
  const following = useRef(thread);
  useEffect(() => {
    following.current = thread;
  });
  useEffect(() => {
    if (threadId !== null || addressed === following.current) {
      return;
    }
    request.current?.abort();
    request.current = null;
    setExchanges([]);
    setAsking(false);
    setThread(addressed);
    following.current = addressed;
    reopened.current = false;
    setReopening(addressed === null ? "done" : "loading");
    setOpened(addressed);
  }, [addressed, threadId]);

  // Leaving the page ends the request, and with it the API's work.
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (focusNextChat) {
      focusNextChat = false;
      questionBox.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (opened === null || !isThreadId(opened) || reopened.current) {
      return;
    }
    const stop = new AbortController();
    async function reopen(id: string) {
      const response = await fetch(conversationUrl(id), {
        signal: stop.signal,
      });
      if (response.status === 401) {
        router.push(`/${language}/sign-in`);
        return;
      }
      if (response.status === 404) {
        setReopening("notFound");
        return;
      }
      if (!response.ok) {
        throw new Error(`The conversation answered ${response.status}.`);
      }
      const conversation = parseConversation(await response.json());
      if (conversation === null) {
        throw new Error("The conversation is not the shape this chat reads.");
      }
      setExchanges(
        conversation.turns.map((turn) => ({
          id: nextId.current++,
          question: turn.question,
          answer: turnAnswer(turn),
        }))
      );
      reopened.current = true;
      setReopening("done");
    }
    reopen(opened).catch(() => {
      if (!stop.signal.aborted) {
        setReopening("failed");
      }
    });
    return () => stop.abort();
  }, [opened, language, router]);

  async function ask(question: string, continuing: string | null) {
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
        body: JSON.stringify({ question, thread_id: continuing }),
        signal: controller.signal,
      });
      if (response.status === 401) {
        // The session ended while the page was open: sign in again.
        router.push(`/${language}/sign-in`);
        return;
      }
      if (response.ok && response.body !== null) {
        for await (const sent of readServerSentEvents(response.body)) {
          // Events already read when a new conversation was started.
          if (controller.signal.aborted) {
            break;
          }
          const event = parseAnswerEvent(sent.event, sent.data);
          if (event === null) {
            continue;
          }
          change((answer) => applyEvent(answer, event));
          const kept = event.event === "final" ? event.data.thread_id : null;
          if (continuing === null && kept !== null) {
            // The new conversation now has an address of its own: reloading
            // the page, or coming back to it, reopens it.
            setThread(kept);
            // Before the address changes: the chat must know the address
            // is its own, whichever render shows the new one first.
            following.current = kept;
            window.history.replaceState(
              null,
              "",
              conversationPath(language, kept)
            );
          }
        }
      }
    } catch {
      // No connection, or one that broke. `endStream` below says so.
    }
    // Unless "New conversation" left it, which clears the chat itself. A page
    // that is left is hidden, and that also aborts: shown again by Back, its
    // chat must not be left waiting for an answer that will not come.
    if (request.current === controller) {
      // Without a `final` or an `error` by now, the answer has failed.
      change(endStream);
      setAsking(false);
    }
  }

  const question = draft.trim();
  const canAsk = question !== "" && !asking && reopening === "done";

  function submit() {
    if (canAsk) {
      setDraft("");
      // Send is disabled while the answer comes. Focus left on it would be
      // lost; the question box is where the next thing is typed.
      questionBox.current?.focus();
      void ask(question, thread);
    }
  }

  function startConversation() {
    // An answer still coming belongs to the conversation being left.
    const leaving = request.current;
    request.current = null;
    leaving?.abort();
    setExchanges([]);
    setThread(null);
    setAsking(false);
    setReopening("done");
    questionBox.current?.focus();
    focusNextChat = true;
    // A new chat page. On it already, the address may still name the
    // conversation left; elsewhere, a chat page left earlier may be shown
    // again as it was, unless this is a new visit.
    router.push(`/${language}`);
  }

  const sessionEnded = () => router.push(`/${language}/sign-in`);

  return (
    <>
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-4">
        <Button variant="outline" size="sm" onClick={() => setListOpen(true)}>
          <HistoryIcon data-icon="inline-start" />
          {text.conversations.open}
        </Button>
        <Button variant="ghost" size="sm" onClick={startConversation}>
          <SquarePenIcon data-icon="inline-start" />
          {text.conversations.start}
        </Button>
      </div>

      <MessageScrollerProvider autoScroll>
        <MessageScroller className="flex-1">
          <MessageScrollerViewport aria-label={text.conversation}>
            <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-6">
              {reopening === "loading" && (
                <p role="status" className="text-sm text-muted-foreground">
                  {text.conversations.opening}
                </p>
              )}
              {(reopening === "notFound" || reopening === "failed") && (
                <Alert variant="destructive">
                  <CircleAlertIcon />
                  <AlertDescription>
                    {reopening === "notFound"
                      ? text.conversations.notFound
                      : text.conversations.openFailed}
                  </AlertDescription>
                </Alert>
              )}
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
        onSessionEnded={sessionEnded}
        // Back to the chip that opened it. The final answer replaces a
        // streamed one, chips and all: then the question box, rather than
        // nowhere.
        returnFocus={() =>
          opener.current?.isConnected ? opener.current : questionBox.current
        }
        language={language}
        text={text}
      />

      <ConversationList
        open={listOpen}
        onOpenChange={setListOpen}
        current={thread}
        onChoose={() => {
          focusNextChat = true;
        }}
        onSessionEnded={sessionEnded}
        language={language}
        text={text.conversations}
      />
    </>
  );
}
