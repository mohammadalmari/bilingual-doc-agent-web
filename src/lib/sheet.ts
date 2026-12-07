/**
 * Sheet citations: the rows a sheet locator points at, fetched through this
 * app (ADR 5) and checked before they are shown. Mirrors the API's rows
 * endpoint (`app/documents/router.py`, "The rows of a sheet" in its
 * `docs/features/documents.md`).
 */
import type { SheetLocator } from "@/lib/stream-contract";

export type CellValue = number | string | null;

export type SheetColumn = {
  // The header the sheet gives the column, as written; empty when none.
  header: string;
  // numeric, date, timestamp or text.
  type: string;
};

export type SheetRow = {
  // The row's number in the sheet. Rows left empty in the sheet are not
  // sent, so these can skip.
  source_row: number;
  // In the order of the columns.
  values: CellValue[];
};

export type SheetRows = {
  // The range asked for, cut to the rows the table has.
  first_row: number;
  last_row: number;
  columns: SheetColumn[];
  rows: SheetRow[];
  // The range has more rows than were sent.
  truncated: boolean;
};

// Excel's longest sheet name is 31 characters; this leaves room for other
// workbooks while keeping the API's path short.
const SHEET_NAME_MAX_LENGTH = 100;
// What no workbook puts in a sheet's name (`\ / ? * [ ] :`), and control
// characters. A `/` would also end the path segment the name is put in.
const NOT_IN_SHEET_NAME = /[\\/?*[\]:]|\p{Cc}/u;

/** Whether `value` could be a sheet's name, to put in the API's path. */
export function isSheetName(value: string): boolean {
  return (
    value.trim() !== "" &&
    value.length <= SHEET_NAME_MAX_LENGTH &&
    !NOT_IN_SHEET_NAME.test(value) &&
    // A path segment of dots is a step up or a step nowhere, even encoded:
    // the API would be asked for another path.
    value !== "." &&
    value !== ".."
  );
}

// A row number as a query parameter: from 1, digits only, no leading zero.
const ROW_NUMBER = /^[1-9]\d{0,8}$/;

/** A row number written in a query, or null when it is not one. */
export function rowNumber(value: string | null): number | null {
  return value !== null && ROW_NUMBER.test(value) ? Number(value) : null;
}

/** Where the browser fetches a sheet locator's rows: this app's own route. */
export function sheetRowsUrl(
  documentId: string,
  locator: SheetLocator
): string {
  const query = new URLSearchParams({
    first_row: String(locator.first_row),
    last_row: String(locator.last_row),
  });
  return `/api/documents/${encodeURIComponent(documentId)}/sheets/${encodeURIComponent(locator.sheet)}/rows?${query}`;
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRow(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isCellValue(value: unknown): value is CellValue {
  return (
    value === null ||
    typeof value === "string" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

/**
 * The rows endpoint's answer as this app passes it on, or null when it is
 * not that shape. Only what the panel shows is kept.
 */
export function parseSheetRows(value: unknown): SheetRows | null {
  if (!isObject(value)) {
    return null;
  }
  const { first_row, last_row, columns, rows, truncated } = value;
  if (
    !isRow(first_row) ||
    !isRow(last_row) ||
    typeof truncated !== "boolean" ||
    !Array.isArray(columns) ||
    !Array.isArray(rows)
  ) {
    return null;
  }
  const shownColumns: SheetColumn[] = [];
  for (const column of columns) {
    if (
      !isObject(column) ||
      typeof column.header !== "string" ||
      typeof column.type !== "string"
    ) {
      return null;
    }
    shownColumns.push({ header: column.header, type: column.type });
  }
  const shownRows: SheetRow[] = [];
  for (const row of rows) {
    if (
      !isObject(row) ||
      !isRow(row.source_row) ||
      !Array.isArray(row.values) ||
      row.values.length !== shownColumns.length ||
      !row.values.every(isCellValue)
    ) {
      return null;
    }
    shownRows.push({ source_row: row.source_row, values: row.values });
  }
  return {
    first_row,
    last_row,
    columns: shownColumns,
    rows: shownRows,
    truncated,
  };
}
