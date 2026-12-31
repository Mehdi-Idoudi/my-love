export const GIFT_ROOM_CODE = "DA7E01";
export const GIFT_PLAYERS = {
  ioana: { name: "Ioana", character: "mira" },
  mehdi: { name: "Mehdi", character: "adrian" },
} as const;
export type GiftPlayer = keyof typeof GIFT_PLAYERS;
export function isGiftPlayer(value: unknown): value is GiftPlayer {
  return value === "ioana" || value === "mehdi";
}
export function giftGameUrl(player: GiftPlayer) {
  return `/play/${GIFT_ROOM_CODE}?as=${player}`;
}
