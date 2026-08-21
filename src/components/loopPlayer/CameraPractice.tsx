import { useRef, useState } from 'react';
import { useCameraStream } from '../../vision/useCameraStream';
import { useHandTracking } from '../../vision/useHandTracking';
import { CameraPreview } from '../CameraPreview';
import { RecoverablePrompt } from '../RecoverablePrompt';
import { StatusBadge } from '../StatusBadge';
import { secondsForSlot } from '../../audio/scheduling';
import type { StrumEvent } from '../../types';
import type { useLoopPlayerController } from './useLoopPlayerController';

type Controller = ReturnType<typeof useLoopPlayerController>;

interface ExpectedHit {
  timeMs: number;
  direction: 'down' | 'up';
}

interface ScoreResult {
  timing: number;
  direction: number;
  consistency: number;
  sampleCount: number;
}

/** spec section 37: camera -> hand tracking -> strum detection -> compare to the loop's expected direction sequence. */
export function CameraPractice({ controller }: { controller: Controller }) {
  const { currentLoop, store } = controller;
  const [practicing, setPracticing] = useState(false);
  const [score, setScore] = useState<ScoreResult | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const capturedRef = useRef<{ timeMs: number; direction: 'down' | 'up' }[]>([]);

  const { videoRef, status: cameraStatus, error: cameraError, retry } = useCameraStream('auto', practicing);

  const expected: ExpectedHit[] = currentLoop
    ? currentLoop.events
        .filter((e) => e.type === 'DOWN' || e.type === 'UP' || e.type === 'GHOST_DOWN' || e.type === 'GHOST_UP')
        .map((e) => ({
          timeMs: (secondsForSlot(currentLoop, e.slot, store.bpm) + (e.bar - 1) * loopBarSeconds(currentLoop, store.bpm)) * 1000,
          direction: e.type.includes('DOWN') ? ('down' as const) : ('up' as const),
        }))
    : [];
  const totalLoopMs = currentLoop ? loopTotalSeconds(currentLoop, store.bpm) * 1000 : 0;

  const { canvasRef, status: handStatus, handVisible } = useHandTracking({
    videoRef,
    active: practicing && cameraStatus === 'ready',
    quality: 'auto',
    onStrum: (event: StrumEvent) => {
      if (startTimeRef.current === null) startTimeRef.current = performance.now();
      const elapsed = performance.now() - startTimeRef.current;
      capturedRef.current.push({ timeMs: elapsed, direction: event.direction });
    },
  });

  async function startPracticing() {
    setScore(null);
    capturedRef.current = [];
    startTimeRef.current = null;
    setPracticing(true);
    controller.restart();
  }

  function stopAndScore() {
    setPracticing(false);
    setScore(computeScore(capturedRef.current, expected, totalLoopMs, store.bpm));
  }

  if (!currentLoop) return <p className="text-airband-text-muted">Select a loop first, then practice it with your camera.</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-airband-text-muted">
        Strum along with <strong className="text-airband-text">{currentLoop.name}</strong>. AIRBAND watches your hand and compares your timing and direction to the loop.
      </p>

      {practicing && (
        <>
          <div className="flex flex-wrap gap-3">
            <StatusBadge status={cameraStatus} label={`Camera: ${cameraStatus}`} />
            <StatusBadge status={handStatus} label={handVisible ? 'Hand: visible' : 'Hand: not visible'} />
          </div>
          {cameraStatus === 'error' && cameraError && <RecoverablePrompt error={cameraError} onAction={() => retry()} />}
          {cameraStatus !== 'error' && <CameraPreview videoRef={videoRef} canvasRef={canvasRef} />}
        </>
      )}

      <div className="flex gap-3">
        {practicing ? (
          <button type="button" onClick={stopAndScore} className="rounded-airband-lg bg-airband-danger px-4 py-2 font-bold text-white">
            Stop & see my score
          </button>
        ) : (
          <button type="button" onClick={() => void startPracticing()} className="rounded-airband-lg bg-airband-primary px-4 py-2 font-bold text-airband-primary-ink">
            📷 Start practicing
          </button>
        )}
      </div>

      {score && <ScoreCard score={score} />}
    </div>
  );
}

function ScoreCard({ score }: { score: ScoreResult }) {
  if (score.sampleCount === 0) {
    return (
      <p className="rounded-airband-lg bg-airband-surface-raised p-4 text-sm text-airband-text-muted">
        We didn't catch any strums that time — try again with your hand a little closer to the camera. You've got this!
      </p>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-3 rounded-airband-lg bg-airband-surface-raised p-4 text-center">
      <ScoreStat label="Timing" value={score.timing} />
      <ScoreStat label="Direction" value={score.direction} />
      <ScoreStat label="Consistency" value={score.consistency} />
    </div>
  );
}

function ScoreStat({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <p className="text-2xl font-extrabold text-airband-primary">{pct}%</p>
      <p className="text-xs uppercase tracking-wide text-airband-text-muted">{label}</p>
      <p className="mt-1 text-xs text-airband-text-muted">{encouragement(pct)}</p>
    </div>
  );
}

function encouragement(pct: number): string {
  if (pct >= 85) return 'Excellent!';
  if (pct >= 65) return 'Nice work!';
  if (pct >= 40) return 'Getting there!';
  return 'Keep practicing!';
}

function loopBarSeconds(loop: { timeSignature: string }, bpm: number): number {
  const numerator = Number(loop.timeSignature.split('/')[0]);
  const beatUnit = loop.timeSignature === '6/8' || loop.timeSignature === '12/8' ? 0.5 : 1;
  return numerator * beatUnit * (60 / bpm);
}

function loopTotalSeconds(loop: { timeSignature: string; loopLengthBars: number }, bpm: number): number {
  return loop.loopLengthBars * loopBarSeconds(loop, bpm);
}

/** Real, computed scoring — not placeholder numbers. Circular-distance timing match + direction accuracy + rhythm-consistency of the player's own strum intervals. */
function computeScore(captured: { timeMs: number; direction: 'down' | 'up' }[], expected: ExpectedHit[], totalLoopMs: number, bpm: number): ScoreResult {
  if (captured.length === 0 || expected.length === 0 || totalLoopMs === 0) {
    return { timing: 0, direction: 0, consistency: 0, sampleCount: captured.length };
  }

  const toleranceMs = (60 / bpm / 2) * 1000; // an eighth note's worth of grace

  let timingSum = 0;
  let directionCorrect = 0;
  for (const hit of captured) {
    const positionInLoop = hit.timeMs % totalLoopMs;
    let best = Infinity;
    let bestDirection: 'down' | 'up' = 'down';
    for (const exp of expected) {
      const linear = Math.abs(positionInLoop - exp.timeMs);
      const circular = Math.min(linear, totalLoopMs - linear);
      if (circular < best) {
        best = circular;
        bestDirection = exp.direction;
      }
    }
    timingSum += Math.max(0, 1 - best / toleranceMs);
    if (bestDirection === hit.direction) directionCorrect += 1;
  }

  const intervals: number[] = [];
  for (let i = 1; i < captured.length; i++) intervals.push(captured[i].timeMs - captured[i - 1].timeMs);
  let consistency = 0.5;
  if (intervals.length > 1) {
    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const variance = intervals.reduce((a, b) => a + (b - mean) ** 2, 0) / intervals.length;
    const stdev = Math.sqrt(variance);
    const coefficientOfVariation = mean > 0 ? stdev / mean : 1;
    consistency = Math.max(0, 1 - coefficientOfVariation);
  }

  return {
    timing: timingSum / captured.length,
    direction: directionCorrect / captured.length,
    consistency,
    sampleCount: captured.length,
  };
}
