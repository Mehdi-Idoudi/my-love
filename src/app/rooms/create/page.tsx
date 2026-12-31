import Link from "next/link";
import { RoomLayout } from "@/components/rooms/room-layout";
import { RoomForm } from "@/components/rooms/room-form";

export default function CreateRoomPage() {
  return <RoomLayout step={1}><RoomForm mode="create" /><p className="form-switch">Already have a code? <Link href="/rooms/join">Join a room</Link></p></RoomLayout>;
}
