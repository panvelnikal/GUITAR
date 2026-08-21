import { useState } from 'react';
import { ChordDiagram } from './ChordDiagram';
import { GuitarStringsVisualizer, StrumVisualizer } from './Visualizers';
import type { useLoopPlayerController } from './useLoopPlayerController';

type Controller = ReturnType<typeof useLoopPlayerController>;

const LEARN_STEPS = [0.5, 0.75, 1] as const;

/** spec section 36: show pattern, BPM, play slowly, show strum direction, show chord, then step speed up. */
export function LearnMode({ controller, onOpenCameraPractice }: { controller: Controller; onOpenCameraPractice: () => void }) {
  const { store, currentLoop, play, pause, setSpeed } = controller;
  const [stepIndex, setStepIndex] = useState(0);

  if (!currentLoop) {
    return <p className="text-airband-text-muted">Choose a loop from the library, then come back to Learn.</p>;
  }

  const isPlaying = store.playbackState === 'playing';

  function goToStep(index: number) {
    const clamped = Math.max(0, Math.min(LEARN_STEPS.length - 1, index));
    setStepIndex(clamped);
    setSpeed(LEARN_STEPS[clamped]);
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="text-lg font-bold text-airband-text">Learn: {currentLoop.name}</h3>
        <p className="text-sm text-airband-text-muted">{currentLoop.description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-6">
        <ChordDiagram symbol={store.currentChord} size={110} />
        <div className="flex flex-col gap-2">
          <p className="font-mono text-lg text-airband-text">{currentLoop.technique === 'FINGERSTYLE' ? currentLoop.fingers : currentLoop.notation}</p>
          <p className="text-sm text-airband-text-muted">
            Suggested tempo: {currentLoop.bpmMin}–{currentLoop.bpmMax} BPM · Difficulty {currentLoop.difficulty}/10
          </p>
        </div>
      </div>

      <StrumVisualizer loop={currentLoop} />
      <GuitarStringsVisualizer />

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Practice speed</p>
        <div className="flex items-center gap-2">
          {LEARN_STEPS.map((speed, index) => (
            <button
              key={speed}
              type="button"
              onClick={() => goToStep(index)}
              aria-pressed={stepIndex === index}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${
                stepIndex === index ? 'border-airband-primary bg-airband-primary text-airband-primary-ink' : 'border-white/15 text-airband-text-muted'
              }`}
            >
              {speed}x
            </button>
          ))}
          <button
            type="button"
            disabled={stepIndex >= LEARN_STEPS.length - 1}
            onClick={() => goToStep(stepIndex + 1)}
            className="ml-2 rounded-airband-lg bg-airband-accent px-3 py-2 text-sm font-bold text-airband-primary-ink disabled:opacity-40"
          >
            Speed up →
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => (isPlaying ? pause() : void play())}
          className="rounded-airband-lg bg-airband-primary px-4 py-2 font-bold text-airband-primary-ink"
        >
          {isPlaying ? '⏸ Pause' : '▶ Play slowly'}
        </button>
        <button type="button" onClick={onOpenCameraPractice} className="rounded-airband-lg bg-airband-surface-raised px-4 py-2 font-semibold text-airband-text hover:bg-white/10">
          📷 Practice with camera
        </button>
      </div>
    </div>
  );
}
