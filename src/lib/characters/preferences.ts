import { CHARACTER_IDS, DEFAULT_APPEARANCES, type Appearance, type CharacterId } from "./types";

type Preferences = Record<CharacterId, Appearance>;
const KEY = "everafter.character-appearance.v1";
const EVENT = "everafter-character-appearance";
const defaults = JSON.stringify(DEFAULT_APPEARANCES);
let memory = defaults;

export function appearanceSnapshot() {
  try { return localStorage.getItem(KEY) || memory; } catch { return memory; }
}

export function parseAppearances(snapshot: string): Preferences {
  try {
    const data = JSON.parse(snapshot) as Partial<Preferences>;
    const result = { ...DEFAULT_APPEARANCES };
    for (const id of CHARACTER_IDS) {
      const entry = data[id];
      if (!entry) continue;
      const color = (value: string, fallback: string) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
      result[id] = {
        hair: ["Crop", "Sweep", "Long"].includes(entry.hair) ? entry.hair : result[id].hair,
        outfit: ["Coat", "Jacket"].includes(entry.outfit) ? entry.outfit : result[id].outfit,
        hairColor: color(entry.hairColor, result[id].hairColor),
        outfitColor: color(entry.outfitColor, result[id].outfitColor),
        accentColor: color(entry.accentColor, result[id].accentColor),
        skinColor: color(entry.skinColor, result[id].skinColor),
      };
    }
    return result;
  } catch { return DEFAULT_APPEARANCES; }
}

export function subscribeAppearances(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}

export function updateAppearance(id: CharacterId, patch: Partial<Appearance>) {
  const current = parseAppearances(appearanceSnapshot());
  memory = JSON.stringify({ ...current, [id]: { ...current[id], ...patch } });
  try { localStorage.setItem(KEY, memory); } catch { /* Keep this session's preferences in memory. */ }
  window.dispatchEvent(new Event(EVENT));
}

export const serverAppearanceSnapshot = () => defaults;
