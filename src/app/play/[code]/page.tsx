import { notFound } from "next/navigation";
import { OnlineGame } from "@/components/networking/online-game";
import { ROOM_CODE } from "@/lib/networking/contracts";
import { GIFT_ROOM_CODE, isGiftPlayer } from "@/lib/networking/gift-room";
import "@/app/game/city.css";

export default async function PlayPage({ params, searchParams }: {
  params: Promise<{ code: string }>; searchParams: Promise<{ as?: string | string[] }>;
}) {
  const { code } = await params;
  if (!ROOM_CODE.test(code)) notFound();
  const { as } = await searchParams;
  const player = code === GIFT_ROOM_CODE ? (isGiftPlayer(as) ? as : "ioana") : undefined;
  return <OnlineGame code={code} giftPlayer={player} />;
}
