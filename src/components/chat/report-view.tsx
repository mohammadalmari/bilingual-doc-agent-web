"use client";

import type { Dictionary } from "@/lib/dictionaries";
import type { InterfaceLanguage } from "@/lib/interface-language";
import { reportMarkdown, type ReportSections } from "@/lib/report";
import type { Citation } from "@/lib/stream-contract";

import { CitationChip } from "@/components/chat/citation-chip";
import { MessageText } from "@/components/chat/message-text";

import { Button } from "@/components/ui/button";

import { DownloadIcon } from "lucide-react";

type ChatText = Dictionary["chat"];

/** Saves `markdown` as a file, without asking the server for it again. */
function save(markdown: string, fileName: string) {
  const file = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const address = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = address;
  link.download = fileName;
  link.click();
  // Later than the click: some Safari versions cancel a download whose
  // address is revoked straight away.
  setTimeout(() => URL.revokeObjectURL(address), 40_000);
}

/**
 * A drafted report: each section's heading and its paragraphs, each
 * paragraph followed by its citation chips. Once it is final, it can be
 * downloaded as Markdown.
 *
 * The model's text is rendered as text, never as Markdown or markup: the
 * headings and paragraphs come from the report's structure, not from
 * parsing what the model wrote.
 */
export function ReportView({
  sections,
  final,
  language,
  text,
  onOpenCitation,
}: {
  sections: ReportSections;
  // Offered for download only once the report is complete.
  final: boolean;
  language: InterfaceLanguage;
  text: ChatText;
  onOpenCitation: (citation: Citation, opener: HTMLElement) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {sections.map((section, sectionIndex) => (
        // Sections are only ever appended, or replaced all at once.
        <section key={sectionIndex} className="flex flex-col gap-2">
          {/* Each heading and paragraph reads in the direction of its own
              text, whatever the interface language is. */}
          <h2 dir="auto" className="font-heading text-base font-semibold">
            <MessageText text={section.heading} />
          </h2>
          {section.paragraphs.map((paragraph, paragraphIndex) => (
            <p key={paragraphIndex} dir="auto">
              <MessageText text={paragraph.text} />
              {paragraph.citations.map((citation, citationIndex) => (
                <CitationChip
                  key={citationIndex}
                  citation={citation}
                  language={language}
                  text={text}
                  onOpen={onOpenCitation}
                />
              ))}
            </p>
          ))}
        </section>
      ))}
      {final && (
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              save(
                reportMarkdown(sections, language, {
                  ...text,
                  ...text.report,
                }),
                text.report.fileName
              )
            }
          >
            <DownloadIcon data-icon="inline-start" />
            {text.report.download}
          </Button>
        </div>
      )}
    </div>
  );
}
