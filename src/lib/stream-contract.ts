/**
 * The stream contract as the web app reads it: the five events a question
 * produces. It mirrors `app/answering/events.py` in the API repo, which is
 * where the contract is defined; a change there is a change here.
 *
 * What arrives is checked before it is used. An event that is not one of
 * these shapes is skipped, never rendered. Text that will be shown has its
 * direction-formatting characters taken out: see `shown`.
 */

/** A place in a PDF document: one page. */
export type PageLocator = {
  type: "page";
  // The physical page, from 1.
  page: number;
  // What the document prints on that page, when it prints anything.
  page_label: string | null;
};

/** A place in a spreadsheet document: rows of one sheet. */
export type SheetLocator = {
  type: "sheet";
  // The sheet's name, as the workbook gives it.
  sheet: string;
  // The rows, as the spreadsheet numbers them, both included.
  first_row: number;
  last_row: number;
};

export type Locator = PageLocator | SheetLocator;

/** A document's title in each language it has one in. */
export type DocumentTitle = { en: string | null; ar: string | null };

export type Citation = {
  handle: string;
  document_id: string;
  document_title: DocumentTitle;
  locator: Locator;
  snippet: string;
};

export type Sentence = { text: string; handles: string[] };

/** One section of a drafted report: its heading and its cited paragraphs. */
export type ReportSection = { heading: string; paragraphs: Sentence[] };

/** A drafted report: the sections the documents support, in order. */
export type Report = { sections: ReportSection[] };

export type Usage = { input_tokens: number; output_tokens: number };

export type Step = "searching" | "answering";

export type StatusEvent = {
  event: "status";
  // A step this app has no name for yet is still a step: see the dictionary.
  data: { step: Step | (string & {}) };
};

export type TokenEvent = { event: "token"; data: { text: string } };

export type CitationEvent = { event: "citation"; data: Citation };

export type FinalEvent = {
  event: "final";
  data: {
    // True when the documents do not contain the answer. `answer` then says
    // so, in the language of the question, and there are no citations.
    refusal: boolean;
    answer: string;
    sentences: Sentence[];
    citations: Citation[];
    usage: Usage | null;
    // The conversation this answer was kept in: sent with the next
    // question, it makes that one a follow-up.
    thread_id: string | null;
    // Set only for a drafted report: `answer` is then its Markdown, and
    // `sentences` its paragraphs in order.
    report: Report | null;
  };
};

export type ErrorEvent = { event: "error"; data: { message: string } };

export type AnswerEvent =
  StatusEvent | TokenEvent | CitationEvent | FinalEvent | ErrorEvent;

type Json = Record<string, unknown>;

// What the API makes a thread id: a UUID, written in lower case.
const THREAD_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Whether `value` could be a conversation's thread id. */
export function isThreadId(value: unknown): value is string {
  return typeof value === "string" && THREAD_ID.test(value);
}

export function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isRow(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isLocator(value: unknown): value is Locator {
  if (!isObject(value)) {
    return false;
  }
  switch (value.type) {
    case "page":
      return isRow(value.page) && isStringOrNull(value.page_label);
    case "sheet":
      return (
        typeof value.sheet === "string" &&
        value.sheet.trim() !== "" &&
        isRow(value.first_row) &&
        isRow(value.last_row) &&
        value.first_row <= value.last_row
      );
    default:
      return false;
  }
}

export function isCitation(value: unknown): value is Citation {
  if (!isObject(value)) {
    return false;
  }
  const { handle, document_id, document_title, locator, snippet } = value;
  return (
    typeof handle === "string" &&
    typeof document_id === "string" &&
    typeof snippet === "string" &&
    isObject(document_title) &&
    isStringOrNull(document_title.en) &&
    isStringOrNull(document_title.ar) &&
    isLocator(locator)
  );
}

export function isSentence(value: unknown): value is Sentence {
  return (
    isObject(value) &&
    typeof value.text === "string" &&
    Array.isArray(value.handles) &&
    value.handles.every((handle) => typeof handle === "string")
  );
}

function isReport(value: unknown): value is Report {
  return (
    isObject(value) &&
    Array.isArray(value.sections) &&
    value.sections.every(
      (section) =>
        isObject(section) &&
        typeof section.heading === "string" &&
        Array.isArray(section.paragraphs) &&
        section.paragraphs.every(isSentence)
    )
  );
}

/**
 * A report as it may be shown: null when there is none (absent, from an API
 * older than reports), undefined when it is not a report's shape.
 */
export function shownReport(value: unknown): Report | null | undefined {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isReport(value)) {
    return undefined;
  }
  return {
    sections: value.sections.map(({ heading, paragraphs }) => ({
      heading: shown(heading),
      paragraphs: paragraphs.map(({ text, handles }) => ({
        text: shown(text),
        handles,
      })),
    })),
  };
}

function isUsage(value: unknown): value is Usage {
  return (
    isObject(value) &&
    typeof value.input_tokens === "number" &&
    typeof value.output_tokens === "number"
  );
}

// Embeddings, overrides and isolates, and what ends them. Each sets the
// direction of everything after it, to the end of the paragraph, so one in
// an answer draws the citation chips beside other sentences than their own.
// The marks (U+200E, U+200F, U+061C) open nothing, and Arabic text uses
// them: they stay.
const DIRECTION_FORMATTING = /[\u202A-\u202E\u2066-\u2069]/g;

/** Text from the model or a document, as it may be shown. */
export function shown(text: string): string {
  return text.replace(DIRECTION_FORMATTING, "");
}

function shownLocator(locator: Locator): Locator {
  if (locator.type === "sheet") {
    // Kept as sent: the name is what the sheet's rows are asked for by.
    // It is shown inside a `<bdi>`, whose isolation ends whatever it opens.
    return locator;
  }
  const { page_label } = locator;
  return {
    ...locator,
    page_label: page_label === null ? null : shown(page_label),
  };
}

export function shownCitation(citation: Citation): Citation {
  const { en, ar } = citation.document_title;
  return {
    ...citation,
    document_title: {
      en: en === null ? null : shown(en),
      ar: ar === null ? null : shown(ar),
    },
    locator: shownLocator(citation.locator),
    snippet: shown(citation.snippet),
  };
}

/**
 * One server-sent event as an event of the contract, or null when its name
 * or its data is not what the contract says.
 */
export function parseAnswerEvent(
  event: string,
  data: string
): AnswerEvent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isObject(parsed)) {
    return null;
  }
  switch (event) {
    case "status":
      return typeof parsed.step === "string"
        ? { event, data: { step: parsed.step } }
        : null;
    case "token":
      return typeof parsed.text === "string"
        ? { event, data: { text: shown(parsed.text) } }
        : null;
    case "citation":
      return isCitation(parsed) ? { event, data: shownCitation(parsed) } : null;
    case "final": {
      // `undefined` when it is there and not a report.
      const report = shownReport(parsed.report);
      return report !== undefined &&
        typeof parsed.refusal === "boolean" &&
        typeof parsed.answer === "string" &&
        Array.isArray(parsed.sentences) &&
        parsed.sentences.every(isSentence) &&
        Array.isArray(parsed.citations) &&
        parsed.citations.every(isCitation) &&
        (parsed.usage === null || isUsage(parsed.usage)) &&
        // Absent where the API keeps no conversation.
        (parsed.thread_id === undefined ||
          parsed.thread_id === null ||
          isThreadId(parsed.thread_id))
        ? {
            event,
            data: {
              refusal: parsed.refusal,
              answer: shown(parsed.answer),
              sentences: parsed.sentences.map(({ text, handles }) => ({
                text: shown(text),
                handles,
              })),
              citations: parsed.citations.map(shownCitation),
              usage: parsed.usage,
              thread_id:
                (parsed.thread_id as string | null | undefined) ?? null,
              report,
            },
          }
        : null;
    }
    case "error":
      return typeof parsed.message === "string"
        ? { event, data: { message: shown(parsed.message) } }
        : null;
    default:
      return null;
  }
}
