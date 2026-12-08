import { isThreadId } from "@/lib/stream-contract";

/**
 * The limits on a question. They mirror `QuestionRequest` in the API's
 * `app/answering/router.py`: the web app refuses what the API would refuse,
 * before forwarding anything.
 */
export const MAX_QUESTION_CHARACTERS = 2000;

/**
 * A question to ask, and the conversation it continues: null for a
 * question that starts one.
 */
export type QuestionRequest = { question: string; threadId: string | null };

/**
 * The question in a request's body, trimmed, with the conversation it
 * continues. Null when the body is not `{ "question": "..." }` with between
 * 1 and 2000 characters, and a `thread_id` that is a thread id, null, or
 * absent.
 */
export function parseQuestion(body: unknown): QuestionRequest | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }
  const { question, thread_id } = body as Record<string, unknown>;
  if (!(
    thread_id === undefined ||
    thread_id === null ||
    isThreadId(thread_id)
  )) {
    return null;
  }
  if (typeof question !== "string") {
    return null;
  }
  const trimmed = question.trim();
  // Spread counts characters as the API does, not UTF-16 units.
  const characters = [...trimmed].length;
  if (characters < 1 || characters > MAX_QUESTION_CHARACTERS) {
    return null;
  }
  return { question: trimmed, threadId: thread_id ?? null };
}
