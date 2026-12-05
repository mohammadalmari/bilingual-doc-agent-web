import "server-only";

/**
 * The settings of the demo login and of the service credential, read from
 * the environment on each use so one build serves any environment.
 *
 * In development (`next dev`) each has a default, so the app runs with no
 * setup. Anywhere else there is none: the server refuses to start until
 * each is set to a value of its own (see `src/instrumentation.ts`).
 */

// Known to anyone who reads this file, so the secrets among them are never
// accepted outside development. The username is not a secret: `demo` with
// a password of its own is fine. The service token is the one the API uses in development
// too (ticket 29), so the two run together with no setup.
export const developmentDefaults = {
  DEMO_USERNAME: "demo",
  DEMO_PASSWORD: "demo",
  API_SERVICE_TOKEN: "dev-only-service-token",
  SESSION_SECRET: "dev-only-session-secret-not-for-production-use",
} as const;

type SettingName = keyof typeof developmentDefaults;

// HS256 wants a key at least as long as its 32-byte hash.
const MIN_SECRET_LENGTH = 32;

function isDevelopment(): boolean {
  return process.env.NODE_ENV === "development";
}

function setting(name: SettingName): string | null {
  const configured = process.env[name];
  if (configured) {
    return configured;
  }
  return isDevelopment() ? developmentDefaults[name] : null;
}

/** The one shared demo credential, or null when it is not set. */
export function demoCredential(): {
  username: string;
  password: string;
} | null {
  const username = setting("DEMO_USERNAME");
  const password = setting("DEMO_PASSWORD");
  return username === null || password === null ? null : { username, password };
}

/** What signs the session cookie, or null when it is not set. */
export function sessionSecret(): string | null {
  return setting("SESSION_SECRET");
}

/**
 * The service credential: sent to the API with every forwarded request so
 * the API can refuse anything that did not come through this app. Null
 * when it is not set.
 */
export function serviceToken(): string | null {
  return setting("API_SERVICE_TOKEN");
}

/**
 * Why each setting cannot be used, by name: missing, a development default
 * outside development, or a secret too short. Empty when all can.
 */
export function settingProblems(): string[] {
  if (isDevelopment()) {
    return [];
  }
  const problems: string[] = [];
  for (const name of Object.keys(developmentDefaults) as SettingName[]) {
    const value = process.env[name];
    if (!value) {
      problems.push(`${name} is not set.`);
    } else if (
      name !== "DEMO_USERNAME" &&
      value === developmentDefaults[name]
    ) {
      problems.push(`${name} is the development default.`);
    } else if (name === "SESSION_SECRET" && value.length < MIN_SECRET_LENGTH) {
      problems.push(`${name} is shorter than ${MIN_SECRET_LENGTH} characters.`);
    }
  }
  return problems;
}
