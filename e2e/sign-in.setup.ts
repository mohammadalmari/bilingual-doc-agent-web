/**
 * Signs in once, through the sign-in page, and keeps the browser's state
 * for every test that needs a session. A test that must start signed out
 * says so with `test.use({ storageState: signedOut })`.
 */
import { expect, test as setup } from "@playwright/test";

import { interfaceText } from "./pages.ts";
import { demoCredential, signedInState } from "./settings.ts";

setup("sign in with the demo credential", async ({ page }) => {
  const text = interfaceText.en;
  await page.goto("/en/sign-in");

  await page.getByLabel(text.username).fill(demoCredential.username);
  await page.getByLabel(text.password).fill(demoCredential.password);
  await page.getByRole("button", { name: text.signIn }).click();

  await expect(page).toHaveURL("/en");
  await page.context().storageState({ path: signedInState });
});
