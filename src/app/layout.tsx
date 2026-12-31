import type { Metadata } from "next";
import "./globals.css";
import "@fontsource/caveat/latin-400.css";
import "@fontsource/caveat/latin-600.css";
import "@fontsource/dancing-script/latin-400.css";
import { LetterSong } from "@/components/gift/letter-song";

export const metadata: Metadata = {
  title: { default: "A letter for Ioana", template: "%s" },
  description: "A private letter and a little world for two.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body><LetterSong />{children}</body>
    </html>
  );
}

