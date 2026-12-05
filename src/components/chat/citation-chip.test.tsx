import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import type { Citation } from "@/lib/stream-contract";

import { CitationChip } from "@/components/chat/citation-chip";

function citation(title: Citation["document_title"]): Citation {
  return {
    handle: "P1",
    document_id: "annual-report-2023",
    document_title: title,
    locator: { type: "page", page: 4, page_label: "iv" },
    snippet: "",
  };
}

const both = { en: "Annual Report 2023", ar: "التقرير السنوي 2023" };

describe("CitationChip", () => {
  it.each([
    ["English", "en", "page {page}", "Annual Report 2023 · page 4"],
    ["Arabic", "ar", "صفحة {page}", "التقرير السنوي 2023 · صفحة 4"],
  ] as const)(
    "shows the title and the page in an %s interface",
    (_name, language, pageText, shown) => {
      const { container } = render(
        <CitationChip
          citation={citation(both)}
          language={language}
          pageText={pageText}
        />
      );

      expect(container).toHaveTextContent(shown);
    }
  );

  it.each([
    [
      "an English title only, in Arabic",
      "ar",
      { en: both.en, ar: null },
      both.en,
    ],
    [
      "an Arabic title only, in English",
      "en",
      { en: null, ar: both.ar },
      both.ar,
    ],
  ] as const)(
    "shows the title the document has when it has %s",
    (_name, language, title, shown) => {
      render(
        <CitationChip
          citation={citation(title)}
          language={language}
          pageText="{page}"
        />
      );

      expect(screen.getByText(shown)).toBeInTheDocument();
    }
  );

  it("is laid out in the interface's direction, whatever the title's", () => {
    const { container } = render(
      <CitationChip
        citation={citation({ en: both.en, ar: null })}
        language="ar"
        pageText="صفحة {page}"
      />
    );

    expect(container.firstElementChild).toHaveAttribute("dir", "rtl");
  });

  it.each([
    [
      "an Arabic title in the English interface",
      "en",
      { en: null, ar: both.ar },
      both.ar,
      "ar",
    ],
    [
      "an English title in the Arabic interface",
      "ar",
      { en: both.en, ar: null },
      both.en,
      "en",
    ],
    ["a title in the interface's own language", "ar", both, both.ar, "ar"],
  ] as const)(
    "says which language the title is in, for %s",
    (_name, language, title, shown, spoken) => {
      render(
        <CitationChip
          citation={citation(title)}
          language={language}
          pageText="{page}"
        />
      );

      // A screen reader picks its voice from this.
      expect(screen.getByText(shown)).toHaveAttribute("lang", spoken);
    }
  );
});
