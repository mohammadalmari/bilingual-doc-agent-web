import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getDictionary } from "@/lib/dictionaries";
import { isInterfaceLanguage } from "@/lib/interface-language";

import { LanguageSwitch } from "@/components/language-switch";
import { SignInForm } from "@/components/sign-in-form";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/sign-in">): Promise<Metadata> {
  const { lang } = await params;
  if (!isInterfaceLanguage(lang)) {
    return {};
  }
  const { metadata, signIn } = getDictionary(lang);
  return { title: `${signIn.heading} · ${metadata.title}` };
}

/**
 * Where a visitor without a session is sent (`src/proxy.ts`). The demo
 * has one shared credential and no accounts.
 */
export default async function SignInPage({
  params,
}: PageProps<"/[lang]/sign-in">) {
  const { lang } = await params;
  if (!isInterfaceLanguage(lang)) {
    notFound();
  }
  const { signIn } = getDictionary(lang);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-4 py-6">
      <div className="flex justify-end">
        <LanguageSwitch language={lang} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold">{signIn.heading}</h1>
          </CardTitle>
          <CardDescription>{signIn.introduction}</CardDescription>
        </CardHeader>
        <CardContent>
          <SignInForm language={lang} text={signIn} />
        </CardContent>
      </Card>
    </main>
  );
}
