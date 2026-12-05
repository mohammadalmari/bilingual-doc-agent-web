"use client";

import { useActionState, useId } from "react";

import { signIn, type SignInState } from "@/app/actions/demo-login";
import type { Dictionary } from "@/lib/dictionaries";
import type { InterfaceLanguage } from "@/lib/interface-language";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

// An invalid field turns everything in it the destructive colour, the typed
// text included, and red on the input's grey fill is 4.3:1, under WCAG AA.
// The label, border and message already say it is wrong; what was typed
// stays readable.
const typedText = "text-foreground";

const notYetTried: SignInState = { failed: false, username: "" };

/**
 * The demo credential's two fields. Sent as a plain form, so it works
 * before the page's script has loaded.
 */
export function SignInForm({
  language,
  text,
}: {
  language: InterfaceLanguage;
  text: Dictionary["signIn"];
}) {
  const [state, action, pending] = useActionState(
    signIn.bind(null, language),
    notYetTried
  );
  const usernameId = useId();
  const passwordId = useId();
  const errorId = useId();

  return (
    <form action={action}>
      <FieldGroup>
        <Field data-invalid={state.failed || undefined}>
          <FieldLabel htmlFor={usernameId}>{text.username}</FieldLabel>
          <Input
            id={usernameId}
            name="username"
            className={typedText}
            defaultValue={state.username}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            aria-invalid={state.failed || undefined}
            aria-describedby={state.failed ? errorId : undefined}
          />
        </Field>
        <Field data-invalid={state.failed || undefined}>
          <FieldLabel htmlFor={passwordId}>{text.password}</FieldLabel>
          <Input
            id={passwordId}
            name="password"
            className={typedText}
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={state.failed || undefined}
            aria-describedby={state.failed ? errorId : undefined}
          />
        </Field>
        {state.failed && <FieldError id={errorId}>{text.failed}</FieldError>}
        <Field>
          <Button type="submit" disabled={pending}>
            {text.submit}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
