import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { HandSide, TrackedHand } from '../types';
import { logEvent } from '../lib/errorLog';

// Hand tracking runs its own requestAnimationFrame loop and reports
// results through a plain callback — never through React state directly
// (spec section 11: a camera frame must not trigger a full UI re-render).
// The caller is expected to stash results in a ref and only update React
// state for discrete, human-scale events (e.g. "a strum happened").
//
// The MediaPipe package (WASM + model download) is only imported inside
// init(), not at module top level, so it never enters the app's initial
// bundle (spec section 8/9/10: hand tracking initializes after camera,
// in the background, and nothing optional blocks first paint).

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export type ProcessingQuality = 'auto' | 'balanced' | 'performance';

const TARGET_FPS: Record<ProcessingQuality, number> = {
  auto: 30,
  balanced: 30,
  performance: 15,
};

export interface HandFrame {
  /** One entry per detected hand, including handedness. */
  hands: TrackedHand[];
  timestampMs: number;
  /** Rolling average of actually-processed frames per second (not the display refresh rate). */
  fps: number;
}

export type HandFrameCallback = (frame: HandFrame) => void;

const FPS_SMOOTHING = 0.9;

export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private rafId: number | null = null;
  private lastProcessedAt = 0;
  private quality: ProcessingQuality = 'auto';
  private fps = 0;

  async init(quality: ProcessingQuality = 'auto'): Promise<void> {
    this.quality = quality;
    try {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2,
      });
      logEvent('HandTracker', 'info', 'Hand landmarker ready');
    } catch (error) {
      logEvent('HandTracker', 'error', 'Failed to initialize hand landmarker', {
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  start(video: HTMLVideoElement, onFrame: HandFrameCallback): void {
    if (!this.landmarker) {
      throw new Error('HandTracker.start() called before init() resolved');
    }
    if (this.rafId !== null) return; // already running

    const targetIntervalMs = 1000 / TARGET_FPS[this.quality];

    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      const now = performance.now();
      if (now - this.lastProcessedAt < targetIntervalMs) return;
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

      if (this.lastProcessedAt > 0) {
        const instantFps = 1000 / (now - this.lastProcessedAt);
        this.fps = this.fps === 0 ? instantFps : this.fps * FPS_SMOOTHING + instantFps * (1 - FPS_SMOOTHING);
      }
      this.lastProcessedAt = now;

      let result: HandLandmarkerResult;
      try {
        result = this.landmarker!.detectForVideo(video, now);
      } catch (error) {
        logEvent('HandTracker', 'error', 'detectForVideo threw', {
          message: error instanceof Error ? error.message : String(error),
        });
        return;
      }

      onFrame({
        hands: result.landmarks.map((hand, i) => {
          const points = hand.map((point) => ({ x: point.x, y: point.y, z: point.z }));
          const category = result.handedness[i]?.[0];
          // MediaPipe's handedness assumes a mirrored (selfie-style) input frame. Our raw video
          // buffer is NOT flipped at the pixel level (only the on-screen <video> preview is
          // mirrored via CSS), so per MediaPipe's own guidance we swap the label here to get the
          // hand the user actually perceives as their left/right while looking at the mirrored
          // preview. Getting this backwards is a real, silent bug — see CORE_AUDIT.md.
          const side: HandSide = category?.categoryName === 'Left' ? 'right' : 'left';
          return { points, side, handednessConfidence: category?.score ?? 0 } satisfies TrackedHand;
        }),
        timestampMs: now,
        fps: Math.round(this.fps),
      });
    };

    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /** Frees the WASM/GPU-backed model (spec section 16: unreleased workers/models). */
  dispose(): void {
    this.stop();
    this.landmarker?.close();
    this.landmarker = null;
  }
}

/** MediaPipe landmark index for the index-finger MCP joint — a stable point for strum tracking. */
export const INDEX_FINGER_MCP = 5;
