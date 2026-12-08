/**
 * Recorded streams: what the stand-in API (`fake-api.mts`) answers, built
 * from the stream contract's own types. If the contract changes, this file
 * stops compiling.
 *
 * A test picks its stream by the question it asks. Nothing here is state a
 * test sets: tests run in parallel.
 *
 * The `.ts` in the import is for Node, which runs this file as it is.
 */
import type { Conversation, Turn } from "../src/lib/conversation.ts";
import type { AnswerEvent, Citation } from "../src/lib/stream-contract.ts";
import { spreadsheetId, tariffSheetName } from "./documents.ts";

export type Recording =
  | {
      kind: "stream";
      events: AnswerEvent[];
      // A wait before the last event, long enough for a test to see the
      // page as it is mid-stream.
      holdBeforeLast?: boolean;
      // The thread id the question must be sent with: null for one that
      // must start a conversation. Without it, any is accepted.
      threadId?: string | null;
    }
  // The API answers 503 instead of streaming.
  | { kind: "unavailable" };

type RecordedSentence = {
  text: string;
  cites: Citation[];
};

export function citation(
  handle: string,
  page: number,
  title: Citation["document_title"] = {
    en: "Annual Report 2023",
    ar: "التقرير السنوي 2023",
  }
): Citation {
  return {
    handle,
    document_id: "annual-report-2023",
    document_title: title,
    locator: { type: "page", page, page_label: String(page) },
    snippet: "…",
  };
}

/**
 * A citation whose document prints its own page numbers: the cited page,
 * the file's third, is labelled `1`. Its passage is what a hover shows.
 */
export const labelledCitation: Citation = {
  handle: "P1",
  document_id: "annual-report-2023",
  document_title: { en: "Annual Report 2023", ar: "التقرير السنوي 2023" },
  locator: { type: "page", page: 3, page_label: "1" },
  snippet: "Non-revenue water fell to 18 percent of the water produced.",
};

/** A citation of a document the API has no file for. */
export const missingCitation: Citation = {
  ...labelledCitation,
  document_id: "missing-report",
};

/**
 * A citation of rows 3 to 6 of a spreadsheet's sheet, of which row 5 is
 * empty (`documentSheets`).
 */
export const sheetCitation: Citation = {
  handle: "T1",
  document_id: spreadsheetId,
  document_title: { en: "Water Tariffs 2023", ar: "تعرفة المياه 2023" },
  locator: {
    type: "sheet",
    sheet: tariffSheetName,
    first_row: 3,
    last_row: 6,
  },
  snippet: "Irbid 0.98 0.04",
};

/** A citation of a sheet the API has no table for. */
export const missingSheetCitation: Citation = {
  ...sheetCitation,
  locator: { type: "sheet", sheet: "Archive", first_row: 3, last_row: 6 },
};

/**
 * Thread ids of recorded conversations. `answered` is the one every recorded
 * answer is kept in unless it says otherwise.
 */
export const threads = {
  answered: "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e01",
  started: "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e02",
  reopened: "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e03",
  arabic: "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e04",
  // A well-formed id no conversation has.
  unknown: "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7eff",
} as const;

/** A sentence as the API streams it: word by word, then its citations. */
function streamed(sentence: RecordedSentence, first: boolean): AnswerEvent[] {
  const words = sentence.text.split(" ");
  return [
    ...words.map((word, index): AnswerEvent => {
      // The API puts the space between sentences on the next one's start.
      const before = index > 0 || !first ? " " : "";
      return { event: "token", data: { text: before + word } };
    }),
    ...sentence.cites.map((cited): AnswerEvent => ({
      event: "citation",
      data: cited,
    })),
  ];
}

/**
 * The events of an answer, in the contract's order. A sentence with no
 * citations is streamed and then left out of `final`, as the API does with
 * one whose handles did not hold.
 */
export function answer(
  sentences: RecordedSentence[],
  threadId: string = threads.answered
): AnswerEvent[] {
  const kept = sentences.filter((sentence) => sentence.cites.length > 0);
  const cited = new Map<string, Citation>();
  for (const sentence of kept) {
    for (const each of sentence.cites) {
      cited.set(each.handle, each);
    }
  }
  return [
    { event: "status", data: { step: "searching" } },
    { event: "status", data: { step: "answering" } },
    ...sentences.flatMap((sentence, index) => streamed(sentence, index === 0)),
    {
      event: "final",
      data: {
        refusal: false,
        answer: kept.map((sentence) => sentence.text).join(" "),
        sentences: kept.map((sentence) => ({
          text: sentence.text,
          handles: sentence.cites.map((each) => each.handle),
        })),
        citations: [...cited.values()],
        usage: { input_tokens: 1700, output_tokens: 160 },
        thread_id: threadId,
        report: null,
      },
    },
  ];
}

type RecordedSection = { heading: string; paragraphs: RecordedSentence[] };

/**
 * The events of a drafted report, as the API sends them: a search for each
 * section, then each paragraph as one `token` of its Markdown (the
 * section's heading before its first one) and its citations, then `final`
 * with the report's sections.
 */
export function report(
  sections: RecordedSection[],
  threadId: string = threads.answered
): AnswerEvent[] {
  const cited = new Map<string, Citation>();
  const tokens: AnswerEvent[] = [];
  let markdown = "";
  sections.forEach((section, sectionIndex) => {
    section.paragraphs.forEach((paragraph, index) => {
      const opening =
        index > 0
          ? "\n\n"
          : `${sectionIndex > 0 ? "\n\n" : ""}## ${section.heading}\n\n`;
      markdown += opening + paragraph.text;
      tokens.push({ event: "token", data: { text: opening + paragraph.text } });
      for (const each of paragraph.cites) {
        cited.set(each.handle, each);
        tokens.push({ event: "citation", data: each });
      }
    });
  });
  const sentence = (paragraph: RecordedSentence) => ({
    text: paragraph.text,
    handles: paragraph.cites.map((each) => each.handle),
  });
  return [
    ...sections.map((): AnswerEvent => ({
      event: "status",
      data: { step: "searching" },
    })),
    { event: "status", data: { step: "answering" } },
    ...tokens,
    {
      event: "final",
      data: {
        refusal: false,
        answer: markdown,
        sentences: sections.flatMap((section) =>
          section.paragraphs.map(sentence)
        ),
        citations: [...cited.values()],
        usage: { input_tokens: 9000, output_tokens: 1200 },
        thread_id: threadId,
        report: {
          sections: sections.map((section) => ({
            heading: section.heading,
            paragraphs: section.paragraphs.map(sentence),
          })),
        },
      },
    },
  ];
}

/**
 * A refusal. With nothing streamed first it is the API's first layer: no
 * passage was close enough, and the model was not asked. With a sentence
 * streamed first, it is the answer the API retried and still could not
 * cite.
 */
export function refusal(
  message: string,
  streamedFirst?: RecordedSentence
): AnswerEvent[] {
  return [
    { event: "status", data: { step: "searching" } },
    ...(streamedFirst
      ? ([
          { event: "status", data: { step: "answering" } },
          ...streamed(streamedFirst, true),
        ] satisfies AnswerEvent[])
      : []),
    {
      event: "final",
      data: {
        refusal: true,
        answer: message,
        sentences: [],
        citations: [],
        usage: null,
        thread_id: threads.answered,
        report: null,
      },
    },
  ];
}

/** A stream that ends in `error`, after `streamedFirst` if there is any. */
export function failure(message: string, streamedFirst = ""): AnswerEvent[] {
  return [
    { event: "status", data: { step: "searching" } },
    ...(streamedFirst
      ? ([
          { event: "status", data: { step: "answering" } },
          { event: "token", data: { text: streamedFirst } },
        ] satisfies AnswerEvent[])
      : []),
    { event: "error", data: { message } },
  ];
}

// The API's own messages: its error (`app/answering/service.py`) and its
// refusal in each language (`app/answering/refusal.py`).
export const REFUSED = {
  en: "The documents do not contain an answer to this question.",
  ar: "لا تحتوي الوثائق على إجابة عن هذا السؤال.",
} as const;
export const FAILED = "Something went wrong while answering. Please try again.";

export const markup = {
  text: `<img src=x onerror="document.title='broken'"> and <b>bold</b>.`,
  title: `<script>document.title='broken'</script>`,
  // Markdown a report's renderer must not follow: a link that runs script
  // and an image fetched from elsewhere.
  link: "[the source](javascript:document.title='broken')",
  image: "![](https://example.com/track.png)",
};

/** What each recorded question is, for the tests to ask by name. */
export const questions = {
  english: "What does the report say about leakage?",
  arabic: "ماذا يقول التقرير عن التسرب؟",
  twoLines: "What does the report\nsay about leakage?",
  withdrawn: "Which sentence is withdrawn?",
  unsupported: "What is the population of Mars?",
  unsupportedArabic: "كم عدد سكان المريخ؟",
  refusedAfterStreaming: "How much will leakage fall by 2030?",
  failsMidway: "What fails after it starts?",
  markup: "What if the answer contains markup?",
  cutOff: "What if the stream stops?",
  longTitle: "What if the document's title is long?",
  override: "What if the answer overrides its direction?",
  mixed: "ما نسبة التسرب في Northern Plant؟",
  unavailable: "What if the API is down?",
  labelled: "What does the report say on its first numbered page?",
  missingDocument: "What if the cited document is gone?",
  sheet: "What is the water tariff in Irbid?",
  missingSheet: "What if the cited sheet is gone?",
  // Must start a conversation: refused if sent with a thread id.
  startsConversation: "How much water was lost in 2023?",
  // Answered only in the conversation `startsConversation` starts.
  followUp: "And in 2022?",
  // Answered only in the reopened conversation.
  reopenedFollowUp: "And how long is the network now?",
  report: "Write a report on water loss.",
  reportArabic: "اكتب تقريراً عن فاقد المياه.",
  reportMarkup: "What if a report contains markup?",
} as const;

// U+202E, right-to-left override: everything after it in the paragraph is
// drawn right to left. With the second sentence written backwards, the two
// read normally and their chips change places.
export const OVERRIDE = "\u202E";

export const sentences = {
  leakage: "Leakage fell to 18 percent in 2023.",
  network: "The network was extended by 120 kilometres.",
  withdrawn: "Leakage will reach zero by 2030.",
  arabicLeakage: "انخفض تسرب المياه إلى 18 بالمئة في عام 2023.",
  partial: "Leakage fell to",
  // Arabic, with an English name and a number after it: unisolated, the
  // number is drawn on the name's far side.
  mixedLeakage: "بلغ التسرب في Northern Plant 18 بالمئة عام 2023.",
  mixedNetwork: "وامتدت الشبكة 120 كيلومتراً.",
  tariff: "The tariff in Irbid is 0.98 JOD per cubic metre.",
  lost2023: "The network lost 18 percent of its water in 2023.",
  lost2022: "In 2022 it lost 21 percent.",
  networkNow: "The network is now 2,400 kilometres long.",
} as const;

/** The sections of the recorded reports, as their headings and paragraphs. */
export const reports = {
  english: [
    {
      heading: "Leakage",
      paragraphs: [
        { text: sentences.leakage, cites: [citation("P1", 4)] },
        { text: sentences.lost2022, cites: [citation("P2", 5)] },
      ],
    },
    {
      heading: "Tariffs",
      paragraphs: [{ text: sentences.tariff, cites: [sheetCitation] }],
    },
  ],
  arabic: [
    {
      heading: "التسرب",
      paragraphs: [
        { text: sentences.arabicLeakage, cites: [citation("P1", 4)] },
        { text: sentences.mixedNetwork, cites: [citation("P2", 7)] },
      ],
    },
  ],
} satisfies Record<string, RecordedSection[]>;

const recordings: Record<string, Recording> = {
  [questions.english]: {
    kind: "stream",
    holdBeforeLast: true,
    events: answer([
      { text: sentences.leakage, cites: [citation("P1", 4)] },
      { text: sentences.network, cites: [citation("P2", 7)] },
    ]),
  },
  [questions.arabic]: {
    kind: "stream",
    events: answer([
      { text: sentences.arabicLeakage, cites: [citation("P1", 4)] },
    ]),
  },
  [questions.twoLines]: {
    kind: "stream",
    events: answer([{ text: sentences.leakage, cites: [citation("P1", 4)] }]),
  },
  [questions.withdrawn]: {
    kind: "stream",
    holdBeforeLast: true,
    events: answer([
      { text: sentences.leakage, cites: [citation("P1", 4)] },
      { text: sentences.withdrawn, cites: [] },
    ]),
  },
  [questions.unsupported]: {
    kind: "stream",
    holdBeforeLast: true,
    events: refusal(REFUSED.en),
  },
  [questions.unsupportedArabic]: {
    kind: "stream",
    events: refusal(REFUSED.ar),
  },
  [questions.refusedAfterStreaming]: {
    kind: "stream",
    holdBeforeLast: true,
    events: refusal(REFUSED.en, {
      text: sentences.withdrawn,
      cites: [citation("P1", 9)],
    }),
  },
  [questions.failsMidway]: {
    kind: "stream",
    holdBeforeLast: true,
    events: failure(FAILED, sentences.partial),
  },
  [questions.markup]: {
    kind: "stream",
    events: answer([
      {
        text: markup.text,
        cites: [citation("P1", 2, { en: markup.title, ar: null })],
      },
    ]),
  },
  [questions.cutOff]: {
    kind: "stream",
    holdBeforeLast: true,
    // No `final` and no `error`: the stream just ends after this text.
    events: [
      ...failure("", sentences.partial).slice(0, -1),
      { event: "token", data: { text: " 18" } },
    ],
  },
  [questions.longTitle]: {
    kind: "stream",
    events: answer([
      {
        text: sentences.leakage,
        cites: [
          citation("P1", 112, {
            en: "Annual Report of the General Authority for Water Resources and Irrigation Networks 2023",
            ar: "التقرير السنوي للهيئة العامة للموارد المائية وشبكات الري ومحطات معالجة مياه الصرف الصحي لعام 2023",
          }),
        ],
      },
    ]),
  },
  [questions.override]: {
    kind: "stream",
    events: answer([
      { text: `Leakage fell.${OVERRIDE}`, cites: [citation("P1", 4)] },
      { text: ".werg tI", cites: [citation("P2", 7)] },
    ]),
  },
  [questions.mixed]: {
    kind: "stream",
    events: answer([
      { text: sentences.mixedLeakage, cites: [citation("P1", 4)] },
      { text: sentences.mixedNetwork, cites: [citation("P2", 7)] },
    ]),
  },
  [questions.unavailable]: { kind: "unavailable" },
  [questions.labelled]: {
    kind: "stream",
    events: answer([{ text: sentences.leakage, cites: [labelledCitation] }]),
  },
  [questions.missingDocument]: {
    kind: "stream",
    events: answer([{ text: sentences.leakage, cites: [missingCitation] }]),
  },
  [questions.sheet]: {
    kind: "stream",
    events: answer([{ text: sentences.tariff, cites: [sheetCitation] }]),
  },
  [questions.missingSheet]: {
    kind: "stream",
    events: answer([{ text: sentences.tariff, cites: [missingSheetCitation] }]),
  },
  [questions.startsConversation]: {
    kind: "stream",
    threadId: null,
    events: answer(
      [{ text: sentences.lost2023, cites: [citation("P1", 4)] }],
      threads.started
    ),
  },
  [questions.followUp]: {
    kind: "stream",
    threadId: threads.started,
    events: answer(
      [{ text: sentences.lost2022, cites: [citation("P1", 5)] }],
      threads.started
    ),
  },
  [questions.report]: {
    kind: "stream",
    holdBeforeLast: true,
    events: report(reports.english),
  },
  [questions.reportArabic]: {
    kind: "stream",
    events: report(reports.arabic),
  },
  [questions.reportMarkup]: {
    kind: "stream",
    events: report([
      {
        heading: markup.title,
        paragraphs: [
          {
            text: `${markup.text} ${markup.link} ${markup.image}`,
            cites: [citation("P1", 4)],
          },
        ],
      },
    ]),
  },
  [questions.reopenedFollowUp]: {
    kind: "stream",
    threadId: threads.reopened,
    events: answer(
      [{ text: sentences.networkNow, cites: [citation("P3", 8)] }],
      threads.reopened
    ),
  },
};

export function recordingFor(question: string): Recording | undefined {
  return recordings[question];
}

/** A turn kept from an answer, as the API keeps it. */
function answeredTurn(question: string, sentences: RecordedSentence[]): Turn {
  const cited = new Map<string, Citation>();
  for (const sentence of sentences) {
    for (const each of sentence.cites) {
      cited.set(each.handle, each);
    }
  }
  return {
    question,
    refusal: false,
    answer: sentences.map((sentence) => sentence.text).join(" "),
    sentences: sentences.map((sentence) => ({
      text: sentence.text,
      handles: sentence.cites.map((each) => each.handle),
    })),
    citations: [...cited.values()],
    report: null,
  };
}

function refusedTurn(question: string, message: string): Turn {
  return {
    question,
    refusal: true,
    answer: message,
    sentences: [],
    citations: [],
    report: null,
  };
}

/**
 * The conversations the stand-in API keeps, latest first, each with the
 * time of its latest answer.
 */
export const conversations: (Conversation & { updated_at: string })[] = [
  {
    thread_id: threads.reopened,
    updated_at: "2026-12-07T09:30:00Z",
    turns: [
      answeredTurn(questions.english, [
        { text: sentences.leakage, cites: [citation("P1", 4)] },
        { text: sentences.network, cites: [citation("P2", 7)] },
      ]),
      refusedTurn(questions.unsupported, REFUSED.en),
      answeredTurn(questions.sheet, [
        { text: sentences.tariff, cites: [sheetCitation] },
      ]),
    ],
  },
  {
    // What `startsConversation` starts: reopened by Back, or a reload.
    thread_id: threads.started,
    updated_at: "2026-12-06T18:00:00Z",
    turns: [
      answeredTurn(questions.startsConversation, [
        { text: sentences.lost2023, cites: [citation("P1", 4)] },
      ]),
    ],
  },
  {
    thread_id: threads.arabic,
    updated_at: "2026-12-06T14:05:00Z",
    turns: [
      answeredTurn(questions.arabic, [
        { text: sentences.arabicLeakage, cites: [citation("P1", 4)] },
      ]),
    ],
  },
];
