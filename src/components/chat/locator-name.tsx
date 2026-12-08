import { pageName, rowRange, rowsTemplate } from "@/lib/citation";
import type { Locator } from "@/lib/stream-contract";

/**
 * Where in its document a citation points, as a chip and the panel name
 * it: the page, or the sheet and its rows (`Tariffs · rows 4–9`).
 */
export function LocatorName({
  locator,
  text,
}: {
  locator: Locator;
  // The dictionary's entries: `{page}`, `{label}` and `{range}` go in them.
  text: { page: string; pageWithLabel: string; row: string; rows: string };
}) {
  if (locator.type === "page") {
    return <span>{pageName(locator, text)}</span>;
  }
  const [before, after = ""] = rowsTemplate(locator, text).split("{range}");
  return (
    <>
      {/* The sheet's name, as the workbook writes it, in either language. */}
      <bdi>{locator.sheet}</bdi>
      {" · "}
      <span>
        {before}
        {/* Unisolated in a right-to-left line, `4–9` is drawn `9–4`. */}
        <bdi dir="ltr">{rowRange(locator)}</bdi>
        {after}
      </span>
    </>
  );
}
