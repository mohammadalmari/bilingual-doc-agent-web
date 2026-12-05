import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { languages, pages } from "./pages.ts";
import { signedInState, signedOut } from "./settings.ts";

// WCAG 2.2 at level AA, and the levels and versions it includes.
const WCAG_2_2_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const each of pages) {
  test.describe(each.name, () => {
    // A page that needs no session is seen as a visitor without one sees
    // it: with one, the sign-in page would send them on to the chat.
    test.use({ storageState: each.needsSignIn ? signedInState : signedOut });

    for (const language of languages) {
      for (const state of each.states) {
        test(`${each.name} in ${language}, ${state.name}: no accessibility violations`, async ({
          page,
        }) => {
          await page.goto(each.path(language));
          await expect(page.getByText(each.loaded(language))).toBeVisible();
          await state.reach(page, language);

          // Judge the page as it settles, not mid-transition: a colour
          // that fades in once a field turns invalid passed while axe ran
          // before the fade ended, and failed in slower CI.
          // Only those that run in time and end: one driven by scrolling
          // (the conversation's fade) or looping for ever never finishes.
          // One cancelled on the way is done too.
          await page.evaluate(() =>
            Promise.all(
              document
                .getAnimations()
                .filter(
                  (animation) =>
                    animation.timeline === document.timeline &&
                    animation.effect?.getComputedTiming().endTime !== Infinity
                )
                .map((animation) => animation.finished.catch(() => undefined))
            )
          );

          const { violations } = await new AxeBuilder({ page })
            .withTags(WCAG_2_2_AA)
            .analyze();

          // The rule and the elements, so a failure says what to fix.
          expect(
            violations.map((violation) => ({
              rule: violation.id,
              elements: violation.nodes.map((node) => node.html),
            }))
          ).toEqual([]);
        });
      }
    }
  });
}
