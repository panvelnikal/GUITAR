import { useState } from 'react';
import { exportLoopAsWav } from '../../audio/renderLoopToWav';
import { useLoopPlayerPosition } from './useLoopPlayerPosition';
import type { useLoopPlayerController } from './useLoopPlayerController';

type Controller = ReturnType<typeof useLoopPlayerController>;

/** spec sections 46/47: the persistent global player, visible while browsing; collapses to a compact bar on small screens. */
export function NowPlayingBar({ controller, expanded, onToggleExpanded }: { controller: Controller; expanded: boolean; onToggleExpanded: () => void }) {
  const { store, currentLoop, play, pause, next, previous, setLoopMode } = controller;
  const position = useLoopPlayerPosition();
  const [exporting, setExporting] = useState(false);

  if (!currentLoop) return null;
  const isPlaying = store.playbackState === 'playing';

  async function handleExport() {
    if (!currentLoop) return;
    setExporting(true);
    try {
      await exportLoopAsWav(
        { loop: currentLoop, bpm: store.bpm, totalBars: currentLoop.loopLengthBars * 4, chord: store.currentChord, progression: store.progression },
        `${currentLoop.id}-${store.currentChord}`,
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="sticky bottom-0 z-10 border-t border-white/10 bg-airband-surface/95 backdrop-blur">
      <div className="h-0.5 w-full bg-airband-surface-raised">
        <div className="h-full bg-airband-primary transition-[width]" style={{ width: `${position.progress * 100}%` }} />
      </div>
      <div className="flex items-center gap-3 px-4 py-2.5">
        <button type="button" onClick={onToggleExpanded} className="text-lg" aria-label={expanded ? 'Collapse player' : 'Expand player'}>
          {expanded ? '⌄' : '⌃'}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-airband-text">🎸 {currentLoop.name}</p>
          <p className="truncate text-xs text-airband-text-muted">
            {store.currentChord} · {store.bpm} BPM
          </p>
        </div>

        <button type="button" onClick={() => previous()} aria-label="Previous loop" className="text-xl text-airband-text-muted hover:text-airband-text">
          ⏮
        </button>
        <button
          type="button"
          onClick={() => (isPlaying ? pause() : void play())}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-airband-primary text-lg text-airband-primary-ink"
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <button type="button" onClick={() => next()} aria-label="Next loop" className="text-xl text-airband-text-muted hover:text-airband-text">
          ⏭
        </button>
        <button
          type="button"
          onClick={() => setLoopMode(!store.loopMode)}
          aria-label={store.loopMode ? 'Turn loop off' : 'Turn loop on'}
          aria-pressed={store.loopMode}
          className={`hidden text-lg sm:inline ${store.loopMode ? 'text-airband-accent' : 'text-airband-text-muted'}`}
        >
          🔁
        </button>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          aria-label="Export this loop as a WAV file"
          title="Export as WAV"
          className="hidden text-lg text-airband-text-muted hover:text-airband-text disabled:opacity-40 sm:inline"
        >
          {exporting ? '…' : '⬇'}
        </button>
      </div>
    </div>
  );
}
