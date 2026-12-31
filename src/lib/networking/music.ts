export const MUSIC_TRACKS = [
  { title: "La Maritza", artist: "Piano Version", file: "La Maritza - Piano Version.mp3" },
  { title: "Love Story", artist: "Indila", file: "Love Story - Indila.mp3" },
  { title: "Hijo de la Luna", artist: "Piano Version", file: "Hijo de la Luna - Piano Version.mp3" },
] as const;

export type MusicView = { trackIndex: number; playing: boolean; position: number; startedAt: number };
export const EMPTY_MUSIC: MusicView = { trackIndex: 0, playing: false, position: 0, startedAt: 0 };
