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

import { questions } from "./mocks.ts";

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
  },
} as const;

/** Types a question into the chat and sends it. */
export async function ask(page: Page, language: Language, question: string) {
  const box = page.getByLabel(interfaceText[language].questionLabel);
  await box.fill(question);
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
