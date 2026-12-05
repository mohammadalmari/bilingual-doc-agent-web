import { expect, test } from "@playwright/test";

import { languages, pages } from "./pages.ts";

// The narrowest phone still in common use.
test.use({ viewport: { width: 360, height: 740 } });

for (const each of pages) {
  for (const language of languages) {
    for (const state of each.states) {
      test(`${each.name} in ${language}, ${state.name}: nothing scrolls sideways at 360 pixels`, async ({
        page,
      }) => {
        await page.goto(each.path(language));
        await expect(page.getByText(each.loaded(language))).toBeVisible();
        await state.reach(page, language);

        // The page itself, and anything inside it that scrolls.
        const tooWide = await page.evaluate(() =>
          [...document.querySelectorAll("*")]
            .filter(
              (element) =>
                (element === document.documentElement ||
                  /auto|scroll/.test(getComputedStyle(element).overflowX)) &&
                element.scrollWidth > element.clientWidth
            )
            .map((element) => element.outerHTML.slice(0, 120))
        );

        expect(tooWide).toEqual([]);
      });
    }
  }
}
