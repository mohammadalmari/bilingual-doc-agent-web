import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { InterfaceLanguage } from "@/lib/interface-language";
import type { Citation } from "@/lib/stream-contract";

import { CitationChip } from "@/components/chat/citation-chip";

function citation(
  title: Citation["document_title"],
  pageLabel: string | null = null,
  snippet = "Leakage fell to 18 percent."
): Citation {
  return {
    handle: "P1",
    document_id: "annual-report-2023",
    document_title: title,
    locator: { type: "page", page: 4, page_label: pageLabel },
    snippet,
  };
}

const both = { en: "Annual Report 2023", ar: "التقرير السنوي 2023" };

const texts = {
  en: {
    page: "page {page}",
    pageWithLabel: "page {label} (file page {page})",
    row: "row {range}",
    rows: "rows {range}",
  },
  ar: {
    page: "صفحة {page}",
    pageWithLabel: "صفحة {label} (ملف {page})",
    row: "الصف {range}",
    rows: "الصفوف {range}",
  },
} as const;

function sheetCitation(firstRow: number, lastRow: number): Citation {
  return {
    handle: "T1",
    document_id: "water-tariffs-2023",
    document_title: { en: "Water Tariffs 2023", ar: "تعرفة المياه 2023" },
    locator: {
      type: "sheet",
      sheet: "التعرفة",
      first_row: firstRow,
      last_row: lastRow,
    },
    snippet: "",
  };
}

function show(
  cited: Citation,
  language: InterfaceLanguage = "en",
  onOpen: (citation: Citation, opener: HTMLElement) => void = () => {}
) {
  return render(
    <CitationChip
      citation={cited}
      language={language}
      text={texts[language]}
      onOpen={onOpen}
    />
  );
}

describe("CitationChip", () => {
  it.each([
    ["English", "en", "Annual Report 2023 · page 4"],
    ["Arabic", "ar", "التقرير السنوي 2023 · صفحة 4"],
  ] as const)(
    "shows the title and the page in an %s interface",
    (_name, language, shown) => {
      show(citation(both), language);

      expect(screen.getByRole("button")).toHaveTextContent(shown);
    }
  );

  it.each([
    ["English", "en", "Annual Report 2023 · page iv (file page 4)"],
    ["Arabic", "ar", "التقرير السنوي 2023 · صفحة iv (ملف 4)"],
  ] as const)(
    "shows the page label beside the page in an %s interface",
    (_name, language, shown) => {
      show(citation(both, "iv"), language);

      expect(screen.getByRole("button")).toHaveTextContent(shown);
    }
  );

  it.each([
    ["English", "en", 3, 6, "Water Tariffs 2023 · التعرفة · rows 3–6"],
    ["Arabic", "ar", 3, 6, "تعرفة المياه 2023 · التعرفة · الصفوف 3–6"],
    [
      "English, for one row",
      "en",
      4,
      4,
      "Water Tariffs 2023 · التعرفة · row 4",
    ],
    ["Arabic, for one row", "ar", 4, 4, "تعرفة المياه 2023 · التعرفة · الصف 4"],
  ] as const)(
    "shows the title, the sheet and its rows in an %s interface",
    (_name, language, first, last, shown) => {
      show(sheetCitation(first, last), language);

      expect(screen.getByRole("button")).toHaveTextContent(shown);
    }
  );

  it("keeps the rows in order in a right-to-left chip", () => {
    show(sheetCitation(3, 6), "ar");

    // Drawn right to left, `3–6` would read `6–3`.
    expect(screen.getByText("3–6")).toHaveAttribute("dir", "ltr");
  });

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
      show(citation(title), language);

      expect(screen.getByText(shown)).toBeInTheDocument();
    }
  );

  it("is laid out in the interface's direction, whatever the title's", () => {
    show(citation({ en: both.en, ar: null }), "ar");

    expect(screen.getByRole("button")).toHaveAttribute("dir", "rtl");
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
      show(citation(title), language);

      // A screen reader picks its voice from this.
      expect(screen.getByText(shown)).toHaveAttribute("lang", spoken);
    }
  );

  it("opens the citation it shows when pressed", async () => {
    const onOpen = vi.fn();
    const cited = citation(both, "iv");
    show(cited, "en", onOpen);

    await userEvent.click(screen.getByRole("button"));

    expect(onOpen).toHaveBeenCalledWith(cited, screen.getByRole("button"));
  });

  it("previews the cited passage when hovered", async () => {
    show(citation(both, null, "انخفض التسرب إلى 18 بالمئة."), "en");

    await userEvent.hover(screen.getByRole("button"));

    // In the passage's own direction, not the interface's.
    expect(
      await screen.findByText("انخفض التسرب إلى 18 بالمئة.", {
        selector: "[data-slot=tooltip-content] *",
      })
    ).toHaveAttribute("dir", "auto");
  });

  it("gives a screen reader the passage as the chip's description", () => {
    show(citation(both, null, "Leakage fell to 18 percent."));

    expect(screen.getByRole("button")).toHaveAccessibleDescription(
      "Leakage fell to 18 percent."
    );
  });

  it("describes nothing when the citation's passage is blank", () => {
    show(citation(both, null, "  "));

    expect(screen.getByRole("button")).not.toHaveAttribute("aria-describedby");
  });
});
