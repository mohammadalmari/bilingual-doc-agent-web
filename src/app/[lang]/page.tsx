import { notFound } from "next/navigation";

import { isInterfaceLanguage } from "@/lib/interface-language";

import { ChatScreen } from "@/components/chat/chat-screen";

export default async function ChatPage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isInterfaceLanguage(lang)) {
    notFound();
  }
  return <ChatScreen language={lang} threadId={null} />;
}
