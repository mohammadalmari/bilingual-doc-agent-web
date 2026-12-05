import { defineConfig, devices } from "@playwright/test";

import {
  demoCredential,
  serviceToken,
  sessionSecret,
  signedInState,
} from "./e2e/settings.ts";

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
  projects: [
    // Signs in once; the tests start from that session.
    { name: "sign-in", testMatch: /sign-in\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: signedInState },
      dependencies: ["sign-in"],
    },
  ],
  webServer: [
    {
      command: "node e2e/fake-api.mts",
      url: `http://127.0.0.1:${FAKE_API_PORT}/health`,
      env: { PORT: String(FAKE_API_PORT), API_SERVICE_TOKEN: serviceToken },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npm run start -- --port ${PORT}`,
      // A page anyone may open: the chat would send the check to sign in.
      url: `http://localhost:${PORT}/en/sign-in`,
      // The production build has no defaults: without these it would not
      // start.
      env: {
        API_URL: `http://127.0.0.1:${FAKE_API_PORT}`,
        API_SERVICE_TOKEN: serviceToken,
        DEMO_USERNAME: demoCredential.username,
        DEMO_PASSWORD: demoCredential.password,
        SESSION_SECRET: sessionSecret,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
