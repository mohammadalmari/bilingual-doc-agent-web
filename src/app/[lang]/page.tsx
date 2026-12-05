import { notFound } from "next/navigation";

import { getDictionary } from "@/lib/dictionaries";
import { isInterfaceLanguage } from "@/lib/interface-language";

import { Chat } from "@/components/chat/chat";
import { LanguageSwitch } from "@/components/language-switch";
import { SignOutButton } from "@/components/sign-out-button";

export default async function ChatPage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isInterfaceLanguage(lang)) {
    notFound();
  }
  const { chat, signIn } = getDictionary(lang);

  return (
    // The height of the window, so the conversation scrolls inside the page
    // and the question box stays in reach.
    <main className="flex h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 pt-6 pb-2">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-heading text-xl font-semibold">{chat.heading}</h1>
          <div className="flex items-center gap-2">
            <LanguageSwitch language={lang} />
            <SignOutButton language={lang} text={signIn} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{chat.introduction}</p>
      </header>
      <Chat language={lang} text={chat} />
    </main>
  );
}
