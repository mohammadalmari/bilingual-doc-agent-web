import { describe, expect, it } from "vitest";

import { documentFileUrl, isDocumentId, totalLength } from "@/lib/document";

describe("isDocumentId", () => {
  it.each([
    ["a manifest id", "annual-report-2023"],
    ["one word", "report"],
    ["the longest an id may be", "a".repeat(100)],
  ])("accepts %s", (_name, id) => {
    expect(isDocumentId(id)).toBe(true);
  });

  it.each([
    ["an empty id", ""],
    ["a parent folder", ".."],
    ["a path", "reports/annual"],
    ["an encoded parent folder", "%2e%2e"],
    ["capitals", "Annual-Report"],
    ["a doubled hyphen", "annual--report"],
    ["a trailing hyphen", "annual-"],
    ["a query", "annual?x=1"],
    ["an Arabic word", "تقرير"],
    ["an id longer than the manifest allows", "a".repeat(101)],
  ])("refuses %s", (_name, id) => {
    expect(isDocumentId(id)).toBe(false);
  });
});

describe("documentFileUrl", () => {
  it("is this app's own route, not the API's", () => {
    expect(documentFileUrl("annual-report-2023")).toBe(
      "/api/documents/annual-report-2023/file"
    );
  });
});

describe("totalLength", () => {
  it.each([
    ["a range of a known length", "bytes 0-65535/2269844", 2269844],
    ["a range of an unknown length", "bytes 0-65535/*", null],
    ["a refused range", "bytes */2269844", null],
    ["no header", null, null],
  ])("reads %s", (_name, header, length) => {
    expect(totalLength(header)).toBe(length);
  });
});
