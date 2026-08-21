import { useEffect, useState } from 'react';
import { getLoopPlayer, type PlaybackPosition } from '../../audio/LoopPlayer';

const IDLE: PlaybackPosition = { bar: 1, progress: 0, elapsedSeconds: 0, totalSeconds: 0 };

/**
 * Isolated, component-local subscription to the ~60fps playhead position.
 * Deliberately NOT stored in the global Zustand store — see the comment at
 * the top of state/playerStore.ts. Only the component that calls this hook
 * (the timeline/playhead) re-renders every frame; nothing else does.
 */
export function useLoopPlayerPosition(): PlaybackPosition {
  const [position, setPosition] = useState<PlaybackPosition>(IDLE);

  useEffect(() => {
    const player = getLoopPlayer();
    const unsubscribe = player.subscribe({
      onPosition: setPosition,
      onStateChange: (state) => {
        if (state === 'stopped') setPosition(IDLE);
      },
    });
    return unsubscribe;
  }, []);

  return position;
}
