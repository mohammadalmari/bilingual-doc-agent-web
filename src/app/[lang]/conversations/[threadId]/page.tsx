import { Suspense } from "react";

import { notFound } from "next/navigation";

import { isInterfaceLanguage } from "@/lib/interface-language";

import { ChatScreen } from "@/components/chat/chat-screen";

async function Conversation({
  params,
}: Pick<PageProps<"/[lang]/conversations/[threadId]">, "params">) {
  const { lang, threadId } = await params;
  if (!isInterfaceLanguage(lang)) {
    notFound();
  }
  // The chat checks the thread id, and says so when no conversation has it.
  return <ChatScreen language={lang} threadId={threadId} />;
}

/** An earlier conversation, reopened at its own address. */
export default function ConversationPage({
  params,
}: PageProps<"/[lang]/conversations/[threadId]">) {
  // The thread id is known only when the page is asked for, not when it is
  // built.
  return (
    <Suspense>
      <Conversation params={params} />
    </Suspense>
  );
}
