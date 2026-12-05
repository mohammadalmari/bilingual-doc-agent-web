import { afterEach, describe, expect, it, vi } from "vitest";

// Kept from the browser by this import; it has nothing to guard in a test.
vi.mock("server-only", () => ({}));

const {
  demoCredential,
  developmentDefaults,
  serviceToken,
  sessionSecret,
  settingProblems,
} = await import("@/lib/demo-login-settings");

const ownValues = {
  DEMO_USERNAME: "visitor",
  DEMO_PASSWORD: "a password of its own",
  API_SERVICE_TOKEN: "a token of its own",
  SESSION_SECRET: "a secret of its own, at least 32 characters long",
};

function setAll(values: Partial<Record<keyof typeof ownValues, string>>) {
  for (const name of Object.keys(ownValues)) {
    vi.stubEnv(name, values[name as keyof typeof ownValues] ?? "");
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("in development", () => {
  it("uses the defaults for what is not set, and finds nothing wrong", () => {
    vi.stubEnv("NODE_ENV", "development");
    setAll({});

    expect(demoCredential()).toEqual({ username: "demo", password: "demo" });
    expect(serviceToken()).toBe(developmentDefaults.API_SERVICE_TOKEN);
    expect(sessionSecret()).toBe(developmentDefaults.SESSION_SECRET);
    expect(settingProblems()).toEqual([]);
  });

  it("uses what is set over the defaults", () => {
    vi.stubEnv("NODE_ENV", "development");
    setAll(ownValues);

    expect(demoCredential()).toEqual({
      username: "visitor",
      password: "a password of its own",
    });
    expect(serviceToken()).toBe("a token of its own");
  });
});

describe("in production", () => {
  it("has no defaults: what is not set is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    setAll({});

    expect(demoCredential()).toBeNull();
    expect(serviceToken()).toBeNull();
    expect(sessionSecret()).toBeNull();
  });

  it("finds nothing wrong with values of its own", () => {
    vi.stubEnv("NODE_ENV", "production");
    setAll(ownValues);

    expect(settingProblems()).toEqual([]);
  });

  it("accepts the development username: only the secrets must be its own", () => {
    vi.stubEnv("NODE_ENV", "production");
    setAll({ ...ownValues, DEMO_USERNAME: developmentDefaults.DEMO_USERNAME });

    expect(settingProblems()).toEqual([]);
  });

  it.each([
    [
      "the username missing",
      { DEMO_USERNAME: "" },
      "DEMO_USERNAME is not set.",
    ],
    [
      "the password missing",
      { DEMO_PASSWORD: "" },
      "DEMO_PASSWORD is not set.",
    ],
    [
      "the service credential missing",
      { API_SERVICE_TOKEN: "" },
      "API_SERVICE_TOKEN is not set.",
    ],
    [
      "the development password, which anyone can read",
      { DEMO_PASSWORD: developmentDefaults.DEMO_PASSWORD },
      "DEMO_PASSWORD is the development default.",
    ],
    [
      "the development service credential",
      { API_SERVICE_TOKEN: developmentDefaults.API_SERVICE_TOKEN },
      "API_SERVICE_TOKEN is the development default.",
    ],
    [
      "the development session secret",
      { SESSION_SECRET: developmentDefaults.SESSION_SECRET },
      "SESSION_SECRET is the development default.",
    ],
    [
      "a session secret too short to sign with",
      { SESSION_SECRET: "x".repeat(31) },
      "SESSION_SECRET is shorter than 32 characters.",
    ],
  ])("refuses %s", (_why, change, problem) => {
    vi.stubEnv("NODE_ENV", "production");
    setAll({ ...ownValues, ...change });

    expect(settingProblems()).toEqual([problem]);
  });
});
