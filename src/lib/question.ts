/**
 * The limits on a question. They mirror `QuestionRequest` in the API's
 * `app/answering/router.py`: the web app refuses what the API would refuse,
 * before forwarding anything.
 */
export const MAX_QUESTION_CHARACTERS = 2000;

/**
 * The question in a request's body, trimmed, or null when the body is not
 * `{ "question": "..." }` with between 1 and 2000 characters.
 */
export function parseQuestion(body: unknown): string | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }
  const question = (body as Record<string, unknown>).question;
  if (typeof question !== "string") {
    return null;
  }
  const trimmed = question.trim();
  // Spread counts characters as the API does, not UTF-16 units.
  const characters = [...trimmed].length;
  if (characters < 1 || characters > MAX_QUESTION_CHARACTERS) {
    return null;
  }
  return trimmed;
}
