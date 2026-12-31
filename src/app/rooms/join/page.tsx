import Link from "next/link";
import { RoomLayout } from "@/components/rooms/room-layout";
import { RoomForm } from "@/components/rooms/room-form";

export default function JoinRoomPage() {
  return <RoomLayout step={1}><RoomForm mode="join" /><p className="form-switch">Starting a date? <Link href="/rooms/create">Create a room</Link></p></RoomLayout>;
}
