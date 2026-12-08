/**
 * The web app's own endpoint, called as a visitor could call it without the
 * page: what it refuses, and what it never passes on.
 */
import { expect, test } from "@playwright/test";

import { spreadsheetId } from "./documents.ts";
import { questions, threads } from "./mocks.ts";
import { ask, conversation, interfaceText } from "./pages.ts";
import { serviceToken, signedOut } from "./settings.ts";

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

test.describe("a document's file", () => {
  const address = "/api/documents/annual-report-2023/file";

  test("is a PDF fetched through this app", async ({ request }) => {
    const response = await request.get(address);

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/pdf");
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  });

  test("is sent a range at a time, as a viewer asks for it", async ({
    request,
  }) => {
    const response = await request.get(address, {
      headers: { Range: "bytes=0-7" },
    });

    expect(response.status()).toBe(206);
    expect(response.headers()["content-range"]).toMatch(/^bytes 0-7\/\d+$/);
    expect((await response.body()).toString()).toBe("%PDF-1.4");
  });

  test("is refused a range past its end", async ({ request }) => {
    const response = await request.get(address, {
      headers: { Range: "bytes=999999999-" },
    });

    expect(response.status()).toBe(416);
    expect(response.headers()["content-range"]).toMatch(/^bytes \*\/\d+$/);
  });

  test.describe("for a visitor who has not signed in", () => {
    test.use({ storageState: signedOut });

    test("is refused", async ({ request }) => {
      const response = await request.get(address);

      expect(response.status()).toBe(401);
      expect(response.headers()["content-type"]).not.toContain("pdf");
    });
  });

  for (const [name, id] of [
    ["a parent folder", "..%2F..%2Fetc%2Fpasswd"],
    ["an id in capitals", "Annual-Report-2023"],
  ] as const) {
    test(`is not found for ${name}, before the API is asked`, async ({
      request,
    }) => {
      const response = await request.get(`/api/documents/${id}/file`);

      // The stand-in refuses such an id with a 400, which would come back
      // as a 502.
      expect(response.status()).toBe(404);
    });
  }

  test("is not sent when the document is a spreadsheet", async ({
    request,
  }) => {
    const response = await request.get(`/api/documents/${spreadsheetId}/file`);

    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"]).not.toContain("spreadsheet");
  });

  test("is not found when the API has no such document", async ({
    request,
  }) => {
    const response = await request.get("/api/documents/missing-report/file");

    expect(response.status()).toBe(404);
    const body = await response.text();
    expect(body).not.toContain("127.0.0.1");
    expect(body).not.toContain("8099");
  });
});

test.describe("the conversations", () => {
  test("are listed through this app, without the API's other fields", async ({
    request,
  }) => {
    const response = await request.get("/api/conversations");

    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const listed = await response.json();
    expect(listed).toContainEqual({
      thread_id: threads.reopened,
      title: questions.english,
      updated_at: expect.any(String),
    });
  });

  test("are not found for a thread id typed by hand, before the API is asked", async ({
    request,
  }) => {
    const response = await request.get("/api/conversations/..%2Fquestions");

    // The stand-in refuses an id that is not a thread id with a 400, which
    // would come back as a 502.
    expect(response.status()).toBe(404);
  });

  test("a question whose thread id is not one is refused before the API is asked", async ({
    request,
  }) => {
    const response = await request.post("/api/questions", {
      data: { question: questions.followUp, thread_id: "../conversations" },
    });

    expect(response.status()).toBe(400);
  });

  test("a follow-up in a conversation the API does not have is not found", async ({
    request,
  }) => {
    const response = await request.post("/api/questions", {
      data: { question: questions.followUp, thread_id: threads.unknown },
    });

    expect(response.status()).toBe(404);
  });

  test.describe("for a visitor who has not signed in", () => {
    test.use({ storageState: signedOut });

    for (const address of [
      "/api/conversations",
      `/api/conversations/${threads.reopened}`,
    ]) {
      test(`${address} is refused`, async ({ request }) => {
        const response = await request.get(address);

        expect(response.status()).toBe(401);
      });
    }

    test("a conversation's page sends the visitor to sign in", async ({
      page,
    }) => {
      await page.goto(`/en/conversations/${threads.reopened}`);

      await expect(page).toHaveURL("/en/sign-in");
    });
  });
});
