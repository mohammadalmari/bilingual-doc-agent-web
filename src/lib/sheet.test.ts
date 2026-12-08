import { describe, expect, it } from "vitest";

import {
  isSheetName,
  parseSheetRows,
  rowNumber,
  sheetRowsUrl,
} from "@/lib/sheet";

describe("isSheetName", () => {
  it.each([
    ["an English name", "Tariffs"],
    ["an Arabic name with a space and digits", "التعرفة 2023"],
    ["a name with dots in it", "v1.2"],
    ["three dots, which are not a step", "..."],
  ])("accepts %s", (_name, value) => {
    expect(isSheetName(value)).toBe(true);
  });

  it.each([
    ["an empty name", ""],
    ["a blank name", "  "],
    ["a step up", ".."],
    ["a step nowhere", "."],
    ["a slash, which ends a path segment", "2023/24"],
    ["a backslash", "a\\b"],
    ["a question mark, which starts a query", "why?"],
    ["a control character", "Tariffs\n"],
    ["a name longer than any workbook's", "a".repeat(101)],
  ])("refuses %s", (_name, value) => {
    expect(isSheetName(value)).toBe(false);
  });
});

describe("rowNumber", () => {
  it.each([
    ["a row", "4", 4],
    ["no value", null, null],
    ["zero", "0", null],
    ["a negative row", "-4", null],
    ["a leading zero", "04", null],
    ["a fraction", "4.5", null],
    ["a number in another notation", "1e3", null],
    ["Arabic-Indic digits", "٤", null],
    ["a number too large to be a row", "1234567890", null],
  ])("reads %s", (_name, value, read) => {
    expect(rowNumber(value)).toBe(read);
  });
});

describe("sheetRowsUrl", () => {
  it("is this app's own route, with the sheet's name as one encoded segment", () => {
    expect(
      sheetRowsUrl("water-tariffs-2023", {
        type: "sheet",
        sheet: "التعرفة 2023",
        first_row: 4,
        last_row: 9,
      })
    ).toBe(
      "/api/documents/water-tariffs-2023/sheets/%D8%A7%D9%84%D8%AA%D8%B9%D8%B1%D9%81%D8%A9%202023/rows?first_row=4&last_row=9"
    );
  });
});

const answered = {
  document_id: "water-tariffs-2023",
  sheet: "Tariffs",
  first_row: 4,
  last_row: 9,
  columns: [
    { name: "governorate", header: "المحافظة", type: "text" },
    { name: "tariff", header: "Tariff", type: "numeric" },
  ],
  rows: [
    { source_row: 4, values: ["Irbid", 0.98] },
    { source_row: 6, values: [null, -0.2] },
  ],
  truncated: false,
};

describe("parseSheetRows", () => {
  it("keeps what the panel shows", () => {
    expect(parseSheetRows(answered)).toEqual({
      first_row: 4,
      last_row: 9,
      columns: [
        { header: "المحافظة", type: "text" },
        { header: "Tariff", type: "numeric" },
      ],
      rows: answered.rows,
      truncated: false,
    });
  });

  it.each([
    ["a list", []],
    ["no columns", { ...answered, columns: undefined }],
    ["a column with no header", { ...answered, columns: [{ type: "text" }] }],
    ["no word on whether rows were left out", { ...answered, truncated: "no" }],
    [
      "a row with fewer values than columns",
      { ...answered, rows: [{ source_row: 4, values: ["Irbid"] }] },
    ],
    [
      "a cell that is an object",
      {
        ...answered,
        rows: [{ source_row: 4, values: [{ html: "<b>" }, 1] }],
      },
    ],
    [
      "a row with no number",
      { ...answered, rows: [{ values: ["Irbid", 0.98] }] },
    ],
  ])("refuses an answer with %s", (_name, value) => {
    expect(parseSheetRows(value)).toBeNull();
  });
});
