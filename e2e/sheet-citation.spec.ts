/**
 * Sheet citations: a chip names the sheet and its rows, and opens those
 * rows as a table in the citation panel, fetched through this app.
 */
import { expect, type Locator, type Page, test } from "@playwright/test";

import { spreadsheetId, tariffSheetName } from "./documents.ts";
import { questions } from "./mocks.ts";
import {
  ask,
  conversation,
  interfaceText,
  languages,
  openSheetCitation,
  sheetChip,
} from "./pages.ts";
import { signedOut } from "./settings.ts";

/** The text of each cell of the panel's table, row by row. */
async function tableText(page: Page) {
  const table = page.getByRole("dialog").getByRole("table");
  return table
    .getByRole("row")
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll("th, td")].map((cell) =>
          (cell.textContent ?? "").trim()
        )
      )
    );
}

/**
 * Whether an element's text is drawn with its first character left of its
 * last: where a person sees them, whatever the markup says.
 */
async function drawnLeftToRight(element: Locator) {
  return element.evaluate((node) => {
    const text = node.firstChild!;
    const at = (offset: number) => {
      const range = document.createRange();
      range.setStart(text, offset);
      range.setEnd(text, offset + 1);
      return range.getBoundingClientRect().x;
    };
    return at(0) < at(text.textContent!.length - 1);
  });
}

for (const language of languages) {
  const text = interfaceText[language];

  test.describe(`in the ${language} interface`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}`);
    });

    test("a sheet chip names the document, the sheet and its rows", async ({
      page,
    }) => {
      await ask(page, language, questions.sheet);

      await expect(sheetChip(page, language)).toBeVisible();
    });

    test("pressing a sheet chip shows the cited rows under the sheet's headers", async ({
      page,
    }) => {
      const asked = page.waitForRequest((request) =>
        request.url().includes("/sheets/")
      );

      await openSheetCitation(page, language);

      const panel = page.getByRole("dialog");
      await expect(panel.getByText(text.sheetTitle)).toBeVisible();
      await expect(panel.getByText(text.sheetRows)).toBeVisible();
      // Rows 3 to 6, of which the sheet left 5 empty.
      expect(await tableText(page)).toEqual([
        [text.rowNumber, "المحافظة", "Tariff (JOD/m³)", "التغير"],
        ["3", "Irbid", "0.98", "0.04"],
        ["4", "الزرقاء", "1.1", "-0.2"],
        ["6", "العقبة", "0.87", "0"],
      ]);
      // Through this app, never the API.
      expect(new URL((await asked).url()).origin).toBe(
        new URL(page.url()).origin
      );
    });

    test("the table reads in the interface's direction, with numbers in order", async ({
      page,
    }) => {
      await openSheetCitation(page, language);

      const panel = page.getByRole("dialog");
      await expect(panel.getByRole("table")).toHaveCSS(
        "direction",
        text.direction
      );
      // The first column, the row's number, is at the start of the line.
      const rowHeader = (await panel
        .getByRole("columnheader", { name: text.rowNumber })
        .boundingBox())!;
      const lastHeader = (await panel
        .getByRole("columnheader", { name: "التغير" })
        .boundingBox())!;
      expect(rowHeader.x < lastHeader.x).toBe(language === "en");
      // Unisolated in a right-to-left line, `-0.2` is drawn `0.2-`, and
      // the range `3–6` is drawn `6–3`.
      expect(await drawnLeftToRight(panel.getByText("-0.2"))).toBe(true);
      expect(await drawnLeftToRight(panel.getByText("3–6"))).toBe(true);
    });

    test("a sheet that cannot be loaded says so in the panel", async ({
      page,
    }) => {
      await ask(page, language, questions.missingSheet);

      await conversation(page).getByRole("button").click();

      await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
        text.documentFailed
      );
    });
  });
}

test.describe("a sheet's rows", () => {
  const address = `/api/documents/${spreadsheetId}/sheets/${encodeURIComponent(tariffSheetName)}/rows`;

  test("are fetched through this app, as the panel shows them", async ({
    request,
  }) => {
    const response = await request.get(`${address}?first_row=2&last_row=3`);

    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toMatchObject({
      first_row: 2,
      last_row: 3,
      rows: [
        { source_row: 2, values: ["عمّان", 1.25, -0.15] },
        { source_row: 3, values: ["Irbid", 0.98, 0.04] },
      ],
      truncated: false,
    });
  });

  test.describe("for a visitor who has not signed in", () => {
    test.use({ storageState: signedOut });

    test("are refused", async ({ request }) => {
      const response = await request.get(`${address}?first_row=2&last_row=3`);

      expect(response.status()).toBe(401);
    });
  });

  for (const [name, query] of [
    ["no rows", ""],
    ["rows that end before they start", "?first_row=6&last_row=3"],
    ["a row 0", "?first_row=0&last_row=3"],
    ["a row that is not a number", "?first_row=2&last_row=3;DROP"],
  ] as const) {
    test(`are refused for ${name}, before the API is asked`, async ({
      request,
    }) => {
      const response = await request.get(`${address}${query}`);

      // The stand-in refuses such a range with a 422, which would come
      // back as a 502.
      expect(response.status()).toBe(400);
    });
  }

  for (const [name, path] of [
    [
      // Decoded, it would be two segments of the API's path.
      "a sheet name with a slash in it",
      `/api/documents/${spreadsheetId}/sheets/2023%2F24/rows`,
    ],
    ["a document id in capitals", `/api/documents/Water-Tariffs/sheets/x/rows`],
  ] as const) {
    test(`are not found for ${name}, before the API is asked`, async ({
      request,
    }) => {
      const response = await request.get(`${path}?first_row=2&last_row=3`);

      expect(response.status()).toBe(404);
    });
  }

  test("are not found when the API has no such sheet", async ({ request }) => {
    const response = await request.get(
      `/api/documents/${spreadsheetId}/sheets/Archive/rows?first_row=2&last_row=3`
    );

    expect(response.status()).toBe(404);
  });
});
