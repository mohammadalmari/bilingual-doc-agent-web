/**
 * The demo login: the chat is reached only by signing in with the one
 * shared credential, and a person can sign out. Every test here starts as
 * a visitor without a session.
 */
import { SignJWT } from "jose";
import { expect, test } from "@playwright/test";

import { questions } from "./mocks.ts";
import { ask, interfaceText, languages, signIn } from "./pages.ts";
import { demoCredential, signedInState, signedOut } from "./settings.ts";

test.use({ storageState: signedOut });

for (const language of languages) {
  const text = interfaceText[language];

  test.describe(`in the ${language} interface`, () => {
    test("a visitor without a session is sent from the chat to sign in", async ({
      page,
    }) => {
      await page.goto(`/${language}`);

      await expect(page).toHaveURL(`/${language}/sign-in`);
      await expect(page.locator("html")).toHaveAttribute("dir", text.direction);
      await expect(
        page.getByRole("heading", { name: text.signInHeading })
      ).toBeVisible();
      await expect(page.getByLabel(text.questionLabel)).toHaveCount(0);
    });

    test("the demo credential opens the chat", async ({ page }) => {
      await page.goto(`/${language}/sign-in`);

      await signIn(
        page,
        language,
        demoCredential.username,
        demoCredential.password
      );

      await expect(page).toHaveURL(`/${language}`);
      await expect(
        page.getByRole("heading", { name: text.heading })
      ).toBeVisible();
    });

    test("a wrong password is refused, and says so", async ({ page }) => {
      await page.goto(`/${language}/sign-in`);

      await signIn(page, language, demoCredential.username, "not-the-password");

      await expect(
        page.getByRole("alert").filter({ hasText: text.wrongCredential })
      ).toBeVisible();
      await expect(page).toHaveURL(`/${language}/sign-in`);
      // Only the password has to be typed again.
      await expect(page.getByLabel(text.username)).toHaveValue(
        demoCredential.username
      );
      await page.goto(`/${language}`);
      await expect(page).toHaveURL(`/${language}/sign-in`);
    });

    test("signing out ends the session", async ({ page }) => {
      await page.goto(`/${language}/sign-in`);
      await signIn(
        page,
        language,
        demoCredential.username,
        demoCredential.password
      );
      await expect(page).toHaveURL(`/${language}`);

      await page.getByRole("button", { name: text.signOut }).click();

      await expect(page).toHaveURL(`/${language}/sign-in`);
      await page.goto(`/${language}`);
      await expect(page).toHaveURL(`/${language}/sign-in`);
    });
  });
}

test("a wrong username with the right password is refused", async ({
  page,
}) => {
  await page.goto("/en/sign-in");

  await signIn(page, "en", "someone-else", demoCredential.password);

  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: interfaceText.en.wrongCredential })
  ).toBeVisible();
});

test("a question sent without a session is refused, not forwarded", async ({
  request,
}) => {
  const response = await request.post("/api/questions", {
    data: { question: questions.arabic },
  });

  // The stand-in would stream an answer to this question: a 401 means it
  // was never asked.
  expect(response.status()).toBe(401);
});

test("a session cookie the app did not sign does not open the chat", async ({
  page,
  context,
  baseURL,
}) => {
  // Well-formed, unexpired, and signed with a key that is not the app's.
  const forged = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("demo")
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode("a-key-the-visitor-made-up-for-this"));
  await context.addCookies([
    { name: "demo-session", value: forged, url: baseURL! },
  ]);

  await page.goto("/en");

  await expect(page).toHaveURL("/en/sign-in");
});

test.describe("with a session", () => {
  test.use({ storageState: signedInState });

  test("the sign-in page sends the visitor on to the chat", async ({
    page,
  }) => {
    await page.goto("/ar/sign-in");

    await expect(page).toHaveURL("/ar");
  });

  test("a question asked after the session has ended goes to sign in", async ({
    page,
    context,
  }) => {
    await page.goto("/ar");
    await context.clearCookies();

    await ask(page, "ar", questions.arabic);

    await expect(page).toHaveURL("/ar/sign-in");
  });
});
