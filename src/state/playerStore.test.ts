import { beforeEach, describe, expect, it } from 'vitest';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY, getLoopsByCategory } from '../loops';
import { buildPlayQueue, usePlayerStore } from './playerStore';

function resetStore() {
  usePlayerStore.setState({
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
  });
}

beforeEach(resetStore);

describe('buildPlayQueue', () => {
  it('category scope only includes loops from that category, in library order', () => {
    const ids = buildPlayQueue('category', 'ROMANTIC', false);
    const expected = getLoopsByCategory('ROMANTIC').map((l) => l.id);
    expect(ids).toEqual(expected);
  });

  it('everything scope includes every loop in the library', () => {
    const ids = buildPlayQueue('everything', null, false);
    expect(ids.length).toBe(ACOUSTIC_GUITAR_LOOP_LIBRARY.length);
  });

  it('shuffle keeps the same set of ids, just reordered (deterministic with a fixed RNG)', () => {
    const ordered = buildPlayQueue('category', 'BALLAD', false);
    const shuffled = buildPlayQueue('category', 'BALLAD', true, () => 0.42);
    expect([...shuffled].sort()).toEqual([...ordered].sort());
  });

  it('never mixes categories into a category-scoped shuffle', () => {
    const ids = new Set(buildPlayQueue('category', 'FINGERSTYLE', true));
    for (const id of ids) {
      const loop = ACOUSTIC_GUITAR_LOOP_LIBRARY.find((l) => l.id === id)!;
      expect(loop.category).toBe('FINGERSTYLE');
    }
  });
});

describe('chord progression actions', () => {
  it('adds, removes, reorders, and clears', () => {
    const { addChordToProgression, removeChordFromProgression, reorderProgression, clearProgression } = usePlayerStore.getState();
    addChordToProgression('C');
    addChordToProgression('G');
    addChordToProgression('Am');
    addChordToProgression('F');
    expect(usePlayerStore.getState().progression.map((s) => s.symbol)).toEqual(['C', 'G', 'Am', 'F']);

    reorderProgression(0, 3);
    expect(usePlayerStore.getState().progression.map((s) => s.symbol)).toEqual(['G', 'Am', 'F', 'C']);

    removeChordFromProgression(1);
    expect(usePlayerStore.getState().progression.map((s) => s.symbol)).toEqual(['G', 'F', 'C']);

    clearProgression();
    expect(usePlayerStore.getState().progression).toEqual([]);
  });
});

describe('queue actions', () => {
  it('enqueues, removes by index, and clears', () => {
    const { enqueueLoop, removeFromQueue, clearQueue } = usePlayerStore.getState();
    enqueueLoop('ROMANTIC_001');
    enqueueLoop('BALLAD_001');
    enqueueLoop('INDIE_001');
    expect(usePlayerStore.getState().queue).toEqual(['ROMANTIC_001', 'BALLAD_001', 'INDIE_001']);

    removeFromQueue(1);
    expect(usePlayerStore.getState().queue).toEqual(['ROMANTIC_001', 'INDIE_001']);

    clearQueue();
    expect(usePlayerStore.getState().queue).toEqual([]);
  });

  it('buildCategoryQueue populates the queue and remembers the category context', () => {
    usePlayerStore.getState().buildCategoryQueue('ARPEGGIO');
    const state = usePlayerStore.getState();
    expect(state.categoryContext).toBe('ARPEGGIO');
    expect(state.queue.length).toBe(getLoopsByCategory('ARPEGGIO').length);
  });
});

describe('favorites', () => {
  it('toggles a loop in and out of favorites', () => {
    const { toggleFavorite, isFavorite } = usePlayerStore.getState();
    expect(isFavorite('ROMANTIC_001')).toBe(false);
    toggleFavorite('ROMANTIC_001');
    expect(usePlayerStore.getState().isFavorite('ROMANTIC_001')).toBe(true);
    toggleFavorite('ROMANTIC_001');
    expect(usePlayerStore.getState().isFavorite('ROMANTIC_001')).toBe(false);
  });
});

describe('recently played', () => {
  it('most recent first, de-duplicated, capped at 30', () => {
    const { recordRecentlyPlayed } = usePlayerStore.getState();
    recordRecentlyPlayed('A');
    recordRecentlyPlayed('B');
    recordRecentlyPlayed('A');
    expect(usePlayerStore.getState().recents).toEqual(['A', 'B']);

    for (let i = 0; i < 40; i++) recordRecentlyPlayed(`LOOP_${i}`);
    expect(usePlayerStore.getState().recents.length).toBe(30);
    expect(usePlayerStore.getState().recents[0]).toBe('LOOP_39');
  });
});

describe('playlists', () => {
  it('creates, adds to, removes from, and deletes a playlist', () => {
    const { createPlaylist, addToPlaylist, removeFromPlaylist, deletePlaylist } = usePlayerStore.getState();
    createPlaylist('Easy Guitar');
    addToPlaylist('Easy Guitar', 'STRUM_001');
    addToPlaylist('Easy Guitar', 'STRUM_002');
    addToPlaylist('Easy Guitar', 'STRUM_001'); // no duplicate
    expect(usePlayerStore.getState().playlists['Easy Guitar']).toEqual(['STRUM_001', 'STRUM_002']);

    removeFromPlaylist('Easy Guitar', 'STRUM_001');
    expect(usePlayerStore.getState().playlists['Easy Guitar']).toEqual(['STRUM_002']);

    deletePlaylist('Easy Guitar');
    expect(usePlayerStore.getState().playlists['Easy Guitar']).toBeUndefined();
  });

  it('creating a playlist with an existing name is a no-op', () => {
    const { createPlaylist, addToPlaylist } = usePlayerStore.getState();
    createPlaylist('Romantic');
    addToPlaylist('Romantic', 'ROMANTIC_001');
    createPlaylist('Romantic');
    expect(usePlayerStore.getState().playlists['Romantic']).toEqual(['ROMANTIC_001']);
  });
});

describe('arrangement builder', () => {
  it('sets sections and patches an individual section by id', () => {
    const { setArrangement, updateArrangementSection } = usePlayerStore.getState();
    setArrangement([
      { id: 'a', section: 'VERSE', loopId: null, chord: 'C' },
      { id: 'b', section: 'CHORUS', loopId: null, chord: 'G' },
    ]);
    updateArrangementSection('a', { loopId: 'STRUM_005' });
    expect(usePlayerStore.getState().arrangement).toEqual([
      { id: 'a', section: 'VERSE', loopId: 'STRUM_005', chord: 'C' },
      { id: 'b', section: 'CHORUS', loopId: null, chord: 'G' },
    ]);
  });
});
