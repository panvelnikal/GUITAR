import { useEffect, useRef, useState } from 'react';
import { HandTracker, type ProcessingQuality } from './HandTracker';
import { GestureEngine } from './gestureEngine';
import { logEvent } from '../lib/errorLog';
import type { GestureEvent, HandSide, ReadinessStatus, RecoverableError, TrackedHand } from '../types';

interface UseHandTrackingOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Only starts the model + rAF loop once both `active` is true and the video is playing. */
  active: boolean;
  quality: ProcessingQuality;
  onGesture?: (event: GestureEvent) => void;
}

export interface HandTrackingDebugSnapshot {
  fps: number;
  hands: Array<{ side: HandSide; confidence: number; landmarkCount: number }>;
  lastGesture: GestureEvent | null;
}

interface UseHandTrackingResult {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  status: ReadinessStatus;
  error: RecoverableError | null;
  /** True while at least one hand is visible in frame — updates only on transitions, not every frame. */
  handVisible: boolean;
  /** Live, per-frame debug data. Deliberately a ref, not state — see the module comment. */
  debugRef: React.RefObject<HandTrackingDebugSnapshot>;
}

/**
 * Bridges the frame-rate vision loop (HandTracker + GestureEngine) into
 * React. Per spec section 11, only two things ever reach React state here:
 * the coarse readiness status and the handVisible boolean — both change a
 * few times a minute, not 30-60 times a second. Landmark drawing happens
 * imperatively straight to the canvas, and per-frame debug data (FPS,
 * per-hand confidence, last gesture) is written into a ref rather than
 * state; DebugScreen polls that ref on its own throttled loop instead of
 * this hook triggering a re-render every frame.
 */
export function useHandTracking({ videoRef, active, quality, onGesture }: UseHandTrackingOptions): UseHandTrackingResult {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<ReadinessStatus>('idle');
  const [error, setError] = useState<RecoverableError | null>(null);
  const [handVisible, setHandVisible] = useState(false);
  const debugRef = useRef<HandTrackingDebugSnapshot>({ fps: 0, hands: [], lastGesture: null });

  const onGestureRef = useRef(onGesture);
  useEffect(() => {
    onGestureRef.current = onGesture;
  }, [onGesture]);

  useEffect(() => {
    if (!active) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    const tracker = new HandTracker();
    const gestureEngine = new GestureEngine();
    let wasVisible = false;

    setStatus('checking');
    setError(null);

    tracker
      .init(quality)
      .then(() => {
        if (cancelled) return;
        setStatus('ready');

        tracker.start(video, (frame) => {
          const canvas = canvasRef.current;
          if (canvas) drawHands(canvas, frame.hands);

          const isVisible = frame.hands.length > 0;
          if (isVisible !== wasVisible) {
            wasVisible = isVisible;
            setHandVisible(isVisible);
          }

          const events = gestureEngine.process(frame.hands, frame.timestampMs);
          for (const event of events) onGestureRef.current?.(event);

          debugRef.current = {
            fps: frame.fps,
            hands: frame.hands.map((h) => ({ side: h.side, confidence: h.handednessConfidence, landmarkCount: h.points.length })),
            lastGesture: events[events.length - 1] ?? debugRef.current.lastGesture,
          };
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
      gestureEngine.reset();
      logEvent('HandTracker', 'info', 'Hand tracking session ended');
    };
  }, [active, videoRef, quality]);

  return { canvasRef, status, error, handVisible, debugRef };
}

const HAND_COLORS: Record<HandSide, string> = { right: '#3ddc97', left: '#ffb703' };

function drawHands(canvas: HTMLCanvasElement, hands: TrackedHand[]): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== canvas.clientWidth) canvas.width = canvas.clientWidth;
  if (canvas.height !== canvas.clientHeight) canvas.height = canvas.clientHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (const hand of hands) {
    const color = HAND_COLORS[hand.side];
    ctx.fillStyle = color;
    for (const point of hand.points) {
      // Mirror x to match the mirrored (selfie-style) video preview.
      const x = (1 - point.x) * canvas.width;
      const y = point.y * canvas.height;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    const wrist = hand.points[0];
    ctx.fillStyle = color;
    ctx.font = '14px sans-serif';
    ctx.fillText(hand.side, (1 - wrist.x) * canvas.width + 12, wrist.y * canvas.height);
  }
}
