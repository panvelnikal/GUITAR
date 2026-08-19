import { useEffect, useRef, useState } from 'react';
import { HandTracker, INDEX_FINGER_MCP, type ProcessingQuality } from './HandTracker';
import { StrumDetector } from './strumDetector';
import { logEvent } from '../lib/errorLog';
import type { ReadinessStatus, RecoverableError, StrumEvent } from '../types';

interface UseHandTrackingOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Only starts the model + rAF loop once both `active` is true and the video is playing. */
  active: boolean;
  quality: ProcessingQuality;
  onStrum?: (event: StrumEvent) => void;
}

interface UseHandTrackingResult {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  status: ReadinessStatus;
  error: RecoverableError | null;
  /** True while a hand is visible in frame — updates only on transitions, not every frame. */
  handVisible: boolean;
}

/**
 * Bridges the frame-rate vision loop (HandTracker + StrumDetector) into
 * React. Per spec section 11, only two things ever reach React state here:
 * the coarse readiness status and the handVisible boolean — both change a
 * few times a minute, not 30-60 times a second. Landmark drawing happens
 * imperatively straight to the canvas.
 */
export function useHandTracking({ videoRef, active, quality, onStrum }: UseHandTrackingOptions): UseHandTrackingResult {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<ReadinessStatus>('idle');
  const [error, setError] = useState<RecoverableError | null>(null);
  const [handVisible, setHandVisible] = useState(false);

  const onStrumRef = useRef(onStrum);
  useEffect(() => {
    onStrumRef.current = onStrum;
  }, [onStrum]);

  useEffect(() => {
    if (!active) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    const tracker = new HandTracker();
    const strumDetector = new StrumDetector();
    let wasVisible = false;

    setStatus('checking');
    setError(null);

    tracker
      .init(quality)
      .then(() => {
        if (cancelled) return;
        setStatus('ready');

        tracker.start(video, (frame) => {
          const hand = frame.hands[0];
          const canvas = canvasRef.current;

          if (canvas) drawHand(canvas, hand);

          const isVisible = !!hand;
          if (isVisible !== wasVisible) {
            wasVisible = isVisible;
            setHandVisible(isVisible);
          }

          if (hand) {
            const point = hand[INDEX_FINGER_MCP];
            const strum = strumDetector.update(point, frame.timestampMs);
            if (strum) onStrumRef.current?.(strum);
          } else {
            strumDetector.reset();
          }
        });
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('error');
        setError({
          title: "Your hand-tracking system couldn't start.",
          message: "Let's try again — check that your camera is still working.",
          actions: ['Try Again'],
        });
      });

    return () => {
      cancelled = true;
      tracker.dispose();
      logEvent('HandTracker', 'info', 'Hand tracking session ended');
    };
  }, [active, videoRef, quality]);

  return { canvasRef, status, error, handVisible };
}

function drawHand(canvas: HTMLCanvasElement, hand: { x: number; y: number }[] | undefined): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== canvas.clientWidth) canvas.width = canvas.clientWidth;
  if (canvas.height !== canvas.clientHeight) canvas.height = canvas.clientHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!hand) return;

  ctx.fillStyle = '#3ddc97';
  for (const point of hand) {
    // Mirror x to match the mirrored (selfie-style) video preview.
    const x = (1 - point.x) * canvas.width;
    const y = point.y * canvas.height;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tracked = hand[INDEX_FINGER_MCP];
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc((1 - tracked.x) * canvas.width, tracked.y * canvas.height, 10, 0, Math.PI * 2);
  ctx.stroke();
}
