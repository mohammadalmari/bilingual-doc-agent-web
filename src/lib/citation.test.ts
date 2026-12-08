import { describe, expect, it } from "vitest";

import { pageName, rowsName, shownTitle } from "@/lib/citation";
import type {
  Citation,
  PageLocator,
  SheetLocator,
} from "@/lib/stream-contract";

const text = {
  page: "page {page}",
  pageWithLabel: "page {label} (page {page} of the file)",
};

function locator(page: number, page_label: string | null): PageLocator {
  return { type: "page", page, page_label };
}

describe("pageName", () => {
  it.each([
    ["no label", locator(4, null), "page 4"],
    ["an empty label", locator(4, "  "), "page 4"],
    ["a label that is the page's own number", locator(4, "4"), "page 4"],
    ["the page's number in Arabic-Indic digits", locator(12, "١٢"), "page 12"],
    ["the page's number in Persian digits", locator(12, "۱۲"), "page 12"],
    ["a roman numeral", locator(4, "iv"), "page iv (page 4 of the file)"],
    [
      "another number than the page's",
      locator(14, "12"),
      "page 12 (page 14 of the file)",
    ],
    [
      "another number in Arabic-Indic digits",
      locator(14, "١٢"),
      "page ١٢ (page 14 of the file)",
    ],
  ])("names a page with %s", (_name, cited, named) => {
    expect(pageName(cited, text)).toBe(named);
  });
});

function citation(title: Citation["document_title"]): Citation {
  return {
    handle: "P1",
    document_id: "annual-report-2023",
    document_title: title,
    locator: locator(4, null),
    snippet: "",
  };
}

describe("shownTitle", () => {
  it.each([
    [
      "both titles, in English",
      "en",
      { en: "Report", ar: "تقرير" },
      "Report",
      "en",
    ],
    [
      "both titles, in Arabic",
      "ar",
      { en: "Report", ar: "تقرير" },
      "تقرير",
      "ar",
    ],
    [
      "an English title only, in Arabic",
      "ar",
      { en: "Report", ar: null },
      "Report",
      "en",
    ],
    [
      "an Arabic title only, in English",
      "en",
      { en: null, ar: "تقرير" },
      "تقرير",
      "ar",
    ],
    [
      "an empty title in the interface's language",
      "ar",
      { en: "Report", ar: " " },
      "Report",
      "en",
    ],
  ] as const)(
    "picks the title for %s",
    (_name, language, title, text, titleLanguage) => {
      expect(shownTitle(citation(title), language)).toEqual({
        text,
        language: titleLanguage,
      });
    }
  );

  it("falls back to the document's id when it has no title", () => {
    expect(shownTitle(citation({ en: null, ar: null }), "en")).toEqual({
      text: "annual-report-2023",
    });
  });
});

function sheet(first_row: number, last_row: number): SheetLocator {
  return { type: "sheet", sheet: "Tariffs", first_row, last_row };
}

describe("rowsName", () => {
  const rows = { row: "row {range}", rows: "rows {range}" };

  it.each([
    ["a range", sheet(4, 9), "rows 4–9"],
    ["one row", sheet(4, 4), "row 4"],
  ])("names %s", (_name, cited, named) => {
    expect(rowsName(cited, rows)).toBe(named);
  });
});
