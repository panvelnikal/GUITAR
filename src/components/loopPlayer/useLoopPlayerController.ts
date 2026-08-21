import { useCallback, useEffect, useRef } from 'react';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY, getLoopById } from '../../loops';
import type { LoopCategory } from '../../loops/types';
import { getLoopPlayer } from '../../audio/LoopPlayer';
import { buildPlayQueue, usePlayerStore } from '../../state/playerStore';

/**
 * Bridges the discrete Zustand player store to the real, singleton
 * LoopPlayer (Tone.js). One instance of this hook (mounted once, high in
 * the LoopPlayerScreen tree) owns the LoopPlayer subscription; every
 * control component reads/writes through the store and calls the action
 * functions this hook returns.
 */
export function useLoopPlayerController() {
  const store = usePlayerStore();
  const playerRef = useRef(getLoopPlayer());

  const loadAndPlay = useCallback(async (loopId: string, chord?: string) => {
    const player = playerRef.current;
    player.loadLoop(loopId, chord ?? usePlayerStore.getState().currentChord);
    player.setBpm(usePlayerStore.getState().bpm || player.bpm);
    usePlayerStore.getState().setBpm(player.bpm);
    await player.play();
  }, []);

  const previewLoop = useCallback(async (loopId: string) => {
    await loadAndPlay(loopId);
  }, [loadAndPlay]);

  /** Swaps to a different loop while already playing, at the next musical boundary (spec section 40) — no restart, no play() call. Used by Just Sing's live energy-driven switching. */
  const switchLoopLive = useCallback((loopId: string) => {
    playerRef.current.loadLoop(loopId, usePlayerStore.getState().currentChord);
  }, []);

  const play = useCallback(async () => {
    await playerRef.current.play();
  }, []);
  const pause = useCallback(() => playerRef.current.pause(), []);
  const stop = useCallback(() => playerRef.current.stop(), []);
  const restart = useCallback(() => playerRef.current.restart(), []);

  const playNextInQueue = useCallback((): boolean => {
    const state = usePlayerStore.getState();
    const list = state.queue.length > 0 ? state.queue : ACOUSTIC_GUITAR_LOOP_LIBRARY.map((l) => l.id);
    if (list.length === 0 || !state.currentLoopId) return false;
    const index = list.indexOf(state.currentLoopId);
    const nextId = list[(index + 1 + list.length) % list.length];
    void loadAndPlay(nextId);
    return true;
  }, [loadAndPlay]);

  const playPreviousInQueue = useCallback((): boolean => {
    const state = usePlayerStore.getState();
    const list = state.queue.length > 0 ? state.queue : ACOUSTIC_GUITAR_LOOP_LIBRARY.map((l) => l.id);
    if (list.length === 0 || !state.currentLoopId) return false;
    const index = list.indexOf(state.currentLoopId);
    const prevId = list[(index - 1 + list.length) % list.length];
    void loadAndPlay(prevId);
    return true;
  }, [loadAndPlay]);

  useEffect(() => {
    const player = playerRef.current;
    const unsubscribe = player.subscribe({
      onStateChange: (state) => usePlayerStore.getState().setPlaybackState(state),
      onEvent: (event) => usePlayerStore.getState().setCurrentEvent(event),
      onChordChange: (symbol) => usePlayerStore.getState().setCurrentChord(symbol),
      onLoopChange: (loop) => {
        usePlayerStore.getState().setCurrentLoopId(loop.id);
        usePlayerStore.getState().recordRecentlyPlayed(loop.id);
      },
      onEnded: () => {
        const advanced = playNextInQueue();
        if (!advanced) usePlayerStore.getState().setPlaybackState('stopped');
      },
    });
    return unsubscribe;
  }, [playNextInQueue]);

  const setChord = useCallback((symbol: string) => {
    playerRef.current.setChord(symbol);
    usePlayerStore.getState().setCurrentChord(symbol);
  }, []);

  const applyProgression = useCallback(() => {
    playerRef.current.setProgression(usePlayerStore.getState().progression);
  }, []);

  const setBpm = useCallback((bpm: number) => {
    playerRef.current.setBpm(bpm);
    usePlayerStore.getState().setBpm(bpm);
  }, []);

  const setSpeed = useCallback((speed: number) => {
    playerRef.current.setSpeed(speed);
    usePlayerStore.getState().setSpeed(speed);
  }, []);

  const setLoopMode = useCallback((on: boolean) => {
    playerRef.current.setLoopMode(on);
    usePlayerStore.getState().setLoopMode(on);
  }, []);

  const setMetronome = useCallback((on: boolean, volume?: number) => {
    playerRef.current.setMetronome(on, volume);
    usePlayerStore.getState().setMetronomeOn(on);
  }, []);

  const setCountIn = useCallback((bars: 0 | 1 | 2) => {
    playerRef.current.setCountIn(bars);
    usePlayerStore.getState().setCountInBars(bars);
  }, []);

  const setVolumeDb = useCallback((db: number) => {
    playerRef.current.setVolumeDb(db);
    usePlayerStore.getState().setVolumeDb(db);
  }, []);

  const setMuted = useCallback((muted: boolean) => {
    playerRef.current.setMuted(muted);
    usePlayerStore.getState().setMuted(muted);
  }, []);

  const seekToProgress = useCallback((progress: number) => playerRef.current.seekToProgress(progress), []);

  const playAllCategory = useCallback(
    async (category: LoopCategory, shuffle = false) => {
      const ids = buildPlayQueue('category', category, shuffle);
      usePlayerStore.getState().setCategoryContext(category);
      usePlayerStore.getState().setQueue(ids);
      if (ids.length > 0) await loadAndPlay(ids[0]);
    },
    [loadAndPlay],
  );

  const playEverythingShuffled = useCallback(async () => {
    const ids = buildPlayQueue('everything', null, true);
    usePlayerStore.getState().setCategoryContext(null);
    usePlayerStore.getState().setQueue(ids);
    if (ids.length > 0) await loadAndPlay(ids[0]);
  }, [loadAndPlay]);

  const playQueueFromStart = useCallback(async () => {
    const ids = usePlayerStore.getState().queue;
    if (ids.length > 0) await loadAndPlay(ids[0]);
  }, [loadAndPlay]);

  return {
    store,
    currentLoop: store.currentLoopId ? getLoopById(store.currentLoopId) ?? null : null,
    loadAndPlay,
    previewLoop,
    switchLoopLive,
    play,
    pause,
    stop,
    restart,
    next: playNextInQueue,
    previous: playPreviousInQueue,
    setChord,
    applyProgression,
    setBpm,
    setSpeed,
    setLoopMode,
    setMetronome,
    setCountIn,
    setVolumeDb,
    setMuted,
    seekToProgress,
    playAllCategory,
    playEverythingShuffled,
    playQueueFromStart,
  };
}
