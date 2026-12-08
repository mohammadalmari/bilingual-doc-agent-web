"use client";

import { useEffect, useRef, useState } from "react";

import { type CellValue, parseSheetRows, type SheetRows } from "@/lib/sheet";

import { MessageText } from "@/components/chat/message-text";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Status =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "shown"; rows: SheetRows };

function Cell({ value }: { value: CellValue }) {
  if (value === null) {
    return null;
  }
  if (typeof value === "number") {
    // A number as the sheet holds it, kept left to right: a minus sign or
    // a decimal point would otherwise move in a right-to-left table.
    return <bdi dir="ltr">{String(value)}</bdi>;
  }
  // Text from the sheet, in its own direction, with its numbers isolated.
  return (
    <bdi>
      <MessageText text={value} />
    </bdi>
  );
}

/**
 * The rows a sheet citation points at, as a table with the sheet's own
 * headers and each row's number in the sheet.
 *
 * `url` is this app's own route, asked with the session cookie. The table
 * reads in the interface's direction; each cell in its own.
 */
export function SheetTable({
  url,
  label,
  text,
  onSessionEnded,
}: {
  url: string;
  // Names the scrolling area for a screen reader.
  label: string;
  text: {
    loading: string;
    failed: string;
    rowNumber: string;
    noRows: string;
    truncated: string;
  };
  // The session ended: trying again would fail the same way.
  onSessionEnded: () => void;
}) {
  const [status, setStatus] = useState<Status>({ phase: "loading" });
  // The caller's latest callback: a new one is no reason to ask again.
  const sessionEnded = useRef(onSessionEnded);
  useEffect(() => {
    sessionEnded.current = onSessionEnded;
  });

  useEffect(() => {
    const stop = new AbortController();
    async function load() {
      const response = await fetch(url, { signal: stop.signal });
      if (response.status === 401) {
        sessionEnded.current();
      }
      if (!response.ok) {
        throw new Error(`The rows answered ${response.status}.`);
      }
      const rows = parseSheetRows(await response.json());
      if (rows === null) {
        throw new Error("The rows are not the shape this panel reads.");
      }
      setStatus({ phase: "shown", rows });
    }
    load().catch(() => {
      if (!stop.signal.aborted) {
        setStatus({ phase: "failed" });
      }
    });
    return () => stop.abort();
  }, [url]);

  if (status.phase !== "shown") {
    return (
      <p
        role={status.phase === "failed" ? "alert" : "status"}
        className="p-6 text-sm text-foreground"
      >
        {status.phase === "failed" ? text.failed : text.loading}
      </p>
    );
  }

  const { columns, rows, truncated } = status.rows;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {rows.length === 0 ? (
        <p role="status" className="p-6 text-sm text-foreground">
          {text.noRows}
        </p>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label={label}
          // One area scrolls both ways, so the keyboard can reach it all:
          // the table's own wrapper would scroll sideways by itself.
          className="min-h-0 flex-1 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>[data-slot=table-container]]:overflow-visible"
        >
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow>
                <TableHead scope="col">{text.rowNumber}</TableHead>
                {columns.map((column, index) => (
                  // Columns come in the sheet's order, every render.
                  <TableHead
                    key={index}
                    scope="col"
                    // Over its numbers, which line up at the end.
                    className={
                      column.type === "numeric" ? "text-end" : undefined
                    }
                  >
                    {/* The sheet's own header, in its own language. */}
                    <bdi>{column.header}</bdi>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.source_row}>
                  <TableHead
                    scope="row"
                    className="text-muted-foreground tabular-nums"
                  >
                    {row.source_row}
                  </TableHead>
                  {row.values.map((value, index) => (
                    <TableCell
                      key={index}
                      className={
                        typeof value === "number"
                          ? "text-end tabular-nums"
                          : undefined
                      }
                    >
                      <Cell value={value} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {truncated && (
        <p className="border-t p-4 text-sm text-foreground">{text.truncated}</p>
      )}
    </div>
  );
}
