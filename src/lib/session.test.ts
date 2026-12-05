// @vitest-environment node
// jsdom has a Uint8Array of its own, which jose does not take as a key.

import { SignJWT, UnsecuredJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Kept from the browser by this import; it has nothing to guard in a test.
vi.mock("server-only", () => ({}));

const { isDemoCredential, isSignedIn, newSessionToken } =
  await import("@/lib/session");

const SECRET = "the app's session secret, at least 32 characters";

function sign(
  secret: string,
  { subject = "demo", expires = "1h" }: { subject?: string; expires?: string }
) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setExpirationTime(expires)
    .sign(new TextEncoder().encode(secret));
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("DEMO_USERNAME", "visitor");
  vi.stubEnv("DEMO_PASSWORD", "open sesame");
  vi.stubEnv("SESSION_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the demo credential", () => {
  it("is accepted as it is set", () => {
    expect(isDemoCredential("visitor", "open sesame")).toBe(true);
  });

  it.each([
    ["a wrong password", "visitor", "open sesam"],
    ["a wrong username", "visit0r", "open sesame"],
    ["the username in other letter case", "Visitor", "open sesame"],
    ["the two swapped", "open sesame", "visitor"],
    ["nothing typed", "", ""],
  ])("refuses %s", (_why, username, password) => {
    expect(isDemoCredential(username, password)).toBe(false);
  });

  it("refuses everything when it is not set", () => {
    vi.stubEnv("DEMO_PASSWORD", "");

    expect(isDemoCredential("visitor", "")).toBe(false);
  });
});

describe("a session", () => {
  it("made by the app is signed in", async () => {
    const token = await newSessionToken();

    expect(await isSignedIn(token!)).toBe(true);
  });

  it("is not made without a secret", async () => {
    vi.stubEnv("SESSION_SECRET", "");

    expect(await newSessionToken()).toBeNull();
  });

  it.each([
    ["no cookie", async () => undefined],
    ["a cookie that is not a token", async () => "signed-in"],
    ["a token signed with another key", () => sign("x".repeat(40), {})],
    ["a token that has expired", () => sign(SECRET, { expires: "-1m" })],
    ["a token for another subject", () => sign(SECRET, { subject: "admin" })],
    [
      "an unsigned token",
      async () =>
        new UnsecuredJWT({})
          .setSubject("demo")
          .setExpirationTime("1h")
          .encode(),
    ],
  ])("is not signed in with %s", async (_why, token) => {
    expect(await isSignedIn(await token())).toBe(false);
  });

  it.each([
    ["the password", "DEMO_PASSWORD"],
    ["the username", "DEMO_USERNAME"],
  ])(
    "ends for every visitor when %s changes, as after a leak",
    async (_what, name) => {
      const token = await newSessionToken();

      vi.stubEnv(name, "changed after a leak");

      expect(await isSignedIn(token!)).toBe(false);
    }
  );

  it("ends for every visitor when the secret changes", async () => {
    const token = await newSessionToken();

    vi.stubEnv("SESSION_SECRET", "y".repeat(40));

    expect(await isSignedIn(token!)).toBe(false);
  });
});
