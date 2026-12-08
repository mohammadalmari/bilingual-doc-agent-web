import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

import { pageText } from "./documents.ts";
import { markup, questions, reports } from "./mocks.ts";
import { ask, conversation, interfaceText, languages } from "./pages.ts";

// The English report, as the file saves it in each interface language: the
// citations are written out as the chips name them, the rows isolated left
// to right.
const savedReport = {
  en: [
    "## Leakage",
    "",
    "Leakage fell to 18 percent in 2023. (Annual Report 2023, page 4)",
    "",
    "In 2022 it lost 21 percent. (Annual Report 2023, page 5)",
    "",
    "## Tariffs",
    "",
    "The tariff in Irbid is 0.98 JOD per cubic metre. (Water Tariffs 2023, التعرفة 2023 · rows \u20663–6\u2069)",
    "",
  ].join("\n"),
  ar: [
    "## Leakage",
    "",
    "Leakage fell to 18 percent in 2023. (التقرير السنوي 2023، صفحة 4)",
    "",
    "In 2022 it lost 21 percent. (التقرير السنوي 2023، صفحة 5)",
    "",
    "## Tariffs",
    "",
    "The tariff in Irbid is 0.98 JOD per cubic metre. (تعرفة المياه 2023، التعرفة 2023 · الصفوف \u20663–6\u2069)",
    "",
  ].join("\n"),
};

const savedName = { en: "report.md", ar: "تقرير.md" };

for (const language of languages) {
  const text = interfaceText[language];

  test.describe(`in the ${language} interface`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}`);
    });

    test("a report shows its headings and paragraphs, each in the direction of its own text", async ({
      page,
    }) => {
      await ask(page, language, questions.report);
      await ask(page, language, questions.reportArabic);

      const log = conversation(page);
      const [english, arabic] = [reports.english[0], reports.arabic[0]];
      const englishHeading = log.getByRole("heading", {
        name: english.heading,
      });
      const arabicHeading = log.getByRole("heading", { name: arabic.heading });
      await expect(englishHeading).toHaveCSS("direction", "ltr");
      await expect(arabicHeading).toHaveCSS("direction", "rtl");
      await expect(
        log.getByRole("paragraph").filter({
          hasText: english.paragraphs[0].text,
        })
      ).toHaveCSS("direction", "ltr");
      await expect(
        log.getByRole("paragraph").filter({
          hasText: arabic.paragraphs[0].text,
        })
      ).toHaveCSS("direction", "rtl");
      await expect(
        log.getByRole("heading", { name: reports.english[1].heading })
      ).toBeVisible();
      await expect(log.getByText("##")).toHaveCount(0);
    });

    test("a report is shown as sections while it is written, and offered for download once it is final", async ({
      page,
    }) => {
      const download = page.getByRole("button", { name: text.downloadReport });

      await ask(page, language, questions.report);

      // The stand-in holds the stream before its `final`.
      await expect(conversation(page).getByText(text.answering)).toBeVisible();
      await expect(
        conversation(page).getByRole("heading", { name: "Tariffs" })
      ).toBeVisible();
      await expect(download).toBeHidden();
      await expect(download).toBeVisible();
    });

    test("a citation chip inside a report opens the document at the cited page", async ({
      page,
    }) => {
      await ask(page, language, questions.report);
      // The final report's chips, not the streamed ones it replaces.
      await expect(
        page.getByRole("button", { name: text.downloadReport })
      ).toBeVisible();

      await conversation(page)
        .getByRole("button", { name: text.page(5) })
        .click();

      await expect(
        page.getByRole("dialog").getByText(pageText(5))
      ).toBeInViewport();
    });

    test("the download saves the report as Markdown, each citation written out as document and locator", async ({
      page,
    }) => {
      await ask(page, language, questions.report);
      const saving = page.waitForEvent("download");

      await page.getByRole("button", { name: text.downloadReport }).click();

      const saved = await saving;
      expect(saved.suggestedFilename()).toBe(savedName[language]);
      expect(await readFile(await saved.path(), "utf8")).toBe(
        savedReport[language]
      );
    });
  });
}

test("markup in a report is shown as text: no element, no link, no remote image", async ({
  page,
}) => {
  const fetched: string[] = [];
  page.on("request", (request) => fetched.push(request.url()));
  await page.goto("/en");

  await ask(page, "en", questions.reportMarkup);

  const log = conversation(page);
  await expect(log.getByRole("heading", { name: markup.title })).toBeVisible();
  await expect(log.getByText(markup.link, { exact: false })).toBeVisible();
  await expect(log.locator("img, script, b, a")).toHaveCount(0);
  await expect(page).not.toHaveTitle("broken");
  expect(fetched.filter((url) => url.includes("example.com"))).toEqual([]);
});
