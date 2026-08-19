import { useEffect, useRef, useState } from 'react';
import { createLevelMeter, isMicrophoneSupported, requestMicrophoneStream, stopMicrophoneStream } from './microphone';
import { describeMediaError } from '../lib/deviceErrors';
import type { ReadinessStatus, RecoverableError } from '../types';

const HEARD_THRESHOLD = 0.12;

interface UseMicrophoneCheckResult {
  status: ReadinessStatus;
  error: RecoverableError | null;
  /** Bar element to drive directly with a ref — avoids a React re-render on every audio frame. */
  meterBarRef: React.RefObject<HTMLDivElement | null>;
  heard: boolean;
  retry: () => void;
  stop: () => void;
}

export function useMicrophoneCheck(active: boolean): UseMicrophoneCheckResult {
  const [status, setStatus] = useState<ReadinessStatus>('idle');
  const [error, setError] = useState<RecoverableError | null>(null);
  const [heard, setHeard] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const meterBarRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = () => {
    stopMicrophoneStream(streamRef.current);
    streamRef.current = null;
  };

  useEffect(() => {
    if (!active) return;

    if (!isMicrophoneSupported()) {
      setStatus('error');
      setError({
        title: 'This browser cannot use a microphone.',
        message: 'Try AIRBAND in a recent version of Chrome or Edge.',
        actions: ['Continue Without Singing Mode'],
      });
      return;
    }

    let cancelled = false;
    let rafId: number;
    let meter: ReturnType<typeof createLevelMeter> | null = null;
    let heardAlready = false;
    setStatus('checking');
    setError(null);
    setHeard(false);

    requestMicrophoneStream()
      .then((stream) => {
        if (cancelled) {
          stopMicrophoneStream(stream);
          return;
        }
        streamRef.current = stream;
        meter = createLevelMeter(stream);
        setStatus('ready');

        const tick = () => {
          const level = meter!.getLevel();
          if (meterBarRef.current) meterBarRef.current.style.width = `${Math.round(level * 100)}%`;
          if (!heardAlready && level > HEARD_THRESHOLD) {
            heardAlready = true;
            setHeard(true);
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setError(describeMediaError(err, 'microphone'));
      });

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      meter?.dispose();
      stop();
    };
  }, [active, attempt]);

  return { status, error, meterBarRef, heard, retry: () => setAttempt((n) => n + 1), stop };
}
