import { CHORD_SELECTOR_SYMBOLS } from '../../loops/voicing';
import { usePlayerStore } from '../../state/playerStore';
import { ChordDiagram } from './ChordDiagram';
import type { useLoopPlayerController } from './useLoopPlayerController';

type Controller = ReturnType<typeof useLoopPlayerController>;

export function ChordTools({ controller }: { controller: Controller }) {
  const { store, setChord, applyProgression } = controller;
  const addChordToProgression = usePlayerStore((s) => s.addChordToProgression);
  const removeChordFromProgression = usePlayerStore((s) => s.removeChordFromProgression);
  const reorderProgression = usePlayerStore((s) => s.reorderProgression);
  const clearProgression = usePlayerStore((s) => s.clearProgression);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <ChordDiagram symbol={store.currentChord} />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Current chord</p>
          <p className="text-2xl font-bold text-airband-text">{store.currentChord}</p>
          <p className="text-xs text-airband-text-muted">Same pattern, new pitches — the loop itself never changes.</p>
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Chord selector</p>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
          {CHORD_SELECTOR_SYMBOLS.map((symbol) => (
            <button
              key={symbol}
              type="button"
              onClick={() => setChord(symbol)}
              aria-pressed={store.currentChord === symbol}
              className={`rounded-airband-lg py-2 text-sm font-semibold ${
                store.currentChord === symbol ? 'bg-airband-primary text-airband-primary-ink' : 'bg-airband-surface-raised text-airband-text hover:bg-white/10'
              }`}
            >
              {symbol}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Chord progression</p>
          <div className="flex gap-2">
            <button type="button" onClick={applyProgression} className="text-xs font-semibold text-airband-accent hover:underline">
              ▶ Play progression
            </button>
            <button type="button" onClick={clearProgression} className="text-xs font-semibold text-airband-text-muted hover:text-airband-danger">
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {store.progression.map((step, index) => (
            <span key={`${step.symbol}-${index}`} className="flex items-center gap-1 rounded-full bg-airband-surface-raised px-3 py-1 text-sm text-airband-text">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => reorderProgression(index, index - 1)}
                  aria-label={`Move ${step.symbol} earlier in the progression`}
                  className="text-airband-text-muted hover:text-airband-text"
                >
                  ‹
                </button>
              )}
              <span className="font-semibold">{step.symbol}</span>
              {index < store.progression.length - 1 && (
                <button
                  type="button"
                  onClick={() => reorderProgression(index, index + 1)}
                  aria-label={`Move ${step.symbol} later in the progression`}
                  className="text-airband-text-muted hover:text-airband-text"
                >
                  ›
                </button>
              )}
              <button
                type="button"
                onClick={() => removeChordFromProgression(index)}
                aria-label={`Remove ${step.symbol} from the progression`}
                className="ml-1 text-airband-text-muted hover:text-airband-danger"
              >
                ✕
              </button>
            </span>
          ))}
          <div className="flex flex-wrap gap-1">
            {['C', 'G', 'Am', 'F', 'D', 'Em'].map((symbol) => (
              <button
                key={symbol}
                type="button"
                onClick={() => addChordToProgression(symbol)}
                aria-label={`Add ${symbol} to the progression`}
                className="rounded-full border border-dashed border-white/20 px-2.5 py-1 text-xs text-airband-text-muted hover:border-airband-primary hover:text-airband-text"
              >
                + {symbol}
              </button>
            ))}
          </div>
        </div>
        {store.progression.length > 0 && (
          <p className="mt-1 text-xs text-airband-text-muted">
            Plays {store.progression.map((s) => s.symbol).join(' → ')}, advancing one chord per bar while looped.
          </p>
        )}
      </div>
    </div>
  );
}
