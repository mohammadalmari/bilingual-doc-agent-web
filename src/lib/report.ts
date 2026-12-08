import type { AnswerPart } from "@/lib/answer";
import { pageName, rowRange, rowsTemplate, shownTitle } from "@/lib/citation";
import type { InterfaceLanguage } from "@/lib/interface-language";
import type { Citation, Report } from "@/lib/stream-contract";

/** A paragraph of a report and the citations it rests on, in order. */
export type ReportParagraph = { text: string; citations: Citation[] };

/** A report as the chat shows it: sections of cited paragraphs. */
export type ReportSections = {
  heading: string;
  paragraphs: ReportParagraph[];
}[];

/** A `final` report's sections, each paragraph with its citations. */
export function reportSections(
  report: Report,
  citations: Citation[]
): ReportSections {
  const cited = new Map(citations.map((each) => [each.handle, each]));
  return report.sections.map(({ heading, paragraphs }) => ({
    heading,
    paragraphs: paragraphs.map(({ text, handles }) => ({
      text,
      citations: handles.flatMap((handle) => cited.get(handle) ?? []),
    })),
  }));
}

// How the API's Markdown starts a report: its first section's heading.
const REPORT_START = "## ";

// The API escapes a mark that would open a block at a paragraph's start
// (`\- `, `\> `, `1\. `, `١\. `); shown as text, the backslash goes. Its
// digits are Python's `\d`, Arabic-Indic ones too.
const ESCAPED_START =
  /^(?:\\(?=[`~>|<=\-+*_])|([0-9\u0660-\u0669\u06F0-\u06F9]+)\\(?=[.)]))/;

/**
 * The report a stream is drafting, from what has been streamed so far, or
 * null when it is not a report. A report's text arrives as its Markdown, a
 * whole paragraph at a time, each paragraph's citations after it.
 */
export function streamedReport(parts: AnswerPart[]): ReportSections | null {
  const first = parts[0];
  if (first?.type !== "text" || !first.text.startsWith(REPORT_START)) {
    return null;
  }
  const sections: ReportSections = [];
  let paragraph: ReportParagraph | null = null;
  for (const part of parts) {
    if (part.type === "citation") {
      if (paragraph === null) {
        // Only an answer that opens with `## ` and leaves no blank line has
        // no paragraph yet: its chips are kept all the same.
        paragraph = { text: "", citations: [] };
        sections.at(-1)?.paragraphs.push(paragraph);
      }
      paragraph.citations.push(part.citation);
      continue;
    }
    // A blank line ends a block.
    const blocks = part.text.split("\n\n");
    for (const [index, block] of blocks.entries()) {
      if (index > 0) {
        paragraph = null;
      }
      if (block === "") {
        continue;
      }
      if (paragraph !== null) {
        paragraph.text += block;
      } else if (block.startsWith(REPORT_START)) {
        sections.push({
          heading: block.slice(REPORT_START.length),
          paragraphs: [],
        });
      } else {
        paragraph = { text: block.replace(ESCAPED_START, "$1"), citations: [] };
        sections.at(-1)?.paragraphs.push(paragraph);
      }
    }
  }
  return sections;
}

// What could make Markdown of a model's text: markup, links and images,
// code, and the backslash that escapes the rest.
const INLINE_MARK = /[\\`<>[\]]/g;
// What opens a block at the start of a line: a heading, a quote, a list
// item, a numbered item, a fence, a table row, an underline, a rule.
const BLOCK_START = /^(?:[#>+*=|~_-]|\d+[.)])/;

/** The model's text as one line of Markdown that is only text. */
function markdownText(text: string): string {
  const line = text.split(/\s+/).join(" ").trim().replace(INLINE_MARK, "\\$&");
  const opening = BLOCK_START.exec(line);
  if (opening === null) {
    return line;
  }
  const [mark] = opening;
  // `1.` is escaped between the number and its mark.
  return /^\d/.test(mark)
    ? `${mark.slice(0, -1)}\\${line.slice(mark.length - 1)}`
    : `\\${line}`;
}

export type ReportText = {
  // `{document}` and `{locator}` go in it.
  citation: string;
  citationSeparator: string;
  page: string;
  pageWithLabel: string;
  row: string;
  rows: string;
};

/** A citation written out: the document's title and the locator. */
function citationText(
  citation: Citation,
  language: InterfaceLanguage,
  text: ReportText
): string {
  const { locator } = citation;
  // The rows isolated left to right, as on the chip: in a right-to-left
  // line, `3–6` is drawn `6–3`.
  const where =
    locator.type === "page"
      ? pageName(locator, text)
      : `${locator.sheet} · ${rowsTemplate(locator, text).replace(
          "{range}",
          () => `\u2066${rowRange(locator)}\u2069`
        )}`;
  // Replaced by functions: in a string, `$'` and its kind are patterns, and
  // a title or a sheet may well have `$'000` in it.
  return text.citation
    .replace("{document}", () => shownTitle(citation, language).text)
    .replace("{locator}", () => where);
}

/**
 * The report as a Markdown file: each section's heading, then its
 * paragraphs, each followed by its citations written out as the chips name
 * them. The model's text is escaped, so that it is text and nothing else
 * wherever the file is opened.
 */
export function reportMarkdown(
  sections: ReportSections,
  language: InterfaceLanguage,
  text: ReportText
): string {
  const blocks = sections.flatMap(({ heading, paragraphs }) => [
    // A `#` in a heading could close it early.
    `## ${markdownText(heading).replaceAll("#", "\\#")}`,
    ...paragraphs.map(({ text: paragraph, citations }) => {
      const cited = citations
        .map((each) => markdownText(citationText(each, language, text)))
        .join(text.citationSeparator);
      return citations.length > 0
        ? `${markdownText(paragraph)} (${cited})`
        : markdownText(paragraph);
    }),
  ]);
  return `${blocks.join("\n\n")}\n`;
}
