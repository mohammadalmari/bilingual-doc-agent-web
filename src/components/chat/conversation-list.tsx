"use client";

import { useEffect, useRef, useState } from "react";

import Link from "next/link";

import {
  conversationPath,
  type ConversationSummary,
  conversationsUrl,
  parseConversationList,
} from "@/lib/conversation";
import type { Dictionary } from "@/lib/dictionaries";
import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import { cn } from "@/lib/utils";

import { MessageText } from "@/components/chat/message-text";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { XIcon } from "lucide-react";

type ListText = Dictionary["chat"]["conversations"];

type Status =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "shown"; conversations: ConversationSummary[] };

/**
 * The earlier conversations, fetched each time the list opens, so one
 * started since is in it. Each links to the page that reopens it.
 */
function Conversations({
  language,
  current,
  text,
  onChosen,
  onSessionEnded,
}: {
  language: InterfaceLanguage;
  current: string | null;
  text: ListText;
  onChosen: () => void;
  onSessionEnded: () => void;
}) {
  const [status, setStatus] = useState<Status>({ phase: "loading" });
  // The caller's latest callback: a new one is no reason to ask again.
  const sessionEnded = useRef(onSessionEnded);
  useEffect(() => {
    sessionEnded.current = onSessionEnded;
  });

  useEffect(() => {
    const stop = new AbortController();
    async function load() {
      const response = await fetch(conversationsUrl, { signal: stop.signal });
      if (response.status === 401) {
        sessionEnded.current();
      }
      if (!response.ok) {
        throw new Error(`The conversations answered ${response.status}.`);
      }
      const conversations = parseConversationList(await response.json());
      if (conversations === null) {
        throw new Error("The conversations are not the shape this list reads.");
      }
      setStatus({ phase: "shown", conversations });
    }
    load().catch(() => {
      if (!stop.signal.aborted) {
        setStatus({ phase: "failed" });
      }
    });
    return () => stop.abort();
  }, []);

  if (status.phase !== "shown" || status.conversations.length === 0) {
    return (
      <p
        role={status.phase === "failed" ? "alert" : "status"}
        className="px-4 py-2 text-sm text-foreground"
      >
        {status.phase === "failed"
          ? text.failed
          : status.phase === "loading"
            ? text.loading
            : text.empty}
      </p>
    );
  }

  const time = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
    // Western digits, as every other number in the interface.
    numberingSystem: "latn",
  });
  return (
    <nav aria-label={text.title} className="min-h-0 flex-1 overflow-y-auto">
      <ul className="flex flex-col gap-1 px-2 pb-4">
        {status.conversations.map((conversation) => {
          const isCurrent = conversation.thread_id === current;
          return (
            <li key={conversation.thread_id}>
              <Link
                href={conversationPath(language, conversation.thread_id)}
                aria-current={isCurrent ? "page" : undefined}
                // Only for a visit in this tab: a link opened in another
                // tab leaves this page as it is.
                onNavigate={onChosen}
                className={cn(
                  "group flex flex-col gap-0.5 rounded-lg px-3 py-2 text-start outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                  isCurrent && "bg-muted"
                )}
              >
                {/* The first question, in its own direction, whatever the
                    interface's is. */}
                <span dir="auto" className="line-clamp-2 break-words">
                  <MessageText text={conversation.title} />
                </span>
                <time
                  dateTime={conversation.updated_at}
                  // Muted text on the muted highlight falls below 4.5:1.
                  className="text-xs text-muted-foreground group-hover:text-foreground group-aria-[current=page]:text-foreground"
                >
                  {time.format(new Date(conversation.updated_at))}
                </time>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The side panel that lists earlier conversations. It opens at the start
 * of the line, the left in English and the right in Arabic: the citation
 * panel has the other side.
 */
export function ConversationList({
  open,
  onOpenChange,
  current,
  onChoose,
  onSessionEnded,
  language,
  text,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The thread id of the conversation on the page, if it has one.
  current: string | null;
  // A conversation was chosen: the page it opens takes focus.
  onChoose: () => void;
  onSessionEnded: () => void;
  language: InterfaceLanguage;
  text: ListText;
}) {
  // Closed by choosing one, focus is not sent back to the page being left.
  const chosen = useRef(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        // The sheet's sides are physical ones.
        side={directionOf(language) === "rtl" ? "right" : "left"}
        showCloseButton={false}
        finalFocus={() => {
          const back = !chosen.current;
          // Opened again after Back, it is closed the usual way.
          chosen.current = false;
          return back;
        }}
        // The sheet draws a right panel's border and slide for a left to
        // right page. In Arabic its border is put on the inner edge, beside
        // the chat, and it slides in from the screen's edge.
        className="gap-0 rtl:data-[side=right]:border-s-0 rtl:data-[side=right]:border-e rtl:data-[side=right]:data-ending-style:translate-x-[2.5rem] rtl:data-[side=right]:data-starting-style:translate-x-[2.5rem]"
      >
        <SheetHeader className="flex-row items-center gap-3 p-4">
          <SheetTitle className="flex-1">{text.title}</SheetTitle>
          <SheetClose
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label={text.close}
          >
            <XIcon />
          </SheetClose>
        </SheetHeader>
        {open && (
          <Conversations
            language={language}
            current={current}
            text={text}
            onChosen={() => {
              chosen.current = true;
              onChoose();
              onOpenChange(false);
            }}
            onSessionEnded={onSessionEnded}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
