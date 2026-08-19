import type { HandPoint } from '../types';

// A real geometric classifier over real MediaPipe landmarks — not a trained
// gesture model, and it doesn't claim to be one. It measures finger-curl
// and thumb/index distance, normalized by the hand's own size so it works
// regardless of how close the hand is to the camera or how it's rotated.
//
// MediaPipe hand landmark indices (standard 21-point topology):
// 0 wrist, 4 thumb tip, 8 index tip, 12 middle tip, 16 ring tip, 20 pinky tip,
// 5/9/13/17 the corresponding index/middle/ring/pinky MCP (knuckle) joints.

const WRIST = 0;
const THUMB_TIP = 4;
const FINGER_TIPS = [8, 12, 16, 20]; // index, middle, ring, pinky
const FINGER_MCPS = [5, 9, 13, 17];
const PALM_LANDMARKS = [0, 5, 9, 13, 17]; // wrist + all four MCPs

const PINCH_DISTANCE_RATIO = 0.35; // thumb-index distance / hand scale, below which counts as a pinch
const CURL_RATIO = 1.0; // fingertip-to-palm < mcp-to-palm * this ratio => curled
const EXTEND_RATIO = 1.6; // fingertip-to-palm > mcp-to-palm * this ratio => extended

export type HandPose = 'fist' | 'open_palm' | 'pinch' | 'none';

export interface PoseResult {
  pose: HandPose;
  confidence: number;
}

function distance(a: HandPoint, b: HandPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function average(points: HandPoint[]): HandPoint {
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z }), { x: 0, y: 0, z: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Classifies a single frame of 21 hand landmarks into one pose, or 'none'. */
export function classifyPose(landmarks: HandPoint[]): PoseResult {
  if (landmarks.length < 21) return { pose: 'none', confidence: 0 };

  const palm = average(PALM_LANDMARKS.map((i) => landmarks[i]));
  // Wrist-to-middle-knuckle span as a scale-invariant reference for this specific hand/frame.
  const handScale = distance(landmarks[WRIST], landmarks[9]) || 1;

  const pinchDistance = distance(landmarks[THUMB_TIP], landmarks[8]) / handScale;
  if (pinchDistance < PINCH_DISTANCE_RATIO) {
    return { pose: 'pinch', confidence: clamp01(1 - pinchDistance / PINCH_DISTANCE_RATIO) };
  }

  const curlRatios = FINGER_TIPS.map((tipIdx, i) => {
    const mcpIdx = FINGER_MCPS[i];
    const tipDist = distance(landmarks[tipIdx], palm);
    const mcpDist = distance(landmarks[mcpIdx], palm) || 1;
    return tipDist / mcpDist;
  });

  if (curlRatios.every((ratio) => ratio < CURL_RATIO)) {
    const confidence = clamp01(curlRatios.reduce((sum, r) => sum + (CURL_RATIO - r), 0) / curlRatios.length);
    return { pose: 'fist', confidence };
  }

  if (curlRatios.every((ratio) => ratio > EXTEND_RATIO)) {
    const confidence = clamp01(curlRatios.reduce((sum, r) => sum + (r - EXTEND_RATIO), 0) / (curlRatios.length * EXTEND_RATIO));
    return { pose: 'open_palm', confidence };
  }

  return { pose: 'none', confidence: 0 };
}
