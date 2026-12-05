import { expect, test } from "@playwright/test";

import { interfaceText, languages } from "./pages.ts";

for (const language of languages) {
  const other = language === "en" ? "ar" : "en";

  test(`the switch on the ${language} page opens the chat in ${other}`, async ({
    page,
  }) => {
    await page.goto(`/${language}`);

    await page
      .getByRole("link", { name: interfaceText[other].languageName })
      .click();

    await expect(page).toHaveURL(`/${other}`);
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      interfaceText[other].direction
    );
    await expect(
      page.getByRole("heading", { name: interfaceText[other].heading })
    ).toBeVisible();
  });
}

for (const [locale, opened] of [
  ["ar-SA", "/ar"],
  ["en-GB", "/en"],
  // Neither language: the English interface.
  ["fr-FR", "/en"],
] as const) {
  test.describe(`a browser that asks for ${locale}`, () => {
    test.use({ locale });

    test(`opens ${opened} from the bare address`, async ({ page }) => {
      await page.goto("/");

      await expect(page).toHaveURL(opened);
    });
  });
}

test("the Arabic interface is right to left, the question box included", async ({
  page,
}) => {
  await page.goto("/ar");
  const box = page.getByLabel(interfaceText.ar.questionLabel);
  const send = page.getByRole("button", { name: interfaceText.ar.send });

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  // Empty, the box is where Arabic will be typed: the cursor starts on
  // the right, and Send sits at the box's end, on the left.
  await expect(box).toHaveCSS("direction", "rtl");
  const boxEdges = (await box.boundingBox())!;
  const sendEdges = (await send.boundingBox())!;
  expect(sendEdges.x + sendEdges.width).toBeLessThan(
    boxEdges.x + boxEdges.width / 2
  );

  // What is typed sets the box's direction, not the interface.
  await box.fill("What does the report say?");
  await expect(box).toHaveCSS("direction", "ltr");
});
