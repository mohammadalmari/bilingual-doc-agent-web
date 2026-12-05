import { describe, expect, it } from "vitest";

import { isolateNumbers } from "@/lib/direction";

const numbersIn = (text: string) =>
  isolateNumbers(text)
    .filter((piece) => piece.type === "number")
    .map((piece) => piece.text);

describe("isolateNumbers", () => {
  it.each([
    ["a number after an English name", "في Northern Plant 18 بالمئة", ["18"]],
    ["a year at a sentence's end", "عام 2023.", ["2023"]],
    ["Arabic-Indic digits", "بلغ ١٨ بالمئة", ["١٨"]],
    ["Extended Arabic-Indic digits", "سال ۱۸", ["۱۸"]],
    ["a decimal and thousands", "1,200.5 m", ["1,200.5"]],
    ["an Arabic decimal separator", "٣٫٥ مليون", ["٣٫٥"]],
    ["a range of years, kept whole", "2020-2023", ["2020-2023"]],
    ["a percent sign, kept with its number", "18% و ١٨٪", ["18%", "١٨٪"]],
    ["two numbers", "120 كم في 2023", ["120", "2023"]],
  ])("isolates %s", (_why, text, numbers) => {
    expect(numbersIn(text)).toEqual(numbers);
  });

  // Chosen, not wanted: plain text can't tell this from a number that
  // belongs to the Arabic after it, and isolating keeps that case in order.
  it("isolates a number that ends an English title, splitting the title in Arabic text", () => {
    expect(numbersIn("وفق Annual Report 2023 فإن")).toEqual(["2023"]);
  });

  it.each([
    ["a number inside a word", "A4 paper"],
    ["a number after a hyphen", "COVID-19"],
    ["a number before letters", "the 18th year"],
    ["a number that runs into a word", "1.5x faster"],
    ["no number", "Leakage fell."],
  ])("leaves alone %s", (_why, text) => {
    expect(numbersIn(text)).toEqual([]);
  });

  it("keeps every character, in order", () => {
    const text = "بلغ التسرب في Northern Plant 18 بالمئة عام 2023.";

    expect(
      isolateNumbers(text)
        .map((piece) => piece.text)
        .join("")
    ).toBe(text);
  });
});
