/**
 * The web app's own endpoint, called as a visitor could call it without the
 * page: what it refuses, and what it never passes on.
 */
import { expect, test } from "@playwright/test";

import { questions } from "./mocks.ts";
import { ask, conversation, interfaceText } from "./pages.ts";
import { serviceToken } from "./settings.ts";

test("a question is answered with the API's events, as a stream", async ({
  request,
}) => {
  const response = await request.post("/api/questions", {
    data: { question: questions.arabic },
  });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/event-stream");
  expect(response.headers()["cache-control"]).toContain("no-store");
  const body = await response.text();
  expect(body).toContain("event: status");
  expect(body).toContain("event: final");
});

for (const [name, body, status] of [
  ["a question that is too long", { question: "a".repeat(2001) }, 400],
  ["an empty question", { question: "  " }, 400],
  ["a body with no question", { text: "Hello" }, 400],
] as const) {
  test(`${name} is refused before the API is asked`, async ({ request }) => {
    const response = await request.post("/api/questions", { data: body });

    // The stand-in answers 500 to a question it has no stream for, which
    // would come back as 502: a 400 means it was never asked.
    expect(response.status()).toBe(status);
  });
}

test("a body that is not JSON is refused", async ({ request }) => {
  const form = await request.post("/api/questions", {
    form: { question: questions.english },
  });
  const text = await request.post("/api/questions", {
    headers: { "Content-Type": "application/json" },
    data: "{not json",
  });

  expect(form.status()).toBe(415);
  expect(text.status()).toBe(400);
});

test("a body far larger than a question is refused", async ({ request }) => {
  const response = await request.post("/api/questions", {
    data: { question: questions.english, padding: "a".repeat(64 * 1024) },
  });

  expect(response.status()).toBe(413);
});

test("an API that is down is a 502 that says nothing of where the API is", async ({
  request,
}) => {
  const response = await request.post("/api/questions", {
    data: { question: questions.unavailable },
  });

  expect(response.status()).toBe(502);
  const body = await response.text();
  expect(body).not.toContain("127.0.0.1");
  expect(body).not.toContain("8099");
});

test("the visitor's cookie is not passed on to the API", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "session", value: "the-visitors-own", url: baseURL! },
  ]);
  await page.goto("/en");

  await ask(page, "en", questions.arabic);

  // The stand-in refuses a request that carries a cookie, and the page
  // would show a failure instead of this chip.
  await expect(
    conversation(page).getByText(interfaceText.en.page(4))
  ).toBeVisible();
});

test("the bare address opens the English interface", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL("/en");
});

test("an address in a language the interface does not have is not found", async ({
  request,
}) => {
  const response = await request.get("/fr");

  expect(response.status()).toBe(404);
});

test("the service credential is never sent to the browser", async ({
  page,
}) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    bodies.push(response.text().catch(() => ""));
  });

  await page.goto("/en");
  await ask(page, "en", questions.arabic);
  await expect(
    conversation(page).getByText(interfaceText.en.page(4))
  ).toBeVisible();

  // The page, its scripts and the streamed answer: everything this
  // browser was sent.
  const sent = await Promise.all(bodies);
  expect(sent.length).toBeGreaterThan(3);
  expect(sent.filter((body) => body.includes(serviceToken))).toEqual([]);
});
