import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { ConversationList } from "@/components/chat/conversation-list";

const text = {
  open: "Conversations",
  title: "Earlier conversations",
  close: "Close the list",
  loading: "Loading the conversations",
  failed: "The conversations could not be loaded.",
  empty: "No conversations yet.",
  start: "New conversation",
  opening: "Loading the conversation",
  notFound: "This conversation was not found.",
  openFailed: "The conversation could not be loaded.",
};

const english = "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e03";
const arabic = "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e04";

const listed = [
  {
    thread_id: english,
    title: "What does the report say about leakage?",
    updated_at: "2026-12-07T09:30:00Z",
  },
  {
    thread_id: arabic,
    title: "ماذا يقول التقرير عن التسرب؟",
    updated_at: "2026-12-06T14:05:00Z",
  },
];

function answerWith(status: number, body: unknown) {
  const fetch = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function show({
  current = null,
  onSessionEnded = () => {},
  language = "en",
}: {
  current?: string | null;
  onSessionEnded?: () => void;
  language?: "en" | "ar";
} = {}) {
  return render(
    <ConversationList
      open
      onOpenChange={() => {}}
      current={current}
      onChoose={() => {}}
      onSessionEnded={onSessionEnded}
      language={language}
      text={text}
    />
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ConversationList", () => {
  it("links each conversation, by its first question, to its own page", async () => {
    const fetch = answerWith(200, listed);

    show();

    expect(
      await screen.findByRole("link", { name: /leakage\?/ })
    ).toHaveAttribute("href", `/en/conversations/${english}`);
    expect(
      screen.getByRole("link", { name: /ماذا يقول التقرير/ })
    ).toHaveAttribute("href", `/en/conversations/${arabic}`);
    expect(fetch).toHaveBeenCalledWith("/api/conversations", expect.anything());
  });

  it("marks the conversation on the page as the current one", async () => {
    answerWith(200, listed);

    show({ current: arabic });

    expect(
      await screen.findByRole("link", { current: "page" })
    ).toHaveAttribute("href", `/en/conversations/${arabic}`);
  });

  it("writes the time in Western digits in Arabic, as every other number", async () => {
    answerWith(200, listed);

    show({ language: "ar" });

    const times = await screen.findAllByRole("time");
    expect(times[0]).toHaveTextContent(/2026/);
    expect(times[0].textContent).not.toMatch(/[٠-٩]/);
  });

  it("says there are none yet when the list is empty", async () => {
    answerWith(200, []);

    show();

    expect(await screen.findByRole("status")).toHaveTextContent(text.empty);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it.each([
    ["the API is not available", 502, { error: "The API is not available." }],
    ["the list is not the shape it reads", 200, [{ thread_id: "../x" }]],
  ])(
    "says the list could not be loaded when %s",
    async (_name, status, body) => {
      answerWith(status, body);

      show();

      expect(await screen.findByRole("alert")).toHaveTextContent(text.failed);
    }
  );

  it("sends a visitor whose session has ended to sign in", async () => {
    answerWith(401, { error: "Sign in first." });
    const onSessionEnded = vi.fn();

    show({ onSessionEnded });

    await screen.findByRole("alert");
    expect(onSessionEnded).toHaveBeenCalledOnce();
  });
});
