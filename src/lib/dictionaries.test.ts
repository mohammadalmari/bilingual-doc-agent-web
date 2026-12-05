import { describe, expect, it, vi } from "vitest";

import { interfaceLanguages } from "@/lib/interface-language";

// The dictionaries are kept from the browser by this import; it has
// nothing to guard in a test.
vi.mock("server-only", () => ({}));

const { getDictionary } = await import("@/lib/dictionaries");

function texts(entry: unknown, path = ""): [string, unknown][] {
  return typeof entry === "object" && entry !== null
    ? Object.entries(entry).flatMap(([key, value]) =>
        texts(value, path ? `${path}.${key}` : key)
      )
    : [[path, entry]];
}

describe("the dictionaries", () => {
  it.each(interfaceLanguages)("have no empty text in %s", (language) => {
    const empty = texts(getDictionary(language)).filter(
      ([, text]) => typeof text !== "string" || text.trim() === ""
    );

    expect(empty).toEqual([]);
  });

  it("write every Arabic text in Arabic", () => {
    const notArabic = texts(getDictionary("ar")).filter(
      ([, text]) => !/[؀-ۿ]/.test(String(text))
    );

    expect(notArabic).toEqual([]);
  });
});
