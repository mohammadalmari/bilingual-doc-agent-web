/**
 * Every page of the app, for the checks that go through all of them: the
 * accessibility check and the narrow-screen check, in both interface
 * languages. A new page is added here.
 *
 * The interface's texts are written out, not imported from the app: a test
 * says what a person should see, and a changed text must be changed here
 * on purpose.
 */
import { expect, type Page } from "@playwright/test";

import { pageText, tariffSheetName } from "./documents.ts";
import { questions, threads } from "./mocks.ts";

export const languages = ["en", "ar"] as const;

export type Language = (typeof languages)[number];

export const interfaceText = {
  en: {
    direction: "ltr",
    languageName: "English",
    heading: "Ask the documents",
    questionLabel: "Your question",
    send: "Send",
    searching: "Searching the documents",
    answering: "Writing the answer",
    page: (page: number) => `Annual Report 2023 · page ${page}`,
    title: "Annual Report 2023",
    labelledPage: "page 1 (page 3 of the file)",
    sheetTitle: "Water Tariffs 2023",
    sheetRows: "rows 3–6",
    rowNumber: "Row",
    closeDocument: "Close the document",
    documentFailed: "The document could not be loaded. Close it and try again.",
    refusalTitle: "Not found in the documents",
    errorTitle: "This question could not be answered",
    failed:
      "The answer could not be loaded. Check your connection and try again.",
    signInHeading: "Sign in",
    signInIntroduction:
      "This is a demo. Sign in with the username and password you were given.",
    username: "Username",
    password: "Password",
    signIn: "Sign in",
    wrongCredential: "The username or password is wrong.",
    signOut: "Sign out",
    conversations: "Conversations",
    conversationsTitle: "Earlier conversations",
    newConversation: "New conversation",
    conversationNotFound: "This conversation was not found. Start a new one.",
    downloadReport: "Download the report as Markdown",
  },
  ar: {
    direction: "rtl",
    languageName: "العربية",
    heading: "اسأل عن المستندات",
    questionLabel: "سؤالك",
    send: "إرسال",
    searching: "جارٍ البحث في المستندات",
    answering: "جارٍ كتابة الإجابة",
    page: (page: number) => `التقرير السنوي 2023 · صفحة ${page}`,
    title: "التقرير السنوي 2023",
    labelledPage: "صفحة 1 (الصفحة 3 من الملف)",
    sheetTitle: "تعرفة المياه 2023",
    sheetRows: "الصفوف 3–6",
    rowNumber: "الصف",
    closeDocument: "إغلاق المستند",
    documentFailed: "تعذّر تحميل المستند. أغلقه ثم حاول مرة أخرى.",
    refusalTitle: "لم يُعثر على الإجابة في المستندات",
    errorTitle: "تعذّرت الإجابة عن هذا السؤال",
    failed: "تعذّر تحميل الإجابة. تحقق من اتصالك ثم حاول مرة أخرى.",
    signInHeading: "تسجيل الدخول",
    signInIntroduction:
      "هذا عرض تجريبي. سجّل الدخول باسم المستخدم وكلمة المرور اللذين أُعطيتهما.",
    username: "اسم المستخدم",
    password: "كلمة المرور",
    signIn: "تسجيل الدخول",
    wrongCredential: "اسم المستخدم أو كلمة المرور غير صحيحة.",
    signOut: "تسجيل الخروج",
    conversations: "المحادثات",
    conversationsTitle: "المحادثات السابقة",
    newConversation: "محادثة جديدة",
    conversationNotFound: "لم يُعثر على هذه المحادثة. ابدأ محادثة جديدة.",
    downloadReport: "تنزيل التقرير بصيغة Markdown",
  },
} as const;

/** The question box of the chat on the screen. */
export function questionBox(page: Page, language: Language) {
  // By role, which leaves out a chat page Next.js keeps hidden after it is
  // left (see "Conversations" in the README); a label would find its box too.
  return page.getByRole("textbox", {
    name: interfaceText[language].questionLabel,
  });
}

/** Types a question into the chat and sends it. */
export async function ask(page: Page, language: Language, question: string) {
  const box = questionBox(page, language);
  await box.fill(question);
  // As a person would: Send stays disabled until the last answer's stream
  // has closed, a moment after its `final` is shown.
  await expect(
    page.getByRole("button", { name: interfaceText[language].send })
  ).toBeEnabled();
  await box.press("Enter");
}

/** Fills in the sign-in page's two fields and sends them. */
export async function signIn(
  page: Page,
  language: Language,
  username: string,
  password: string
) {
  const text = interfaceText[language];
  await page.getByLabel(text.username).fill(username);
  await page.getByLabel(text.password).fill(password);
  await page.getByRole("button", { name: text.signIn }).click();
}

/** The chip of the citation whose page has a label (`labelledCitation`). */
export function labelledChip(page: Page, language: Language) {
  const text = interfaceText[language];
  return conversation(page).getByRole("button", {
    name: `${text.title} · ${text.labelledPage}`,
  });
}

/**
 * Asks the question whose answer cites a labelled page, and opens that
 * citation in the panel.
 */
export async function openLabelledCitation(page: Page, language: Language) {
  await ask(page, language, questions.labelled);
  await labelledChip(page, language).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

/** The chip of the citation of a sheet's rows (`sheetCitation`). */
export function sheetChip(page: Page, language: Language) {
  const text = interfaceText[language];
  return conversation(page).getByRole("button", {
    name: `${text.sheetTitle} · ${tariffSheetName} · ${text.sheetRows}`,
  });
}

/** Asks the question whose answer cites a sheet, and opens its rows. */
export async function openSheetCitation(page: Page, language: Language) {
  await ask(page, language, questions.sheet);
  await sheetChip(page, language).click();
  await expect(page.getByRole("dialog").getByRole("table")).toBeVisible();
}

/** The panel that lists earlier conversations. */
export function conversationList(page: Page, language: Language) {
  return page.getByRole("dialog", {
    name: interfaceText[language].conversationsTitle,
  });
}

/** Opens the list of earlier conversations and waits for it to load. */
export async function openConversationList(page: Page, language: Language) {
  await page
    .getByRole("button", { name: interfaceText[language].conversations })
    .click();
  await expect(
    conversationList(page, language).getByRole("link").first()
  ).toBeVisible();
}

/** The conversation: where questions and answers are shown. */
export function conversation(page: Page) {
  return page.getByRole("log");
}

type PageUnderTest = {
  name: string;
  path: (language: Language) => string;
  // The text the page shows once it has loaded.
  loaded: (language: Language) => string;
  // Run with the session the tests sign in with, or with none.
  needsSignIn: boolean;
  // What the page can look like, each reached from a fresh load. The
  // checks go through every one.
  states: {
    name: string;
    reach: (page: Page, language: Language) => Promise<void>;
  }[];
};

export const pages: PageUnderTest[] = [
  {
    name: "chat",
    path: (language) => `/${language}`,
    loaded: (language) => interfaceText[language].heading,
    needsSignIn: true,
    states: [
      { name: "before a question", reach: async () => {} },
      {
        // The stand-in API holds this stream open before its last event.
        name: "an answer on its way",
        reach: async (page, language) => {
          await ask(page, language, questions.english);
          await expect(
            conversation(page).getByText(interfaceText[language].page(7))
          ).toBeVisible();
          await expect(
            conversation(page).getByText(interfaceText[language].answering)
          ).toBeVisible();
        },
      },
      {
        name: "an answer with citation chips",
        reach: async (page, language) => {
          await ask(
            page,
            language,
            language === "ar" ? questions.arabic : questions.english
          );
          await expect(
            conversation(page).getByText(interfaceText[language].page(4))
          ).toBeVisible();
          // The answer is complete when its step is no longer shown.
          await expect(conversation(page).getByRole("status")).toBeHidden();
        },
      },
      {
        name: "a chip with a long title",
        reach: async (page, language) => {
          await ask(page, language, questions.longTitle);
          await expect(conversation(page).getByText("112")).toBeVisible();
          await expect(conversation(page).getByRole("status")).toBeHidden();
        },
      },
      {
        name: "a drafted report, ready to download",
        reach: async (page, language) => {
          await ask(
            page,
            language,
            language === "ar" ? questions.reportArabic : questions.report
          );
          await expect(
            page.getByRole("button", {
              name: interfaceText[language].downloadReport,
            })
          ).toBeVisible();
        },
      },
      {
        name: "a document open at the cited page",
        reach: async (page, language) => {
          await openLabelledCitation(page, language);
          await expect(page.getByText(pageText(3))).toBeInViewport();
        },
      },
      {
        name: "a sheet's rows in the panel",
        reach: openSheetCitation,
      },
      {
        name: "a document that could not be loaded",
        reach: async (page, language) => {
          await ask(page, language, questions.missingDocument);
          await conversation(page).getByRole("button").click();
          await expect(
            page.getByRole("dialog").getByRole("alert")
          ).toBeVisible();
        },
      },
      {
        name: "a refusal",
        reach: async (page, language) => {
          await ask(
            page,
            language,
            language === "ar"
              ? questions.unsupportedArabic
              : questions.unsupported
          );
          await expect(conversation(page).getByRole("note")).toBeVisible();
        },
      },
      {
        name: "an error",
        reach: async (page, language) => {
          await ask(page, language, questions.unavailable);
          await expect(conversation(page).getByRole("alert")).toBeVisible();
        },
      },
      {
        name: "the list of earlier conversations",
        reach: openConversationList,
      },
    ],
  },
  {
    name: "conversation",
    path: (language) => `/${language}/conversations/${threads.reopened}`,
    loaded: () => questions.english,
    needsSignIn: true,
    states: [
      {
        name: "reopened, with an answer, a refusal and a sheet citation",
        reach: async (page) => {
          await expect(conversation(page).getByRole("note")).toBeVisible();
        },
      },
      {
        name: "not found",
        reach: async (page, language) => {
          await page.goto(`/${language}/conversations/${threads.unknown}`);
          await expect(conversation(page).getByRole("alert")).toBeVisible();
        },
      },
    ],
  },
  {
    name: "sign-in",
    path: (language) => `/${language}/sign-in`,
    loaded: (language) => interfaceText[language].signInIntroduction,
    needsSignIn: false,
    states: [
      { name: "before signing in", reach: async () => {} },
      {
        name: "a wrong credential",
        reach: async (page, language) => {
          await signIn(page, language, "someone", "a guess");
          await expect(
            page.getByText(interfaceText[language].wrongCredential)
          ).toBeVisible();
        },
      },
    ],
  },
];
