/** A piece of a message's text: words, or a number to isolate. */
export type TextPiece = { type: "text" | "number"; text: string };

// Western and Arabic-Indic digits, with the separators that join them
// (`1,200.5`, `2020-2023`, `٣٫٥`) and a percent sign after.
const DIGIT = "[0-9\\u0660-\\u0669\\u06F0-\\u06F9]";
const SEPARATOR = "[.,:/\\-\\u066B\\u066C]";
// Not a number that is part of a word (`A4`, `COVID-19`): there it belongs
// with the letters before it, as the bidirectional algorithm already does.
const NUMBER = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}_./:\\-])${DIGIT}+(?:${SEPARATOR}${DIGIT}+)*[%\\u066A\\u2030]?(?!${SEPARATOR}?[\\p{L}\\p{M}\\p{N}])`,
  "gu"
);

/**
 * A message's text, with each number cut out to be isolated.
 *
 * Unisolated, a number takes the direction of the word before it: in an
 * Arabic sentence, a number after an English name is drawn on that name's
 * far side, and the sentence reads out of order.
 */
export function isolateNumbers(text: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  let from = 0;
  for (const match of text.matchAll(NUMBER)) {
    if (match.index > from) {
      pieces.push({ type: "text", text: text.slice(from, match.index) });
    }
    pieces.push({ type: "number", text: match[0] });
    from = match.index + match[0].length;
  }
  if (from < text.length) {
    pieces.push({ type: "text", text: text.slice(from) });
  }
  return pieces;
}
