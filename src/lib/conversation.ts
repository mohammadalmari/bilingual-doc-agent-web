/**
 * Conversations as the web app reads them: the list of earlier ones, and
 * one with its turns. They mirror `app/conversations/router.py` in the API
 * repo.
 *
 * The app's routes read the API's answers with these, and pass on only
 * what they give; the page reads the routes' answers with the same ones.
 * Anything else is refused whole, never shown in part.
 */
import {
  type Citation,
  isCitation,
  isObject,
  isSentence,
  isThreadId,
  type Report,
  type Sentence,
  shown,
  shownCitation,
  shownReport,
} from "@/lib/stream-contract";

/** An earlier conversation, as the list shows it. */
export type ConversationSummary = {
  thread_id: string;
  // Its first question, as it was asked.
  title: string;
  // When its latest question was answered, as an ISO 8601 time.
  updated_at: string;
};

/** One question of a conversation and its answer, as `final` gave it. */
export type Turn = {
  // As the person wrote it.
  question: string;
  refusal: boolean;
  // The answer, or the refusal's wording.
  answer: string;
  sentences: Sentence[];
  citations: Citation[];
  // A drafted report's sections; null for an answer or a refusal.
  report: Report | null;
};

export type Conversation = { thread_id: string; turns: Turn[] };

function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function summary(value: unknown): ConversationSummary | null {
  if (
    !isObject(value) ||
    !isThreadId(value.thread_id) ||
    typeof value.title !== "string" ||
    !isTime(value.updated_at)
  ) {
    return null;
  }
  return {
    thread_id: value.thread_id,
    title: shown(value.title),
    updated_at: value.updated_at,
  };
}

function turn(value: unknown): Turn | null {
  if (!isObject(value)) {
    return null;
  }
  // `undefined` when it is there and not a report.
  const report = shownReport(value.report);
  if (
    report === undefined ||
    typeof value.question !== "string" ||
    typeof value.refusal !== "boolean" ||
    typeof value.answer !== "string" ||
    !Array.isArray(value.sentences) ||
    !value.sentences.every(isSentence) ||
    !Array.isArray(value.citations) ||
    !value.citations.every(isCitation)
  ) {
    return null;
  }
  return {
    question: shown(value.question),
    refusal: value.refusal,
    answer: shown(value.answer),
    sentences: value.sentences.map(({ text, handles }) => ({
      text: shown(text),
      handles,
    })),
    citations: value.citations.map(shownCitation),
    report,
  };
}

/** The list of conversations, or null when it is not that shape. */
export function parseConversationList(
  value: unknown
): ConversationSummary[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const conversations = value.map(summary);
  return conversations.every((each) => each !== null) ? conversations : null;
}

/** One conversation with its turns, or null when it is not that shape. */
export function parseConversation(value: unknown): Conversation | null {
  if (
    !isObject(value) ||
    !isThreadId(value.thread_id) ||
    !Array.isArray(value.turns)
  ) {
    return null;
  }
  const turns = value.turns.map(turn);
  return turns.every((each) => each !== null)
    ? { thread_id: value.thread_id, turns }
    : null;
}

/** This app's route for the list of conversations. */
export const conversationsUrl = "/api/conversations";

/** This app's route for one conversation. */
export function conversationUrl(threadId: string): string {
  return `/api/conversations/${encodeURIComponent(threadId)}`;
}

/**
 * The thread id in the address of a conversation's page, or null for any
 * other address.
 */
export function threadInPath(path: string, language: string): string | null {
  const prefix = `/${language}/conversations/`;
  if (!path.startsWith(prefix)) {
    return null;
  }
  const rest = path.slice(prefix.length);
  return isThreadId(rest) ? rest : null;
}

/** The page that shows a conversation, in an interface language. */
export function conversationPath(language: string, threadId: string): string {
  return `/${language}/conversations/${encodeURIComponent(threadId)}`;
}
