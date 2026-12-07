/**
 * The citation panel: a chip opens the cited PDF at the cited page, beside
 * the chat, in the interface's direction.
 */
import { expect, test } from "@playwright/test";

import { pageText } from "./documents.ts";
import { labelledCitation, questions } from "./mocks.ts";
import {
  ask,
  conversation,
  interfaceText,
  labelledChip,
  languages,
  openLabelledCitation,
} from "./pages.ts";

for (const language of languages) {
  const text = interfaceText[language];

  test.describe(`in the ${language} interface`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}`);
    });

    test("pressing a chip opens the document at the cited page", async ({
      page,
    }) => {
      await openLabelledCitation(page, language);

      const panel = page.getByRole("dialog");
      await expect(panel.getByText(text.title)).toBeVisible();
      await expect(panel.getByText(text.labelledPage)).toBeVisible();
      // The cited page is the file's third. pdf.js draws only the pages in
      // view, so the first, being scrolled past, has no text drawn.
      await expect(panel.getByText(pageText(3))).toBeInViewport();
      await expect(panel.getByText(pageText(1))).not.toBeInViewport();
    });

    test("the panel takes its direction and its side from the page", async ({
      page,
    }) => {
      await openLabelledCitation(page, language);

      const panel = page.getByRole("dialog");
      await expect(panel).toHaveCSS("direction", text.direction);
      // At the end of the line: the right in English, the left in Arabic.
      // Polled: the panel slides in from that side.
      const width = page.viewportSize()!.width;
      await expect
        .poll(async () => {
          const box = (await panel.boundingBox())!;
          return language === "ar" ? box.x : width - (box.x + box.width);
        })
        .toBe(0);
    });

    test("the panel's edge is drawn beside the chat, not against the screen", async ({
      page,
    }) => {
      await openLabelledCitation(page, language);

      const panel = page.getByRole("dialog");
      // The inner edge: the left in English, the right in Arabic.
      const [inner, outer] =
        language === "ar"
          ? ["border-right-width", "border-left-width"]
          : ["border-left-width", "border-right-width"];
      await expect(panel).not.toHaveCSS(inner, "0px");
      await expect(panel).toHaveCSS(outer, "0px");
    });

    test("a session that has ended sends the visitor to sign in", async ({
      page,
      context,
    }) => {
      await ask(page, language, questions.labelled);
      await expect(labelledChip(page, language)).toBeVisible();

      await context.clearCookies();
      await labelledChip(page, language).click();

      await expect(page).toHaveURL(`/${language}/sign-in`);
    });

    test("hovering a chip previews the cited passage without asking for anything", async ({
      page,
    }) => {
      await ask(page, language, questions.labelled);
      await expect(conversation(page).getByRole("status")).toBeHidden();
      const asked: string[] = [];
      page.on("request", (request) => asked.push(request.url()));

      await labelledChip(page, language).hover();

      // The passage is also the chip's description, which is not shown.
      await expect(
        page.getByText(labelledCitation.snippet).filter({ visible: true })
      ).toBeVisible();
      expect(asked).toEqual([]);
    });

    test("a document that cannot be loaded says so in the panel", async ({
      page,
    }) => {
      await ask(page, language, questions.missingDocument);

      await conversation(page).getByRole("button").click();

      await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
        text.documentFailed
      );
    });

    test("closing the panel returns to the chip that opened it", async ({
      page,
    }) => {
      await ask(page, language, questions.labelled);
      const chip = labelledChip(page, language);
      await chip.focus();

      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: text.closeDocument }).click();

      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(chip).toBeFocused();
    });

    test("closing the panel after the answer was replaced returns to the question box", async ({
      page,
    }) => {
      // This stream holds back its final event: the chip is opened while
      // it is still the streamed one.
      const answered = page.waitForResponse("**/api/questions");
      await ask(page, language, questions.english);
      const chip = conversation(page).getByRole("button", {
        name: text.page(4),
      });
      await chip.focus();
      const opener = await chip.elementHandle();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toBeVisible();
      // The final answer replaces the streamed one, and the chip with it.
      await (await answered).finished();
      await expect
        .poll(() => opener!.evaluate((element) => element.isConnected))
        .toBe(false);

      await page.getByRole("button", { name: text.closeDocument }).click();

      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(page.getByLabel(text.questionLabel)).toBeFocused();
    });
  });
}

test("the document is fetched from this app, never from the API", async ({
  page,
  baseURL,
}) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  await page.goto("/en");

  await openLabelledCitation(page, "en");
  await expect(page.getByText(pageText(3))).toBeInViewport();

  const origin = new URL(baseURL!).origin;
  // Only addresses on a network: a `data:` or `blob:` one goes nowhere.
  const elsewhere = asked.filter(
    (url) => /^https?:/.test(url) && new URL(url).origin !== origin
  );
  expect(elsewhere).toEqual([]);
  expect(asked).toContain(`${origin}/api/documents/annual-report-2023/file`);
});

test("the document is fetched a range at a time, not whole", async ({
  page,
}) => {
  const ranges: (string | undefined)[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/documents/annual-report-2023/file")) {
      ranges.push(request.headers()["range"]);
    }
  });
  await page.goto("/en");

  await openLabelledCitation(page, "en");
  await expect(page.getByText(pageText(3))).toBeInViewport();

  // The file is more than one range long: the start, then at least the
  // end, where a PDF keeps its index.
  expect(ranges.length).toBeGreaterThan(1);
  expect(ranges.every((range) => /^bytes=\d+-\d+$/.test(range ?? ""))).toBe(
    true
  );
});
