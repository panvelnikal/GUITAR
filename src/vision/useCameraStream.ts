import { useCallback, useEffect, useRef, useState } from 'react';
import { isCameraSupported, requestCameraStream, stopCameraStream } from './camera';
import { describeMediaError } from '../lib/deviceErrors';
import type { ReadinessStatus, RecoverableError } from '../types';
import type { PerformanceMode } from '../types';

interface UseCameraStreamResult {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: ReadinessStatus;
  error: RecoverableError | null;
  retry: () => void;
  stop: () => void;
}

/**
 * Owns the getUserMedia(video) lifecycle for a single screen. Always stops
 * every track on unmount or retry (spec section 16: no orphaned streams).
 */
export function useCameraStream(quality: PerformanceMode, active: boolean): UseCameraStreamResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<ReadinessStatus>('idle');
  const [error, setError] = useState<RecoverableError | null>(null);
  const [attempt, setAttempt] = useState(0);

  const stop = useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!active) return;

    if (!isCameraSupported()) {
      setStatus('error');
      setError({
        title: 'This browser cannot use a camera.',
        message: 'Try AIRBAND in a recent version of Chrome or Edge.',
        actions: ['Continue Without Camera'],
      });
      return;
    }

    let cancelled = false;
    setStatus('checking');
    setError(null);

    requestCameraStream({ quality })
      .then((stream) => {
        if (cancelled) {
          stopCameraStream(stream);
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setError(describeMediaError(err, 'camera'));
      });

    return () => {
      cancelled = true;
      stop();
    };
  }, [active, quality, attempt, stop]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { videoRef, status, error, retry, stop };
}
