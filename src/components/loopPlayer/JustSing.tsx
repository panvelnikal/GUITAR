import { useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import { selectLoops } from '../../loops/selector';
import type { VocalDensity } from '../../loops/types';
import type { useLoopPlayerController } from './useLoopPlayerController';

type Controller = ReturnType<typeof useLoopPlayerController>;

const POLL_MS = 150;
const SWITCH_COOLDOWN_MS = 4000;
const SMOOTHING = 0.85;

/**
 * spec sections 38-40, honestly scoped: AIRBAND listens to real microphone
 * volume/energy (Tone.UserMedia -> Tone.Meter, an actual RMS analysis of
 * the live signal) and uses it to drive selectLoops() for live,
 * boundary-aligned loop switching. This is NOT full pitch/key/melody
 * detection — that's a separate DSP project already flagged as roadmap in
 * this repo (see featureFlags.REALTIME_HARMONY_EXPERIMENTAL). What's here
 * is real: sing louder and busier, AIRBAND reaches for a higher-energy
 * loop; go quiet, it pulls back to something sparse — at the next bar,
 * never mid-strum.
 */
export function JustSing({ controller }: { controller: Controller }) {
  const [listening, setListening] = useState(false);
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [lastSwitch, setLastSwitch] = useState<{ from: string | null; to: string; reason: string } | null>(null);

  const micRef = useRef<Tone.UserMedia | null>(null);
  const meterRef = useRef<Tone.Meter | null>(null);
  const smoothedRef = useRef(0);
  const lastSwitchAtRef = useRef(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => () => stopListening(), []);

  async function startListening() {
    setMicError(null);
    try {
      await Tone.start();
      const meter = new Tone.Meter({ normalRange: true, smoothing: 0.6 });
      const mic = new Tone.UserMedia();
      await mic.open();
      mic.connect(meter);
      micRef.current = mic;
      meterRef.current = meter;
      setListening(true);

      intervalRef.current = window.setInterval(() => {
        const raw = meter.getValue();
        const value = Array.isArray(raw) ? raw[0] : raw;
        smoothedRef.current = smoothedRef.current * SMOOTHING + value * (1 - SMOOTHING);
        setLevel(smoothedRef.current);
        maybeSwitchLoop(smoothedRef.current);
      }, POLL_MS);
    } catch {
      setMicError("We couldn't reach your microphone. Check permissions and try again.");
    }
  }

  function stopListening() {
    if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    intervalRef.current = null;
    micRef.current?.close();
    micRef.current?.dispose();
    meterRef.current?.dispose();
    micRef.current = null;
    meterRef.current = null;
    setListening(false);
    setLevel(0);
  }

  function maybeSwitchLoop(energyLevel: number) {
    const now = performance.now();
    if (now - lastSwitchAtRef.current < SWITCH_COOLDOWN_MS) return;

    const vocalDensity: VocalDensity = energyLevel < 0.12 ? 'LOW' : energyLevel > 0.4 ? 'HIGH' : 'MEDIUM';
    const targetEnergy = Math.max(1, Math.min(10, Math.round(energyLevel * 18) + 1));

    const currentLoop = controller.currentLoop;
    const candidates = selectLoops(
      {
        energy: targetEnergy,
        vocalDensity,
        timeSignature: currentLoop?.timeSignature,
        instrument: 'GUITAR',
      },
      undefined,
      3,
    );
    const best = candidates[0];
    if (!best) return;
    if (best.loop.id === currentLoop?.id) return;
    if (best.score < 0.55) return;

    lastSwitchAtRef.current = now;
    if (!currentLoop || controller.store.playbackState !== 'playing') {
      void controller.loadAndPlay(best.loop.id);
    } else {
      controller.switchLoopLive(best.loop.id);
    }
    setLastSwitch({
      from: currentLoop?.name ?? null,
      to: best.loop.name,
      reason: !currentLoop ? 'that matches how you sound right now' : vocalDensity === 'LOW' ? 'you went quiet' : vocalDensity === 'HIGH' ? 'you picked up energy' : 'a better match came up',
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-airband-text-muted">
        AIRBAND listens to your singing volume and energy, and reaches for the closest-matching guitar loop — switching only at the end of a bar, never mid-strum.
      </p>

      {micError && <p className="rounded-airband-lg bg-airband-danger/20 p-3 text-sm text-airband-danger">{micError}</p>}

      <div className="flex items-center gap-4">
        {listening ? (
          <button type="button" onClick={stopListening} className="rounded-airband-lg bg-airband-danger px-4 py-2 font-bold text-white">
            ⏹ Stop listening
          </button>
        ) : (
          <button type="button" onClick={() => void startListening()} className="rounded-airband-lg bg-airband-primary px-4 py-2 font-bold text-airband-primary-ink">
            🎤 Just Sing
          </button>
        )}
        {listening && (
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-airband-surface-raised" aria-label="Microphone energy level" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
            <div className="h-full bg-airband-accent transition-[width]" style={{ width: `${Math.min(100, level * 220)}%` }} />
          </div>
        )}
      </div>

      {lastSwitch && (
        <p className="rounded-airband-lg bg-airband-surface-raised p-3 text-sm text-airband-text">
          Switched to <strong>{lastSwitch.to}</strong> — {lastSwitch.reason}.
        </p>
      )}
    </div>
  );
}
