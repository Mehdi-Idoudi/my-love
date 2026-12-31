import type { Metadata } from "next";
import { LoveLetter } from "@/components/gift/love-letter";

export const metadata: Metadata = { title: "A letter for Mehdi" };

export default function MehdiPage() {
  return <LoveLetter recipient="Mehdi" sender="Ioana" />;
}
