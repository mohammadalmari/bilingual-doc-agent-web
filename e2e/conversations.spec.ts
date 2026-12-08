import { expect, test } from "@playwright/test";

import { pageText } from "./documents.ts";
import { questions, REFUSED, sentences, threads } from "./mocks.ts";
import {
  ask,
  conversation,
  conversationList,
  interfaceText,
  languages,
  openConversationList,
  questionBox,
} from "./pages.ts";

// The stand-in API answers `followUp` and `reopenedFollowUp` only when they
// are sent with their conversation's thread id, and `startsConversation`
// only when it is sent with none: sent otherwise, the page shows an error
// instead of the answer.

for (const language of languages) {
  const text = interfaceText[language];

  test.describe(`in the ${language} interface`, () => {
    test("the list shows earlier conversations by their first question, each in its own direction", async ({
      page,
    }) => {
      await page.goto(`/${language}`);

      await openConversationList(page, language);

      const list = conversationList(page, language);
      const english = list.getByRole("link", { name: questions.english });
      const arabic = list.getByRole("link", { name: questions.arabic });
      await expect(english).toBeVisible();
      await expect(arabic).toBeVisible();
      await expect(english.getByText(questions.english)).toHaveCSS(
        "direction",
        "ltr"
      );
      await expect(arabic.getByText(questions.arabic)).toHaveCSS(
        "direction",
        "rtl"
      );
    });

    test("choosing a conversation reopens it at its own address", async ({
      page,
    }) => {
      await page.goto(`/${language}`);
      await openConversationList(page, language);

      await conversationList(page, language)
        .getByRole("link", { name: questions.english })
        .click();

      await expect(page).toHaveURL(
        `/${language}/conversations/${threads.reopened}`
      );
      await expect(
        conversation(page).getByText(sentences.tariff)
      ).toBeVisible();
      await expect(page.getByRole("dialog")).toBeHidden();
    });

    test("a reopened conversation shows its turns, a refusal as a refusal", async ({
      page,
    }) => {
      await page.goto(`/${language}/conversations/${threads.reopened}`);

      const log = conversation(page);
      await expect(log.getByText(questions.english)).toBeVisible();
      await expect(log.getByText(sentences.leakage)).toBeVisible();
      await expect(log.getByText(sentences.network)).toBeVisible();
      await expect(log.getByText(questions.unsupported)).toBeVisible();
      const refusal = log.getByRole("note");
      await expect(refusal).toContainText(text.refusalTitle);
      await expect(refusal).toContainText(REFUSED.en);
      await expect(log.getByText(questions.sheet)).toBeVisible();
    });

    test("a reopened conversation's citation chips open the cited page", async ({
      page,
    }) => {
      await page.goto(`/${language}/conversations/${threads.reopened}`);

      await conversation(page)
        .getByRole("button", { name: text.page(7) })
        .click();

      const panel = page.getByRole("dialog");
      await expect(panel).toBeVisible();
      await expect(panel.getByText(pageText(7))).toBeInViewport();
    });

    test("a follow-up is sent in the conversation its first question started", async ({
      page,
    }) => {
      await page.goto(`/${language}`);
      await ask(page, language, questions.startsConversation);
      await expect(
        conversation(page).getByText(sentences.lost2023)
      ).toBeVisible();

      await ask(page, language, questions.followUp);

      await expect(
        conversation(page).getByText(sentences.lost2022)
      ).toBeVisible();
      await expect(conversation(page).getByRole("alert")).toBeHidden();
      // The new conversation has its own address once its answer is kept.
      await expect(page).toHaveURL(
        `/${language}/conversations/${threads.started}`
      );
    });

    test("a question asked in a reopened conversation continues it", async ({
      page,
    }) => {
      await page.goto(`/${language}/conversations/${threads.reopened}`);
      await expect(conversation(page).getByRole("note")).toBeVisible();

      await ask(page, language, questions.reopenedFollowUp);

      await expect(
        conversation(page).getByText(sentences.networkNow)
      ).toBeVisible();
      await expect(
        conversation(page).getByText(sentences.leakage)
      ).toBeVisible();
    });

    test("a new conversation starts empty, and its question is asked on its own", async ({
      page,
    }) => {
      await page.goto(`/${language}/conversations/${threads.reopened}`);
      await expect(conversation(page).getByRole("note")).toBeVisible();

      await page.getByRole("button", { name: text.newConversation }).click();

      await expect(page).toHaveURL(`/${language}`);
      await expect(
        conversation(page).getByText(sentences.leakage)
      ).toBeHidden();
      // Where the next question is typed.
      await expect(questionBox(page, language)).toBeFocused();
      await ask(page, language, questions.startsConversation);
      await expect(
        conversation(page).getByText(sentences.lost2023)
      ).toBeVisible();
    });

    test("a new conversation is empty even after another was opened from one with answers", async ({
      page,
    }) => {
      await page.goto(`/${language}`);
      await ask(page, language, questions.startsConversation);
      await expect(
        conversation(page).getByText(sentences.lost2023)
      ).toBeVisible();
      await openConversationList(page, language);
      await conversationList(page, language)
        .getByRole("link", { name: questions.arabic })
        .click();
      await expect(
        conversation(page).getByText(sentences.arabicLeakage)
      ).toBeVisible();

      await page.getByRole("button", { name: text.newConversation }).click();

      // The chat page left with an answer on it is kept by Next.js, and
      // must not be what is shown again.
      await expect(page).toHaveURL(`/${language}`);
      await expect(questionBox(page, language)).toBeFocused();
      await expect(
        conversation(page).getByText(sentences.lost2023)
      ).toBeHidden();
      // Asked again, it starts a conversation: sent with the last one's
      // thread id, it would not be answered.
      await ask(page, language, questions.startsConversation);
      await expect(
        conversation(page).getByText(sentences.lost2023)
      ).toBeVisible();
    });

    test("choosing a conversation with the keyboard leaves focus in its question box", async ({
      page,
    }) => {
      await page.goto(`/${language}`);
      await openConversationList(page, language);

      await conversationList(page, language)
        .getByRole("link", { name: questions.english })
        .press("Enter");

      await expect(conversation(page).getByRole("note")).toBeVisible();
      await expect(questionBox(page, language)).toBeFocused();
    });

    test("a chat left while its answer was coming can be asked in again after Back", async ({
      page,
    }) => {
      await page.goto(`/${language}`);
      // Held open before its last event: the answer is still coming.
      await ask(page, language, questions.english);
      await expect(conversation(page).getByRole("status")).toBeVisible();
      await openConversationList(page, language);
      await conversationList(page, language)
        .getByRole("link", { name: questions.arabic })
        .click();
      await expect(
        conversation(page).getByText(sentences.arabicLeakage)
      ).toBeVisible();

      await page.goBack();

      await expect(page).toHaveURL(`/${language}`);
      await questionBox(page, language).fill(questions.startsConversation);
      await expect(page.getByRole("button", { name: text.send })).toBeEnabled();
    });

    test("Back from a new conversation returns to the one started before it", async ({
      page,
    }) => {
      await page.goto(`/${language}`);
      await ask(page, language, questions.startsConversation);
      await expect(page).toHaveURL(
        `/${language}/conversations/${threads.started}`
      );
      await page.getByRole("button", { name: text.newConversation }).click();
      await expect(page).toHaveURL(`/${language}`);

      await page.goBack();

      await expect(page).toHaveURL(
        `/${language}/conversations/${threads.started}`
      );
      await expect(
        conversation(page).getByText(sentences.lost2023)
      ).toBeVisible();
      // Still that conversation: a follow-up is answered in it.
      await ask(page, language, questions.followUp);
      await expect(
        conversation(page).getByText(sentences.lost2022)
      ).toBeVisible();
    });

    test("a conversation opened in another tab leaves this tab's focus alone", async ({
      page,
      context,
    }) => {
      await page.goto(`/${language}`);
      await openConversationList(page, language);
      const opened = context.waitForEvent("page");
      await conversationList(page, language)
        .getByRole("link", { name: questions.english })
        .click({ modifiers: ["ControlOrMeta"] });
      await (await opened).close();
      await page.keyboard.press("Escape");

      const other = language === "en" ? "ar" : "en";
      await page
        .getByRole("link", { name: interfaceText[other].languageName })
        .click();

      await expect(page).toHaveURL(`/${other}`);
      await expect(questionBox(page, other)).not.toBeFocused();
    });

    test("a conversation shown again by Back is not fetched again", async ({
      page,
    }) => {
      const fetched: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes(`/api/conversations/${threads.reopened}`)) {
          fetched.push(request.url());
        }
      });
      await page.goto(`/${language}/conversations/${threads.reopened}`);
      await expect(conversation(page).getByRole("note")).toBeVisible();
      await openConversationList(page, language);
      await conversationList(page, language)
        .getByRole("link", { name: questions.arabic })
        .click();
      await expect(
        conversation(page).getByText(sentences.arabicLeakage)
      ).toBeVisible();

      await page.goBack();

      await expect(conversation(page).getByRole("note")).toBeVisible();
      // Long enough for a second fetch to have been sent, if there were one.
      await page.waitForLoadState("networkidle");
      expect(fetched).toHaveLength(1);
    });

    test("a conversation no one has kept says it was not found", async ({
      page,
    }) => {
      await page.goto(`/${language}/conversations/${threads.unknown}`);

      await expect(conversation(page).getByRole("alert")).toHaveText(
        text.conversationNotFound
      );
      // Nothing can be asked in it: the API would refuse the thread id.
      await questionBox(page, language).fill(questions.english);
      await expect(
        page.getByRole("button", { name: text.send })
      ).toBeDisabled();
    });

    test("the language switch keeps the conversation open", async ({
      page,
    }) => {
      const other = language === "en" ? "ar" : "en";
      await page.goto(`/${language}/conversations/${threads.reopened}`);

      await page
        .getByRole("link", { name: interfaceText[other].languageName })
        .click();

      await expect(page).toHaveURL(
        `/${other}/conversations/${threads.reopened}`
      );
      await expect(
        conversation(page).getByText(sentences.leakage)
      ).toBeVisible();
    });
  });
}
