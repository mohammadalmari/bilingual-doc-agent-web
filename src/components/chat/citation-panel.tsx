"use client";

import { pageName, shownTitle } from "@/lib/citation";
import type { Dictionary } from "@/lib/dictionaries";
import { documentFileUrl } from "@/lib/document";
import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import type { Citation } from "@/lib/stream-contract";

import { PdfViewer } from "@/components/chat/pdf-viewer";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { XIcon } from "lucide-react";

/**
 * The side panel a citation chip opens: the cited document, at the cited
 * page, with its title and the page named as the chip names them.
 *
 * It takes its direction from the page: it opens at the end of the line,
 * the right in English and the left in Arabic, and its heading reads in
 * the interface's direction.
 */
export function CitationPanel({
  citation,
  open,
  onOpenChange,
  returnFocus,
  onSessionEnded,
  language,
  text,
}: {
  // The last one opened, kept while the panel closes.
  citation: Citation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where focus goes when the panel closes.
  returnFocus: () => HTMLElement | null;
  onSessionEnded: () => void;
  language: InterfaceLanguage;
  text: Pick<Dictionary["chat"], "page" | "pageWithLabel" | "citationPanel">;
}) {
  const title = citation === null ? null : shownTitle(citation, language);
  const page = citation === null ? "" : pageName(citation.locator, text);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        // The sheet's sides are physical ones.
        side={directionOf(language) === "rtl" ? "left" : "right"}
        showCloseButton={false}
        finalFocus={returnFocus}
        // The sheet draws a left panel's border and slide for a left to
        // right page. In Arabic its border is put on the inner edge, beside
        // the chat, and it slides in from the screen's edge.
        className="gap-0 data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-2xl data-[side=right]:sm:max-w-2xl rtl:data-[side=left]:border-s rtl:data-[side=left]:border-e-0 rtl:data-[side=left]:data-ending-style:translate-x-[-2.5rem] rtl:data-[side=left]:data-starting-style:translate-x-[-2.5rem]"
      >
        <SheetHeader className="flex-row items-start gap-3 p-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <SheetTitle>
              {/* The title may be in either language. */}
              <bdi lang={title?.language}>{title?.text}</bdi>
            </SheetTitle>
            <SheetDescription>{page}</SheetDescription>
          </div>
          <SheetClose
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label={text.citationPanel.close}
          >
            <XIcon />
          </SheetClose>
        </SheetHeader>
        {citation !== null && (
          <PdfViewer
            // A new document, or a new page, is a new viewer.
            key={`${citation.document_id}#${citation.locator.page}`}
            url={documentFileUrl(citation.document_id)}
            page={citation.locator.page}
            label={`${title?.text ?? ""} · ${page}`}
            text={text.citationPanel}
            onSessionEnded={onSessionEnded}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
