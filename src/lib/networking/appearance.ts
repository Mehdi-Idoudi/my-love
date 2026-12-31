import { DEFAULT_APPEARANCES, type Appearance, type CharacterId } from "../characters/types";

export function parseLook(value: unknown, id: CharacterId): Appearance {
  const fallback = DEFAULT_APPEARANCES[id];
  if (!value || typeof value !== "object") return { ...fallback };
  const v = value as Record<string, unknown>;
  const color = (key: "hairColor" | "outfitColor" | "accentColor" | "skinColor") =>
    typeof v[key] === "string" && /^#[0-9a-f]{6}$/i.test(v[key]) ? v[key] : fallback[key];
  return {
    hair: v.hair === "Crop" || v.hair === "Sweep" || v.hair === "Long" ? v.hair : fallback.hair,
    outfit: v.outfit === "Coat" || v.outfit === "Jacket" ? v.outfit : fallback.outfit,
    hairColor: color("hairColor"), outfitColor: color("outfitColor"),
    accentColor: color("accentColor"), skinColor: color("skinColor"),
  };
}
