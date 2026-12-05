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
