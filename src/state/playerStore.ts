import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY, getLoopsByCategory } from '../loops';
import type { LoopCategory, PatternEvent, SongSection } from '../loops/types';
import type { LoopPlayerState } from '../audio/LoopPlayer';

// Only discrete, human-scale state lives here (same convention as
// ../state/appStore.ts). The smoothly-moving playhead is intentionally
// NOT here — see src/components/loopPlayer/useLoopPlayerPosition.ts —
// because pushing a ~60fps position update through this store would
// re-render every subscribed component on every frame, exactly what
// spec section 11/architecture notes warn against for camera frames.

export interface ChordProgressionStep {
  symbol: string;
  bars: number;
}

export interface ArrangementSection {
  id: string;
  section: SongSection;
  loopId: string | null;
  chord: string;
}

interface PlayerState {
  currentLoopId: string | null;
  currentChord: string;
  progression: ChordProgressionStep[];
  bpm: number;
  speed: number;
  loopMode: boolean;
  volumeDb: number;
  muted: boolean;
  metronomeOn: boolean;
  countInBars: 0 | 1 | 2;
  playbackState: LoopPlayerState;
  currentEvent: PatternEvent | null;

  queue: string[];
  categoryContext: LoopCategory | null;
  shuffleOn: boolean;

  favorites: string[];
  recents: string[];
  playlists: Record<string, string[]>;
  arrangement: ArrangementSection[];

  setCurrentLoopId: (id: string | null) => void;
  setCurrentChord: (symbol: string) => void;
  setProgression: (steps: ChordProgressionStep[]) => void;
  addChordToProgression: (symbol: string) => void;
  removeChordFromProgression: (index: number) => void;
  reorderProgression: (fromIndex: number, toIndex: number) => void;
  clearProgression: () => void;

  setBpm: (bpm: number) => void;
  setSpeed: (speed: number) => void;
  setLoopMode: (on: boolean) => void;
  setVolumeDb: (db: number) => void;
  setMuted: (muted: boolean) => void;
  setMetronomeOn: (on: boolean) => void;
  setCountInBars: (bars: 0 | 1 | 2) => void;
  setPlaybackState: (state: LoopPlayerState) => void;
  setCurrentEvent: (event: PatternEvent | null) => void;

  setQueue: (ids: string[]) => void;
  enqueueLoop: (id: string) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  setCategoryContext: (category: LoopCategory | null) => void;
  setShuffleOn: (on: boolean) => void;
  buildCategoryQueue: (category: LoopCategory) => void;
  buildEverythingQueue: () => void;

  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
  recordRecentlyPlayed: (id: string) => void;

  createPlaylist: (name: string) => void;
  deletePlaylist: (name: string) => void;
  addToPlaylist: (name: string, loopId: string) => void;
  removeFromPlaylist: (name: string, loopId: string) => void;

  setArrangement: (sections: ArrangementSection[]) => void;
  updateArrangementSection: (id: string, patch: Partial<ArrangementSection>) => void;
}

const RECENTS_LIMIT = 30;

function shuffleArray<T>(items: T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Ordering logic for spec sections 21/22: "Play All" a category in order, or shuffle within it — never across incompatible contexts unless the scope is explicitly "everything". */
export function buildPlayQueue(scope: 'category' | 'everything', category: LoopCategory | null, shuffle: boolean, random: () => number = Math.random): string[] {
  const pool = scope === 'category' && category ? getLoopsByCategory(category) : ACOUSTIC_GUITAR_LOOP_LIBRARY;
  const ids = pool.map((l) => l.id);
  return shuffle ? shuffleArray(ids, random) : ids;
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      currentLoopId: null,
      currentChord: 'C',
      progression: [],
      bpm: 90,
      speed: 1,
      loopMode: true,
      volumeDb: 0,
      muted: false,
      metronomeOn: false,
      countInBars: 0,
      playbackState: 'stopped',
      currentEvent: null,

      queue: [],
      categoryContext: null,
      shuffleOn: false,

      favorites: [],
      recents: [],
      playlists: {},
      arrangement: [],

      setCurrentLoopId: (currentLoopId) => set({ currentLoopId }),
      setCurrentChord: (currentChord) => set({ currentChord }),
      setProgression: (progression) => set({ progression }),
      addChordToProgression: (symbol) => set((s) => ({ progression: [...s.progression, { symbol, bars: 1 }] })),
      removeChordFromProgression: (index) => set((s) => ({ progression: s.progression.filter((_, i) => i !== index) })),
      reorderProgression: (fromIndex, toIndex) =>
        set((s) => {
          const next = [...s.progression];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { progression: next };
        }),
      clearProgression: () => set({ progression: [] }),

      setBpm: (bpm) => set({ bpm }),
      setSpeed: (speed) => set({ speed }),
      setLoopMode: (loopMode) => set({ loopMode }),
      setVolumeDb: (volumeDb) => set({ volumeDb }),
      setMuted: (muted) => set({ muted }),
      setMetronomeOn: (metronomeOn) => set({ metronomeOn }),
      setCountInBars: (countInBars) => set({ countInBars }),
      setPlaybackState: (playbackState) => set({ playbackState }),
      setCurrentEvent: (currentEvent) => set({ currentEvent }),

      setQueue: (queue) => set({ queue }),
      enqueueLoop: (id) => set((s) => ({ queue: [...s.queue, id] })),
      removeFromQueue: (index) => set((s) => ({ queue: s.queue.filter((_, i) => i !== index) })),
      clearQueue: () => set({ queue: [] }),
      setCategoryContext: (categoryContext) => set({ categoryContext }),
      setShuffleOn: (shuffleOn) => set({ shuffleOn }),
      buildCategoryQueue: (category) =>
        set((s) => ({ categoryContext: category, queue: buildPlayQueue('category', category, s.shuffleOn) })),
      buildEverythingQueue: () => set((s) => ({ categoryContext: null, queue: buildPlayQueue('everything', null, s.shuffleOn) })),

      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id],
        })),
      isFavorite: (id) => get().favorites.includes(id),
      recordRecentlyPlayed: (id) =>
        set((s) => ({ recents: [id, ...s.recents.filter((r) => r !== id)].slice(0, RECENTS_LIMIT) })),

      createPlaylist: (name) => set((s) => (s.playlists[name] ? s : { playlists: { ...s.playlists, [name]: [] } })),
      deletePlaylist: (name) =>
        set((s) => {
          const next = { ...s.playlists };
          delete next[name];
          return { playlists: next };
        }),
      addToPlaylist: (name, loopId) =>
        set((s) => {
          const existing = s.playlists[name] ?? [];
          if (existing.includes(loopId)) return s;
          return { playlists: { ...s.playlists, [name]: [...existing, loopId] } };
        }),
      removeFromPlaylist: (name, loopId) =>
        set((s) => ({
          playlists: { ...s.playlists, [name]: (s.playlists[name] ?? []).filter((id) => id !== loopId) },
        })),

      setArrangement: (arrangement) => set({ arrangement }),
      updateArrangementSection: (id, patch) =>
        set((s) => ({ arrangement: s.arrangement.map((sec) => (sec.id === id ? { ...sec, ...patch } : sec)) })),
    }),
    {
      name: 'airband-loop-player',
      partialize: (state) => ({
        favorites: state.favorites,
        recents: state.recents,
        playlists: state.playlists,
        arrangement: state.arrangement,
        volumeDb: state.volumeDb,
        loopMode: state.loopMode,
        metronomeOn: state.metronomeOn,
        countInBars: state.countInBars,
      }),
    },
  ),
);
