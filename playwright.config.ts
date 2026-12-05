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
      url: `http://localhost:${PORT}/en`,
      env: { API_URL: `http://127.0.0.1:${FAKE_API_PORT}` },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
