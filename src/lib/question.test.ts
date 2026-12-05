import { describe, expect, it } from "vitest";

import { MAX_QUESTION_CHARACTERS, parseQuestion } from "@/lib/question";

describe("parseQuestion", () => {
  it("gives the question without the space around it", () => {
    expect(parseQuestion({ question: "  ماذا عن التسرب؟\n" })).toBe(
      "ماذا عن التسرب؟"
    );
  });

  it.each([
    ["the longest question", "a".repeat(MAX_QUESTION_CHARACTERS)],
    // An emoji is one character and two UTF-16 units: counted as one, as
    // the API counts it.
    ["the longest question in emoji", "🙂".repeat(MAX_QUESTION_CHARACTERS)],
  ])("accepts %s", (_name, question) => {
    expect(parseQuestion({ question })).toBe(question);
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
  ])("refuses %s", (_name, body) => {
    expect(parseQuestion(body)).toBeNull();
  });
});
