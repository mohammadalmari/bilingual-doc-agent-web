"use client";

import { useId } from "react";

import { shownTitle } from "@/lib/citation";
import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import type { Citation } from "@/lib/stream-contract";
import { cn } from "@/lib/utils";

import { LocatorName } from "@/components/chat/locator-name";

import { badgeVariants } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * A citation inside an answer: the document's title and the page, with the
 * page label beside it when the document prints one, or the sheet and its
 * rows. Pressing it opens the document there; hovering or focusing it
 * previews the cited passage, from the citation itself, with no request.
 */
export function CitationChip({
  citation,
  language,
  text,
  onOpen,
}: {
  citation: Citation;
  language: InterfaceLanguage;
  // The dictionary's entries, with `{page}`, `{label}` and `{range}` where
  // they go.
  text: { page: string; pageWithLabel: string; row: string; rows: string };
  // `opener` is this chip: focus goes back to it when the panel closes.
  onOpen: (citation: Citation, opener: HTMLElement) => void;
}) {
  const title = shownTitle(citation, language);
  const snippetId = useId();
  const snippet = citation.snippet.trim();

  return (
    <Tooltip>
      <TooltipTrigger
        render={<button type="button" />}
        // `dir` isolates the chip, so it keeps its place and its own order
        // inside a sentence that runs the other way.
        dir={directionOf(language)}
        aria-haspopup="dialog"
        // The preview, for a screen reader too.
        aria-describedby={snippet === "" ? undefined : snippetId}
        onClick={(event) => onOpen(citation, event.currentTarget)}
        className={cn(
          badgeVariants({ variant: "secondary" }),
          // Its margins count against the line: a long title is cut short
          // rather than pushing the page sideways.
          "mx-1 max-w-[calc(100%-0.5rem)] cursor-pointer align-middle hover:bg-secondary/80"
        )}
      >
        {/* A title takes its direction from itself: it may be in either
            language whatever the interface is in. */}
        <bdi lang={title.language} className="truncate">
          {title.text}
        </bdi>
        {" · "}
        <LocatorName locator={citation.locator} text={text} />
      </TooltipTrigger>
      {snippet !== "" && (
        <>
          <span id={snippetId} hidden>
            {snippet}
          </span>
          <TooltipContent className="max-w-sm">
            {/* The passage is in its document's language. */}
            <p dir="auto" className="whitespace-normal">
              {snippet}
            </p>
          </TooltipContent>
        </>
      )}
    </Tooltip>
  );
}
