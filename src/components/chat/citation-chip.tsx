import { directionOf, type InterfaceLanguage } from "@/lib/interface-language";
import type { Citation } from "@/lib/stream-contract";

import { Badge } from "@/components/ui/badge";

/**
 * A citation inside an answer: the document's title and the page.
 *
 * The page is the physical page, the one the locator identifies. The page
 * label the document prints is not shown here yet.
 */
export function CitationChip({
  citation,
  language,
  pageText,
}: {
  citation: Citation;
  language: InterfaceLanguage;
  // The dictionary's entry, with `{page}` where the number goes.
  pageText: string;
}) {
  const { en, ar } = citation.document_title;
  const title =
    (language === "ar" ? (ar ?? en) : (en ?? ar)) ?? citation.document_id;
  // Which of the two was shown: a screen reader picks its voice from it.
  const titleLanguage = title === ar ? "ar" : title === en ? "en" : undefined;

  return (
    // `dir` isolates the chip, so it keeps its place and its own order
    // inside a sentence that runs the other way.
    <Badge
      variant="secondary"
      dir={directionOf(language)}
      // Its margins count against the line: a long title is cut short
      // rather than pushing the page sideways.
      className="mx-1 max-w-[calc(100%-0.5rem)] align-middle"
    >
      {/* A title takes its direction from itself: it may be in either
          language whatever the interface is in. */}
      <bdi lang={titleLanguage} className="truncate">
        {title}
      </bdi>
      {" · "}
      <span>{pageText.replace("{page}", String(citation.locator.page))}</span>
    </Badge>
  );
}
