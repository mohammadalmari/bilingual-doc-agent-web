import { isolateNumbers } from "@/lib/direction";

/**
 * Text from a person, a document or the model, with each number isolated:
 * it keeps its place in a sentence that runs the other way. Rendered as
 * text only.
 */
export function MessageText({ text }: { text: string }) {
  return isolateNumbers(text).map((piece, index) =>
    piece.type === "number" ? (
      // Pieces come from the same text in the same order every render.
      <bdi key={index}>{piece.text}</bdi>
    ) : (
      piece.text
    )
  );
}
