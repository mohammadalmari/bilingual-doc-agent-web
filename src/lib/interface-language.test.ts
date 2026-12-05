import { describe, expect, it } from "vitest";

import { preferredLanguage } from "@/lib/interface-language";

describe("preferredLanguage", () => {
  it.each([
    ["Arabic first", "ar-SA,ar;q=0.9,en;q=0.8", "ar"],
    ["English first", "en-US,en;q=0.9,ar;q=0.8", "en"],
    [
      "Arabic ranked above English after another language",
      "fr,ar;q=0.8,en;q=0.5",
      "ar",
    ],
    ["a region only", "ar-EG", "ar"],
    ["upper case", "AR", "ar"],
    ["weights out of order", "en;q=0.4, ar;q=0.7", "ar"],
    ["equal weights: the first named", "ar, en", "ar"],
    ["Arabic refused", "ar;q=0, en;q=0.1", "en"],
    ["neither language", "fr-FR,de;q=0.9", "en"],
    ["any language", "*", "en"],
    ["no header", null, "en"],
    ["an empty header", "", "en"],
    ["a broken weight", "ar;q=abc, en;q=0.5", "en"],
  ] as const)("chooses for %s", (_why, header, chosen) => {
    expect(preferredLanguage(header)).toBe(chosen);
  });
});
