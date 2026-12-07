import { expect, test } from "@playwright/test";

import {
  FAILED,
  markup,
  OVERRIDE,
  questions,
  REFUSED,
  sentences,
} from "./mocks.ts";
import { ask, conversation, interfaceText, languages } from "./pages.ts";

// The recorded streams that are looked at mid-stream wait a second and a
// half before their last event. While the step is still shown, the answer
// has not ended.

for (const language of languages) {
  const text = interfaceText[language];

  test.describe(`in the ${language} interface`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${language}`);
    });

    test("the page reads in the interface language's direction", async ({
      page,
    }) => {
      await expect(page.locator("html")).toHaveAttribute("dir", text.direction);
      await expect(
        page.getByRole("heading", { name: text.heading })
      ).toBeVisible();
    });

    test("the answer's text appears while it is still being written", async ({
      page,
    }) => {
      await ask(page, language, questions.english);

      await expect(
        conversation(page).getByText(sentences.network)
      ).toBeVisible();
      await expect(conversation(page).getByRole("status")).toBeVisible();
    });

    test("the step being run is shown until the answer is complete", async ({
      page,
    }) => {
      await ask(page, language, questions.english);

      const step = conversation(page).getByRole("status");
      await expect(step).toHaveText(text.answering);
      await expect(step).toBeHidden();
      await expect(
        conversation(page).getByText(sentences.network)
      ).toBeVisible();
    });

    test("a chip with the document's title and page appears for each citation", async ({
      page,
    }) => {
      await ask(page, language, questions.english);

      // Before the answer ends: the chips come from the citation events.
      await expect(conversation(page).getByText(text.page(4))).toBeVisible();
      await expect(conversation(page).getByText(text.page(7))).toBeVisible();
      await expect(conversation(page).getByRole("status")).toBeVisible();
    });

    test("the final answer replaces the text already streamed", async ({
      page,
    }) => {
      await ask(page, language, questions.withdrawn);

      const withdrawn = conversation(page).getByText(sentences.withdrawn);
      await expect(withdrawn).toBeVisible();
      await expect(withdrawn).toBeHidden();
      await expect(
        conversation(page).getByText(sentences.leakage)
      ).toBeVisible();
      await expect(conversation(page).getByText(text.page(4))).toBeVisible();
    });

    test("a refusal replaces the text already streamed, and its chips", async ({
      page,
    }) => {
      await ask(page, language, questions.refusedAfterStreaming);

      const withdrawn = conversation(page).getByText(sentences.withdrawn);
      const chip = conversation(page).getByText(text.page(9));
      await expect(withdrawn).toBeVisible();
      await expect(chip).toBeVisible();
      const refusal = conversation(page).getByRole("note");
      await expect(refusal).toContainText(text.refusalTitle);
      await expect(refusal).toContainText(REFUSED.en);
      await expect(withdrawn).toBeHidden();
      await expect(chip).toBeHidden();
    });

    test("an error shows its message in place of the text streamed before it", async ({
      page,
    }) => {
      await ask(page, language, questions.failsMidway);

      const partial = conversation(page).getByText(sentences.partial);
      await expect(partial).toBeVisible();
      const alert = conversation(page).getByRole("alert");
      await expect(alert).toContainText(text.errorTitle);
      await expect(alert).toContainText(FAILED);
      await expect(partial).toBeHidden();
    });

    test("a stream that stops without an ending is a failure, not half an answer", async ({
      page,
    }) => {
      await ask(page, language, questions.cutOff);

      const partial = conversation(page).getByText(sentences.partial);
      await expect(partial).toBeVisible();
      await expect(conversation(page).getByRole("alert")).toContainText(
        text.failed
      );
      await expect(partial).toBeHidden();
    });

    test("an API that is down is a failure said in the interface language", async ({
      page,
    }) => {
      await ask(page, language, questions.unavailable);

      await expect(conversation(page).getByRole("alert")).toContainText(
        text.failed
      );
    });
  });
}

test("a refusal is told apart from an answer and from an error", async ({
  page,
}) => {
  await page.goto("/en");

  await ask(page, "en", questions.unsupported);

  await expect(conversation(page).getByRole("status")).toHaveText(
    interfaceText.en.searching
  );
  const refusal = conversation(page).getByRole("note");
  await expect(refusal).toContainText(interfaceText.en.refusalTitle);
  await expect(refusal).toContainText(REFUSED.en);
  await expect(conversation(page).getByRole("status")).toBeHidden();
  await expect(conversation(page).getByRole("alert")).toHaveCount(0);
  // An answer is a paragraph of its own; the only one here is the question.
  await expect(conversation(page).getByRole("paragraph")).toHaveCount(1);
});

for (const [language, question, refused, direction] of [
  ["en", questions.unsupportedArabic, REFUSED.ar, "rtl"],
  ["ar", questions.unsupported, REFUSED.en, "ltr"],
] as const) {
  test(`a refusal is in the question's language and reads in its direction, in the ${language} interface`, async ({
    page,
  }) => {
    await page.goto(`/${language}`);

    await ask(page, language, question);

    const refusal = conversation(page).getByRole("note");
    await expect(refusal).toContainText(interfaceText[language].refusalTitle);
    await expect(refusal.getByText(refused)).toHaveCSS("direction", direction);
  });
}

test("an English answer in the Arabic interface reads left to right", async ({
  page,
}) => {
  await page.goto("/ar");

  await ask(page, "ar", questions.english);

  const answer = conversation(page)
    .getByRole("paragraph")
    .filter({ hasText: sentences.leakage });
  await expect(answer).toHaveCSS("direction", "ltr");
  // Its chip is laid out as the interface is, title first from the right.
  await expect(
    conversation(page).getByText(interfaceText.ar.page(4))
  ).toHaveCSS("direction", "rtl");
});

test("an Arabic answer in the English interface reads right to left", async ({
  page,
}) => {
  await page.goto("/en");

  await ask(page, "en", questions.arabic);

  const answer = conversation(page)
    .getByRole("paragraph")
    .filter({ hasText: sentences.arabicLeakage });
  await expect(answer).toHaveCSS("direction", "rtl");
  await expect(
    conversation(page).getByRole("paragraph").filter({
      hasText: questions.arabic,
    })
  ).toHaveCSS("direction", "rtl");
});

for (const language of languages) {
  test(`a mixed sentence keeps its chips and numbers in order, in the ${language} interface`, async ({
    page,
  }) => {
    await page.goto(`/${language}`);

    await ask(page, language, questions.mixed);
    await expect(conversation(page).getByRole("status")).toBeHidden();

    // Where each piece is drawn. The answer is Arabic, so it reads from the
    // right: each piece is drawn left of the one before, or on a line below.
    const answer = conversation(page)
      .getByRole("paragraph")
      .filter({ hasText: sentences.mixedNetwork });
    const left = (piece: string) =>
      answer.evaluate((paragraph, piece) => {
        const walker = document.createTreeWalker(
          paragraph,
          NodeFilter.SHOW_TEXT
        );
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const at = node.textContent!.indexOf(piece);
          if (at >= 0) {
            const range = document.createRange();
            range.setStart(node, at);
            range.setEnd(node, at + piece.length);
            const { left, top } = range.getBoundingClientRect();
            return { left, top };
          }
        }
        throw new Error(`${piece} is not in the answer`);
      }, piece);
    const chip = async (cited: number) => {
      const box = (await conversation(page)
        .getByText(interfaceText[language].page(cited))
        .boundingBox())!;
      return { left: box.x, top: box.y };
    };

    const order = [
      await left("Northern Plant"),
      await left("18"),
      await left("بالمئة"),
      await left("2023"),
      await chip(4),
      await left("وامتدت"),
      await left("120"),
      await chip(7),
    ];
    // A chip is a little higher than the text beside it: only a difference
    // of more than that is another line.
    const reading = (
      a: { left: number; top: number },
      b: { left: number; top: number }
    ) => (Math.abs(a.top - b.top) > 8 ? a.top - b.top : b.left - a.left);
    expect(order).toEqual([...order].sort(reading));
  });
}

test("markup in an answer or a title is shown as text, not run", async ({
  page,
}) => {
  await page.goto("/en");

  await ask(page, "en", questions.markup);

  await expect(conversation(page).getByText(markup.text)).toBeVisible();
  await expect(conversation(page).getByText(markup.title)).toBeVisible();
  await expect(conversation(page).locator("img, script, b")).toHaveCount(0);
  await expect(page).not.toHaveTitle("broken");
});

test("the browser talks only to the web app", async ({ page, baseURL }) => {
  const origins = new Set<string>();
  const posts: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    origins.add(url.origin);
    if (request.method() === "POST") {
      posts.push(url.pathname);
    }
  });
  await page.goto("/en");

  await ask(page, "en", questions.arabic);
  await expect(
    conversation(page).getByText(interfaceText.en.page(4))
  ).toBeVisible();

  expect([...origins]).toEqual([new URL(baseURL!).origin]);
  expect(posts).toEqual(["/api/questions"]);
});

test("Enter sends the question, and Shift+Enter starts a new line in it", async ({
  page,
}) => {
  await page.goto("/en");
  const box = page.getByLabel(interfaceText.en.questionLabel);

  await box.pressSequentially("What does the report");
  await box.press("Shift+Enter");
  await expect(conversation(page).getByRole("paragraph")).toHaveCount(0);
  await box.pressSequentially("say about leakage?");
  await box.press("Enter");

  // Both lines went as one question: this is the answer recorded for it.
  await expect(
    conversation(page).getByText(interfaceText.en.page(4))
  ).toBeVisible();
  // Ready for the next question: emptied, and still where the typing goes.
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
});

test("a question cannot be sent empty, or while an answer is on its way", async ({
  page,
}) => {
  await page.goto("/en");
  const box = page.getByLabel(interfaceText.en.questionLabel);
  const send = page.getByRole("button", { name: interfaceText.en.send });

  await expect(send).toBeDisabled();
  await box.fill("   ");
  await expect(send).toBeDisabled();

  await box.fill(questions.english);
  await send.click();
  // Send is disabled now; focus goes back to where the typing is done.
  await expect(box).toBeFocused();
  await box.fill(questions.arabic);
  await expect(conversation(page).getByRole("status")).toBeVisible();
  await expect(send).toBeDisabled();

  await expect(conversation(page).getByRole("status")).toBeHidden();
  await expect(send).toBeEnabled();
});

for (const [language, cited] of [
  ["en", "page 112"],
  ["ar", "صفحة 112"],
] as const) {
  test(`a chip with a long title is cut short to fit a narrow screen, in ${language}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`/${language}`);

    await ask(page, language, questions.longTitle);

    // The chip is the element around its page. Wider than the screen, it
    // would be clipped, and the title's end or the page with it.
    const chip = conversation(page).getByText(cited).locator("..");
    await expect(chip).toBeInViewport({ ratio: 1 });
    await expect(chip).toContainText(cited);
  });
}

test("a direction override in an answer cannot move a chip to another sentence", async ({
  page,
}) => {
  await page.goto("/en");

  await ask(page, "en", questions.override);
  await expect(conversation(page).getByRole("status")).toBeHidden();

  // Both sentences and both chips fit on one line at this width. The chip
  // of the first sentence must still be drawn before the second's.
  const first = await conversation(page)
    .getByText(interfaceText.en.page(4))
    .boundingBox();
  const second = await conversation(page)
    .getByText(interfaceText.en.page(7))
    .boundingBox();
  expect(first!.y).toBe(second!.y);
  expect(first!.x).toBeLessThan(second!.x);
  await expect(
    conversation(page).getByRole("paragraph").last()
  ).not.toContainText(OVERRIDE);
});

test("a question as long as is allowed leaves the page on one screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/en");

  await page
    .getByLabel(interfaceText.en.questionLabel)
    .fill("How much water was lost? ".repeat(80));

  await expect(
    page.getByRole("heading", { name: interfaceText.en.heading })
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("button", { name: interfaceText.en.send })
  ).toBeInViewport({ ratio: 1 });
});

test("a click beside Send puts the cursor in the question box", async ({
  page,
}) => {
  await page.goto("/en");
  const send = page.getByRole("button", { name: interfaceText.en.send });
  const button = (await send.boundingBox())!;

  // The strip Send sits in shows a text cursor all along its width.
  await page.mouse.click(button.x - 200, button.y + button.height / 2);

  await expect(page.getByLabel(interfaceText.en.questionLabel)).toBeFocused();
});
