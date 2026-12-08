import type { InterfaceLanguage } from "@/lib/interface-language";
import type {
  Citation,
  PageLocator,
  SheetLocator,
} from "@/lib/stream-contract";

/**
 * A citation's document title as shown: in the interface language when the
 * document has a title in it, else in the other, else its id. `language` is
 * the language the title is in, for a screen reader to pick its voice; none
 * for an id.
 */
export function shownTitle(
  citation: Citation,
  language: InterfaceLanguage
): { text: string; language?: InterfaceLanguage } {
  const { en, ar } = citation.document_title;
  const [first, second] =
    language === "ar"
      ? ([
          ["ar", ar],
          ["en", en],
        ] as const)
      : ([
          ["en", en],
          ["ar", ar],
        ] as const);
  for (const [titleLanguage, title] of [first, second]) {
    if (title !== null && title.trim() !== "") {
      return { text: title, language: titleLanguage };
    }
  }
  return { text: citation.document_id };
}

const ARABIC_INDIC = /[٠-٩]/g;
const EASTERN_ARABIC_INDIC = /[۰-۹]/g;

function westernDigits(text: string): string {
  return text
    .replace(ARABIC_INDIC, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(EASTERN_ARABIC_INDIC, (digit) =>
      String(digit.charCodeAt(0) - 0x06f0)
    );
}

/**
 * How a page is named to a person. The physical page always; the page
 * label beside it when the document prints one that says something else
 * (`iv`, or `12` on the file's 14th page). A label that is the physical
 * page's own number, in any digits, adds nothing and is left out.
 *
 * `text.page` has `{page}` where the number goes; `text.pageWithLabel` has
 * `{label}` too.
 */
export function pageName(
  locator: PageLocator,
  text: { page: string; pageWithLabel: string }
): string {
  const page = String(locator.page);
  const label = locator.page_label?.trim() ?? "";
  if (label === "" || westernDigits(label) === page) {
    return text.page.replace("{page}", page);
  }
  return text.pageWithLabel.replace("{label}", label).replace("{page}", page);
}

/**
 * A sheet locator's rows as numbers: `4–9`, or `4` for one row. Shown
 * isolated left to right: in a right-to-left line, `4–9` is drawn `9–4`.
 */
export function rowRange(locator: SheetLocator): string {
  return locator.first_row === locator.last_row
    ? String(locator.first_row)
    : `${locator.first_row}–${locator.last_row}`;
}

/**
 * The dictionary's entry for a sheet locator's rows, with `{range}` where
 * `rowRange` goes: one row is named as one.
 */
export function rowsTemplate(
  locator: SheetLocator,
  text: { row: string; rows: string }
): string {
  return locator.first_row === locator.last_row ? text.row : text.rows;
}

/** A sheet locator's rows, named to a person: `rows 4–9`. */
export function rowsName(
  locator: SheetLocator,
  text: { row: string; rows: string }
): string {
  return rowsTemplate(locator, text).replace("{range}", rowRange(locator));
}
