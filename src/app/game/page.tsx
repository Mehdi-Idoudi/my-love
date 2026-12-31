import { redirect } from "next/navigation";
import { giftGameUrl } from "@/lib/networking/gift-room";

export default function GamePage() {
  redirect(giftGameUrl("ioana"));
}
