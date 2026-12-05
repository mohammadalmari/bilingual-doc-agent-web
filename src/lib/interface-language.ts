/**
 * The interface language: the language of the labels and buttons, which the
 * address carries (`/en`, `/ar`). It sets the page's direction. It says
 * nothing about the language of a question or an answer.
 */
export const interfaceLanguages = ["en", "ar"] as const;

export type InterfaceLanguage = (typeof interfaceLanguages)[number];

export type Direction = "ltr" | "rtl";

export function isInterfaceLanguage(value: string): value is InterfaceLanguage {
  return (interfaceLanguages as readonly string[]).includes(value);
}

export function directionOf(language: InterfaceLanguage): Direction {
  return language === "ar" ? "rtl" : "ltr";
}

/** The interface language the switch on a page offers: the other one. */
export function otherLanguage(language: InterfaceLanguage): InterfaceLanguage {
  return language === "ar" ? "en" : "ar";
}

/**
 * The interface language a browser asks for in its `Accept-Language`
 * header: the one of the two it ranks highest, English when it names
 * neither. Only the language counts, not the region: `ar-SA` is Arabic.
 */
export function preferredLanguage(
  acceptLanguage: string | null
): InterfaceLanguage {
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((entry, order) => {
      const [tag, ...parameters] = entry.trim().split(";");
      const q = parameters
        .map((parameter) => parameter.trim())
        .find((parameter) => /^q=/i.test(parameter));
      return {
        language: tag.trim().split("-")[0].toLowerCase(),
        // A weight that isn't a number is not a reason to pick it.
        weight: q === undefined ? 1 : Number(q.slice(2)) || 0,
        order,
      };
    })
    // A weight of 0 means "not this one".
    .filter(({ weight }) => weight > 0)
    .sort((a, b) => b.weight - a.weight || a.order - b.order);

  const chosen = ranked.find(({ language }) =>
    isInterfaceLanguage(language)
  )?.language;
  return chosen !== undefined && isInterfaceLanguage(chosen) ? chosen : "en";
}
