# Test setup

What to create when the repo has no tests yet. Once it exists, the files
themselves are the reference and this page is only for rebuilding them.

The setup exists now: `vitest.config.mts`, `playwright.config.ts`,
`src/test/setup.ts` and `e2e/` are the truth, and where this page and they
differ, they are right. The page was first written from the bundled Next.js
guides and then corrected against what building it showed:

- `node_modules/next/dist/docs/01-app/02-guides/testing/vitest.md`
- `node_modules/next/dist/docs/01-app/02-guides/testing/playwright.md`

## Unit and component tests: Vitest

```bash
npm install -D vitest @vitejs/plugin-react jsdom \
  @testing-library/react @testing-library/dom \
  @testing-library/user-event @testing-library/jest-dom
```

`.npmrc` refuses versions published in the last two days. If one is too
new, pin the newest that is old enough; don't lift the rule.

Vitest 5 needs `@types/node` at 22 or at 24 and later: this repo pins `^24`.
`vite-tsconfig-paths` is not needed; Vite resolves the paths itself.

`vitest.config.mts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Makes `@/` mean `src/`, as it does in the app.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Only these: the Playwright specs in e2e/ are not Vitest's to run.
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
```

`src/test/setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Without Vitest's globals Testing Library can't register this itself, and
// one test's DOM would still be on the page for the next.
afterEach(cleanup);
```

Scripts in `package.json`:

```json
"test": "vitest run",
"test:watch": "vitest"
```

Vitest cannot render an `async` Server Component. Test what it shows in the
browser tests, and keep its logic in plain functions that Vitest can call.

A test of server-only code that signs or encrypts (the session, a token)
starts with `// @vitest-environment node`: the crypto libraries reject the
byte arrays jsdom hands them.

## Browser tests: Playwright

```bash
npm install -D @playwright/test @axe-core/playwright
npx playwright install chromium
```

`playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const FAKE_API_PORT = 8099;

// The tests run against the production build, so what is tested is what
// would be deployed. Two processes are started: the stand-in for the API,
// and the app pointed at it.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node e2e/fake-api.mts",
      url: `http://127.0.0.1:${FAKE_API_PORT}/health`,
      env: { PORT: String(FAKE_API_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npm run start -- --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      // API_URL stands for whatever the app's setting for the API's
      // address is named. Add the demo credentials the same way.
      env: { API_URL: `http://127.0.0.1:${FAKE_API_PORT}` },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
```

Script: `"test:e2e": "playwright test"`.

`playwright-report/` and `test-results/` are already ignored by ESLint and
Prettier. Add both to `.gitignore`.

## The files in e2e/

| File                    | Holds                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mocks.ts`              | Builders for recorded event sequences (`answer(...)`, `refusal()`, `failure()`), typed from the stream contract, with an Arabic and an English one of each |
| `fake-api.mts`          | The stand-in API: a plain `node:http` server, no framework                                                                                                 |
| `pages.ts`              | Every page of the app: its path, the text it shows once loaded, whether it needs a sign-in                                                                 |
| `accessibility.spec.ts` | Runs axe (WCAG 2.2 AA) on every page in `pages.ts`, in both interface languages                                                                            |
| `small-screens.spec.ts` | Loads every page at 360 pixels wide and fails if anything scrolls sideways                                                                                 |
| `<flow>.spec.ts`        | One file per flow: `chat.spec.ts`, `sign-in.spec.ts`, `citations.spec.ts`                                                                                  |

What the stand-in must do:

- Answer the same paths the real API serves, with the same content types.
- Choose the sequence from the request itself (the question's text), never
  from state a test set earlier: tests run in parallel.
- Write events one at a time with a short gap, so the page is seen
  mid-stream.
- Refuse a request without the service credential, as the real API will,
  so a test fails if the app stops sending it.
- Answer `/health`, so Playwright knows it is up.
- Fail loudly on a request it has no sequence for. A silent empty answer
  hides a wrong address.

It runs with Node's built-in TypeScript support (Node 22.18 or later), so
it needs no build step. Its imports name the `.ts` file, which the type
check accepts only with `"allowImportingTsExtensions": true` in
`tsconfig.json`. Keep it small: a stand-in with logic of its own needs
tests of its own.

Three things the first builds learned:

- **Wait for the page to settle before running axe.** A colour that fades
  in passes while the fade is running and fails once it ends, which showed
  up as a test that passed locally and failed in CI. `accessibility.spec.ts`
  waits for the finite animations to finish; keep that when changing it.
- **A component from the shadcn registry can fail the contrast rule.** Fix
  it in `src/components/ui/` and record the exception in `AGENTS.md`, as
  was done for `alert`.
- **The build inside `webServer` can pass its 120 seconds on a busy
  machine.** That is the machine, not the test: run the browser tests
  alone, not beside another build.

## CI

After the build step in `.github/workflows/ci.yml`:

```yaml
- name: Unit tests
  run: npm run test

# Only the browser the tests use, with the system libraries it needs.
- name: Install the test browser
  run: npx playwright install --with-deps chromium

# Builds again and serves the build. These need no API: the stand-in
# answers the app's requests.
- name: End-to-end tests
  run: npm run test:e2e
```

## When the setup lands

Add the three test commands to `AGENTS.md` and to the README's command
table, and a "Tests" section to the README's "Development" (see the
`documentation` skill): the two levels, what the stand-in is and why
`page.route` is not used for the API, and how a new page joins the sweep.
