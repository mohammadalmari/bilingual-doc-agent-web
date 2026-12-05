/**
 * The settings the app under test is started with (`playwright.config.ts`).
 * Values for tests only: the production build refuses the development
 * defaults, and these are not secret.
 *
 * The `.ts` in imports of this file is for Node, which runs the stand-in
 * API as it is.
 */
export const demoCredential = {
  username: "e2e-visitor",
  password: "e2e-password",
};

export const serviceToken = "e2e-service-token";

export const sessionSecret = "e2e-session-secret-of-at-least-32-characters";

/** Where the signed-in browser state is kept between the tests. */
export const signedInState = "playwright/.auth/signed-in.json";

/** A browser with no cookies: a visitor who has not signed in. */
export const signedOut = { cookies: [], origins: [] };
