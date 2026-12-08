import { getDictionary } from "@/lib/dictionaries";
import type { InterfaceLanguage } from "@/lib/interface-language";

import { Chat } from "@/components/chat/chat";
import { LanguageSwitch } from "@/components/language-switch";
import { SignOutButton } from "@/components/sign-out-button";

/**
 * The chat page: a new conversation, or an earlier one reopened by its
 * thread id.
 */
export function ChatScreen({
  language,
  threadId,
}: {
  language: InterfaceLanguage;
  threadId: string | null;
}) {
  const { chat, signIn } = getDictionary(language);

  return (
    // The height of the window, so the conversation scrolls inside the page
    // and the question box stays in reach.
    <main className="flex h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 pt-6 pb-2">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-heading text-xl font-semibold">{chat.heading}</h1>
          <div className="flex items-center gap-2">
            <LanguageSwitch language={language} threadId={threadId} />
            <SignOutButton language={language} text={signIn} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{chat.introduction}</p>
      </header>
      <Chat language={language} threadId={threadId} text={chat} />
    </main>
  );
}
