import Link from "next/link";

import { getDictionary } from "@/lib/dictionaries";
import {
  type InterfaceLanguage,
  otherLanguage,
} from "@/lib/interface-language";

import { buttonVariants } from "@/components/ui/button";

/**
 * A link to the chat in the other interface language, named in that
 * language: a person who can't read this page's language can still find
 * their own.
 */
export function LanguageSwitch({ language }: { language: InterfaceLanguage }) {
  const other = otherLanguage(language);
  const { language: text } = getDictionary(language);

  return (
    <nav aria-label={text.switchLabel}>
      <Link
        href={`/${other}`}
        lang={other}
        hrefLang={other}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {getDictionary(other).language.name}
      </Link>
    </nav>
  );
}
