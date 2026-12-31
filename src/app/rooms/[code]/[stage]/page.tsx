import { notFound } from "next/navigation";
import { RoomLayout } from "@/components/rooms/room-layout";
import { RoomFlow } from "@/components/rooms/room-flow";

export default async function RoomStagePage({ params }: { params: Promise<{ code: string; stage: string }> }) {
  const { code, stage } = await params;
  if (!/^[A-F0-9]{6}$/.test(code) || (stage !== "waiting" && stage !== "loading" && stage !== "entry")) notFound();
  return <RoomLayout step={stage === "waiting" ? 2 : 3}><RoomFlow code={code} stage={stage} /></RoomLayout>;
}
