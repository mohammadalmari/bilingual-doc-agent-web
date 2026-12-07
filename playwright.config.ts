import { defineConfig, devices } from "@playwright/test";

import {
  demoCredential,
  serviceToken,
  sessionSecret,
  signedInState,
} from "./e2e/settings.ts";

const PORT = 3100;
const FAKE_API_PORT = 8099;

// The name of a built container image (`npm run test:image`): the tests
// then run against that image instead of `npm run start`.
const image = process.env.E2E_IMAGE;

// The production build has no defaults: without these it would not start.
const appSettings = {
  API_SERVICE_TOKEN: serviceToken,
  DEMO_USERNAME: demoCredential.username,
  DEMO_PASSWORD: demoCredential.password,
  SESSION_SECRET: sessionSecret,
};

const appServer = image
  ? {
      // The settings reach the container only at run time, as they will in
      // compose; the API's address is the host's, where the stand-in runs.
      // `--init` passes Playwright's stop on to the server.
      command: [
        "docker run --rm --init",
        `-p 127.0.0.1:${PORT}:3000`,
        "--add-host=host.docker.internal:host-gateway",
        ...["API_URL", ...Object.keys(appSettings)].map((name) => `-e ${name}`),
        image,
      ].join(" "),
      env: {
        API_URL: `http://host.docker.internal:${FAKE_API_PORT}`,
        ...appSettings,
      },
      gracefulShutdown: { signal: "SIGTERM" as const, timeout: 10_000 },
    }
  : {
      command: `npm run build && npm run start -- --port ${PORT}`,
      env: { API_URL: `http://127.0.0.1:${FAKE_API_PORT}`, ...appSettings },
    };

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
      env: {
        PORT: String(FAKE_API_PORT),
        API_SERVICE_TOKEN: serviceToken,
        // A container reaches the host on its network address, not its
        // loopback.
        ...(image ? { FAKE_API_HOST: "0.0.0.0" } : {}),
      },
      // One already running may listen on loopback only.
      reuseExistingServer: !process.env.CI && !image,
    },
    {
      ...appServer,
      // A page anyone may open: the chat would send the check to sign in.
      url: `http://localhost:${PORT}/en/sign-in`,
      // Never an app already running here when an image is under test: it
      // would be tested in the image's place.
      reuseExistingServer: !process.env.CI && !image,
      timeout: 120_000,
    },
  ],
});
