import { describe, expect, it } from "vitest";

import { MAX_QUESTION_CHARACTERS, parseQuestion } from "@/lib/question";

const THREAD = "0b7e2f4c-6a1d-4c39-9f0e-5d2a8c1b7e01";

describe("parseQuestion", () => {
  it("gives the question without the space around it", () => {
    expect(parseQuestion({ question: "  ماذا عن التسرب؟\n" })).toEqual({
      question: "ماذا عن التسرب؟",
      threadId: null,
    });
  });

  it("gives the conversation a follow-up continues", () => {
    expect(
      parseQuestion({ question: "And in 2022?", thread_id: THREAD })
    ).toEqual({ question: "And in 2022?", threadId: THREAD });
  });

  it("reads a thread id of null as a question that starts a conversation", () => {
    expect(parseQuestion({ question: "Leakage?", thread_id: null })).toEqual({
      question: "Leakage?",
      threadId: null,
    });
  });

  it.each([
    ["the longest question", "a".repeat(MAX_QUESTION_CHARACTERS)],
    // An emoji is one character and two UTF-16 units: counted as one, as
    // the API counts it.
    ["the longest question in emoji", "🙂".repeat(MAX_QUESTION_CHARACTERS)],
  ])("accepts %s", (_name, question) => {
    expect(parseQuestion({ question })?.question).toBe(question);
  });

  it.each([
    ["a question one character too long", { question: "a".repeat(2001) }],
    ["an empty question", { question: "" }],
    ["a question of spaces", { question: "  \n " }],
    ["a question that is not text", { question: 42 }],
    ["a body with no question", { text: "Hello" }],
    ["a body that is a list", ["Hello"]],
    ["a body that is text", "Hello"],
    ["no body", null],
    // Only a thread id is ever put in the API's request.
    [
      "a thread id that is a path",
      { question: "Hello", thread_id: "../documents" },
    ],
    [
      "a thread id in capitals",
      { question: "Hello", thread_id: THREAD.toUpperCase() },
    ],
    ["a thread id that is not text", { question: "Hello", thread_id: 7 }],
  ])("refuses %s", (_name, body) => {
    expect(parseQuestion(body)).toBeNull();
  });
});
