export const CHAT_LIMIT = 160;
export const CHAT_HISTORY = 200;
export type ChatMessage = { id: number; playerId: string; name: string; text: string };
export function cleanChat(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, CHAT_LIMIT);
}
