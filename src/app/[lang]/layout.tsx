import type { Metadata } from "next";
import { Geist, Geist_Mono, Roboto } from "next/font/google";
import { notFound } from "next/navigation";

import { getDictionary } from "@/lib/dictionaries";
import {
  directionOf,
  interfaceLanguages,
  isInterfaceLanguage,
} from "@/lib/interface-language";
import { cn } from "@/lib/utils";

import "../globals.css";

const roboto = Roboto({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Both languages are built ahead of time. Any other first segment is
// rendered on request, and is not found.
export function generateStaticParams() {
  return interfaceLanguages.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return isInterfaceLanguage(lang) ? getDictionary(lang).metadata : {};
}

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isInterfaceLanguage(lang)) {
    notFound();
  }

  return (
    // The interface language sets the page's direction. Text from a person,
    // a document or the model sets its own, where it is rendered.
    <html
      lang={lang}
      dir={directionOf(lang)}
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        "font-sans",
        roboto.variable
      )}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
