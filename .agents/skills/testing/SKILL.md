---
name: testing
description: How tests are written and organised in this repo - Vitest for logic and components, Playwright for what a person sees in the browser against recorded streams, and the rules every test follows. Use when writing, changing or reviewing tests, when fixing a bug, or when setting up test infrastructure.
---

# Testing

Tests here are written to catch a broken feature, not to confirm a finished
one. A test written after the code, to agree with it, passes whether or not
the feature works. Every rule below is a guard against that.

## What a test may assert on

What a person sees and can do in the browser: the text on the page, its
direction, what a click opens, where the address goes. For a pure function,
its result.

Never class names, component names, state shapes, the order of renders, or
a snapshot of markup. Those change when the design does, and a test tied to
them fails when nothing is broken.

Find things the way a person does: by role and name
(`getByRole("button", { name: "Send" })`), by label, by text. A test id is
the last resort, and a sign the element has no accessible name.

## The two levels

| Level                         | Tool                             | For                                                                                                                                           | Where                                |
| ----------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Logic and components          | Vitest, Testing Library, jsdom   | Pure functions (parsing events, choosing a direction, formatting a locator) and client components with behaviour of their own                 | Beside the file: `direction.test.ts` |
| What a person sees in the app | Playwright, against a real build | A flow through a page: ask, watch the answer arrive, open a citation. Also anything in an `async` Server Component, which Vitest can't render | `e2e/*.spec.ts`                      |

Choose the level deliberately. Edge cases go into `it.each` on the pure
function. One Playwright test per behaviour a person would notice.

If neither exists yet, the first test creates the setup. Build it from
[references/setup.md](references/setup.md).

## The API is replaced by recorded streams

No test here needs the real API, a model or a database. The API's answers
are canned event sequences that follow the stream contract: `status`,
`token`, `citation`, `final`, `error`.

Where the stand-in lives follows from who makes the request. The browser
talks only to the web app; the web app's server calls the API. So
Playwright's `page.route` cannot stand in for the API: it only sees what the
browser sends. The stand-in is a small fake API process that Playwright
starts beside the app, and the app is pointed at it by the same environment
variable that points it at the real one. That way the forwarding, the login
check and the service credential are all in the test.

- Recorded sequences are built by helpers in `e2e/mocks.ts`, typed from the
  stream contract. If the contract changes, the helpers stop compiling.
- A test picks its sequence by what it asks, not by shared mutable state:
  tests run in parallel.
- The fake can pace its events, so a test can see text arrive before
  `final` replaces it.
- Answer quality is not tested here, or anywhere in this repo. That is the
  API repo's eval harness.

## The rules

Writing them:

1. **List the cases before writing code.** The normal path, each way it
   goes wrong (an `error` event, a refusal, a stream that stops), and what
   the page must look like after each. From the ticket, not from the
   implementation.
2. **Test first for bugs.** A fix starts with a test that fails.
3. **Prove a test can fail.** Break the behaviour once and watch the test
   go red, then restore it. A test that stays green is testing nothing or
   guarding dead code; say which, and remove whichever it is.
4. **Both languages.** Anything that shows text gets an Arabic case and an
   English case, and the mixed one: an English answer in the Arabic
   interface, a chip and a number inside an Arabic sentence. Assert the
   direction a person would see (`toHaveAttribute("dir", "rtl")`, or the
   computed direction), not a class.
5. **Security features get an attack test,** from the visitor's side: the
   chat without signing in, a document address typed by hand, an answer
   that contains markup.
6. **Every page is in the sweep.** A new page goes in `e2e/pages.ts` with
   the answers it needs, so the accessibility check (axe, WCAG 2.2 AA) and
   the narrow-screen check go through it, in both interface languages.
7. **Isolate tests from the machine.** No real API, no network beyond the
   app and its stand-in, no dependence on the clock or on another test.
8. **Wait for what a person waits for.** `await expect(...).toBeVisible()`,
   never a fixed sleep. After a redirect, wait for the exact path.

Keeping the suite small and fast:

9. **One browser test per behaviour.** Variations go into unit tests.
10. **No duplicates.** Name the behaviour no existing test covers before
    adding one.
11. **A time budget:** unit tests in seconds, the browser tests under two
    minutes.

## How a test reads

- A test's name is the behaviour, as a sentence:
  `"a final refusal replaces the text already streamed"`. Not
  `"renders correctly"`, not `"works"`.
- Arrange, act, assert, with a blank line between. One behaviour per test.
- `it.each` cases carry a name that says why the case is there:
  `["Arabic-Indic digits", "٢٠٢٤"]`.
- A component under test is rendered in a small harness that gives it what
  a page would, and the test types and clicks with `userEvent`, not by
  calling handlers.
- A comment says what the reader can't see: why this wait, why this order.
- Tests are TypeScript and pass the same Prettier, ESLint and type check as
  the app.

## Commands

```bash
npm run test          # unit and component tests, once
npm run test:watch    # the same, re-run on save
npm run test:e2e      # browser tests, against a fresh production build
npx playwright test e2e/chat.spec.ts   # one file
npx playwright test --ui               # watch a test run, step by step
```

The browser tests need a browser once: `npx playwright install chromium`.

## Before saying the tests are done

- Every case from the list in rule 1 has a test, or a stated reason it
  doesn't.
- Each new test was seen to fail (rule 3). Report which break was used.
- `npm run test` and `npm run test:e2e` pass, and so do format, lint, type
  check and build.
