import { signOut } from "@/app/actions/demo-login";
import type { Dictionary } from "@/lib/dictionaries";
import type { InterfaceLanguage } from "@/lib/interface-language";

import { Button } from "@/components/ui/button";

/** Ends the demo session. A form, so it works without the page's script. */
export function SignOutButton({
  language,
  text,
}: {
  language: InterfaceLanguage;
  text: Dictionary["signIn"];
}) {
  return (
    <form action={signOut.bind(null, language)}>
      <Button type="submit" variant="ghost" size="sm">
        {text.signOut}
      </Button>
    </form>
  );
}
