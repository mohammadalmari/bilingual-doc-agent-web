import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { SheetTable } from "@/components/chat/sheet-table";

const text = {
  loading: "Loading the document",
  failed: "The document could not be loaded.",
  rowNumber: "Row",
  noRows: "The cited rows are empty in the sheet.",
  truncated: "Only the first rows of the cited range are shown.",
};

const rows = {
  first_row: 3,
  last_row: 6,
  columns: [
    { header: "المحافظة", type: "text" },
    { header: "Change", type: "numeric" },
  ],
  rows: [
    { source_row: 3, values: ["Irbid", 0.04] },
    { source_row: 4, values: ["الزرقاء", -0.2] },
  ],
  truncated: false,
};

function answerWith(status: number, body: unknown) {
  const fetch = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function show(onSessionEnded = () => {}) {
  return render(
    <SheetTable
      url="/api/documents/water-tariffs-2023/sheets/Tariffs/rows?first_row=3&last_row=6"
      label="Water Tariffs 2023 · Tariffs · rows 3–6"
      text={text}
      onSessionEnded={onSessionEnded}
    />
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SheetTable", () => {
  it("asks this app's own route for the rows", async () => {
    const fetch = answerWith(200, rows);

    show();

    await screen.findByRole("table");
    expect(fetch).toHaveBeenCalledWith(
      "/api/documents/water-tariffs-2023/sheets/Tariffs/rows?first_row=3&last_row=6",
      expect.anything()
    );
  });

  it("shows each row under the sheet's headers, with its number in the sheet", async () => {
    answerWith(200, rows);

    show();

    const table = await screen.findByRole("table");
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent)
    ).toEqual(["Row", "المحافظة", "Change"]);
    const zarqa = within(table).getByRole("row", { name: /الزرقاء/ });
    expect(
      within(zarqa)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toEqual(["الزرقاء", "-0.2"]);
    expect(within(zarqa).getByRole("rowheader")).toHaveTextContent("4");
  });

  it("keeps a negative number left to right", async () => {
    answerWith(200, rows);

    show();

    // Drawn right to left, `-0.2` would read `0.2-`.
    expect(await screen.findByText("-0.2")).toHaveAttribute("dir", "ltr");
  });

  it("says when the range has more rows than were sent", async () => {
    answerWith(200, { ...rows, truncated: true });

    show();

    expect(await screen.findByText(text.truncated)).toBeInTheDocument();
  });

  it("does not say so when every row was sent", async () => {
    answerWith(200, rows);

    show();

    await screen.findByRole("table");
    expect(screen.queryByText(text.truncated)).not.toBeInTheDocument();
  });

  it("says the cited rows are empty when the sheet has none of them", async () => {
    answerWith(200, { ...rows, rows: [] });

    show();

    expect(await screen.findByText(text.noRows)).toHaveAttribute(
      "role",
      "status"
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it.each([
    ["a sheet the API has no table for", 404, { error: "No sheet" }],
    ["an answer that is not rows", 200, { rows: "<b>bold</b>" }],
  ])(
    "says the document could not be loaded for %s",
    async (_name, status, body) => {
      answerWith(status, body);

      show();

      expect(await screen.findByRole("alert")).toHaveTextContent(text.failed);
    }
  );

  it("ends the session's work when the session has ended", async () => {
    answerWith(401, { error: "Sign in first." });
    const onSessionEnded = vi.fn();

    show(onSessionEnded);

    await screen.findByRole("alert");
    expect(onSessionEnded).toHaveBeenCalledOnce();
  });
});
