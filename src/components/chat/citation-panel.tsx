"use client";

import { pageName, rowsName, shownTitle } from "@/lib/citation";
import type { Dictionary } from "@/lib/dictionaries";
import { documentFileUrl } from "@/lib/document";
import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import { sheetRowsUrl } from "@/lib/sheet";
import type { Citation } from "@/lib/stream-contract";

import { LocatorName } from "@/components/chat/locator-name";
import { PdfViewer } from "@/components/chat/pdf-viewer";
import { SheetTable } from "@/components/chat/sheet-table";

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
 * The side panel a citation chip opens: the cited PDF at the cited page, or
 * the cited sheet's rows as a table, with the document's title and the
 * place named as the chip names them.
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
  text: Pick<
    Dictionary["chat"],
    "page" | "pageWithLabel" | "row" | "rows" | "citationPanel"
  >;
}) {
  const title = citation === null ? null : shownTitle(citation, language);
  const locator = citation?.locator;
  // The place as one line of text, to name the scrolling area.
  const place =
    locator === undefined
      ? ""
      : locator.type === "page"
        ? pageName(locator, text)
        : `${locator.sheet} · ${rowsName(locator, text)}`;
  const label = `${title?.text ?? ""} · ${place}`;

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
            <SheetDescription>
              {locator !== undefined && (
                <LocatorName locator={locator} text={text} />
              )}
            </SheetDescription>
          </div>
          <SheetClose
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label={text.citationPanel.close}
          >
            <XIcon />
          </SheetClose>
        </SheetHeader>
        {citation !== null && citation.locator.type === "page" && (
          <PdfViewer
            // A new document, or a new page, is a new viewer.
            key={`${citation.document_id}#${citation.locator.page}`}
            url={documentFileUrl(citation.document_id)}
            page={citation.locator.page}
            label={label}
            text={text.citationPanel}
            onSessionEnded={onSessionEnded}
          />
        )}
        {citation !== null && citation.locator.type === "sheet" && (
          <SheetTable
            // A new sheet, or new rows, is a new table: none of the last
            // one's rows are shown while these load.
            key={sheetRowsUrl(citation.document_id, citation.locator)}
            url={sheetRowsUrl(citation.document_id, citation.locator)}
            label={label}
            text={text.citationPanel}
            onSessionEnded={onSessionEnded}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
