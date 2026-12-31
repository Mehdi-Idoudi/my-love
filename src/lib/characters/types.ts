export type CharacterId = "adrian" | "mira";
export type CharacterAction = "Wave" | "Sit" | "Eat" | "Hug" | "Dance" | "TurnLeft" | "TurnRight";
export type Locomotion = "Idle" | "Walk" | "Run";
export type HairStyle = "Crop" | "Sweep" | "Long";
export type OutfitStyle = "Coat" | "Jacket";

export type Appearance = {
  hair: HairStyle;
  outfit: OutfitStyle;
  hairColor: string;
  outfitColor: string;
  accentColor: string;
  skinColor: string;
};

export const CHARACTER_IDS: CharacterId[] = ["adrian", "mira"];
export const CHARACTER_NAMES: Record<CharacterId, string> = { adrian: "Adrian", mira: "Mira" };
export const DEFAULT_APPEARANCES: Record<CharacterId, Appearance> = {
  adrian: { hair: "Crop", outfit: "Coat", hairColor: "#3a302c", outfitColor: "#496c60", accentColor: "#d7ad69", skinColor: "#b98160" },
  mira: { hair: "Long", outfit: "Jacket", hairColor: "#51352c", outfitColor: "#667a82", accentColor: "#d7ad69", skinColor: "#c79372" },
};

export const CLIP_NAMES = ["Idle", "Walk", "Run", "TurnLeft", "TurnRight", "Wave", "Sit", "Hug", "Dance"] as const;
