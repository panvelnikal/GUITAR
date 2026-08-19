import { describe, expect, it } from 'vitest';
import { classifyPose } from './poseClassifier';
import type { HandPoint } from '../types';

// Builds a full 21-point landmark array from a sparse override map; indices
// not involved in a given test are filled with a neutral point so the
// array always has the required length.
function buildHand(overrides: Record<number, HandPoint>): HandPoint[] {
  const neutral: HandPoint = { x: 0.5, y: 0.5, z: 0 };
  return Array.from({ length: 21 }, (_, i) => overrides[i] ?? neutral);
}

const WRIST = { x: 0.5, y: 0.9, z: 0 };
const MCP_INDEX = { x: 0.4, y: 0.6, z: 0 };
const MCP_MIDDLE = { x: 0.47, y: 0.55, z: 0 };
const MCP_RING = { x: 0.54, y: 0.58, z: 0 };
const MCP_PINKY = { x: 0.6, y: 0.65, z: 0 };

const TIP_INDEX_EXTENDED = { x: 0.35, y: 0.15, z: 0 };
const TIP_MIDDLE_EXTENDED = { x: 0.47, y: 0.1, z: 0 };
const TIP_RING_EXTENDED = { x: 0.58, y: 0.13, z: 0 };
const TIP_PINKY_EXTENDED = { x: 0.68, y: 0.25, z: 0 };

const TIP_INDEX_CURLED = { x: 0.49, y: 0.63, z: 0 };
const TIP_MIDDLE_CURLED = { x: 0.48, y: 0.64, z: 0 };
const TIP_RING_CURLED = { x: 0.51, y: 0.66, z: 0 };
const TIP_PINKY_CURLED = { x: 0.52, y: 0.66, z: 0 };

const THUMB_FAR = { x: 0.3, y: 0.5, z: 0 }; // far from any fingertip above, never a pinch

const baseMcps = { 0: WRIST, 5: MCP_INDEX, 9: MCP_MIDDLE, 13: MCP_RING, 17: MCP_PINKY };

describe('classifyPose', () => {
  it('classifies an open, spread hand as open_palm', () => {
    const hand = buildHand({
      ...baseMcps,
      4: THUMB_FAR,
      8: TIP_INDEX_EXTENDED,
      12: TIP_MIDDLE_EXTENDED,
      16: TIP_RING_EXTENDED,
      20: TIP_PINKY_EXTENDED,
    });
    const result = classifyPose(hand);
    expect(result.pose).toBe('open_palm');
    expect(result.confidence).toBeGreaterThan(0);
  });

  it('classifies a closed hand as fist', () => {
    const hand = buildHand({
      ...baseMcps,
      4: THUMB_FAR,
      8: TIP_INDEX_CURLED,
      12: TIP_MIDDLE_CURLED,
      16: TIP_RING_CURLED,
      20: TIP_PINKY_CURLED,
    });
    const result = classifyPose(hand);
    expect(result.pose).toBe('fist');
    expect(result.confidence).toBeGreaterThan(0);
  });

  it('classifies thumb and index touching as pinch, regardless of other fingers', () => {
    const hand = buildHand({
      ...baseMcps,
      4: { x: 0.4, y: 0.35, z: 0 },
      8: { x: 0.42, y: 0.36, z: 0 }, // close to thumb tip
      12: TIP_MIDDLE_EXTENDED,
      16: TIP_RING_EXTENDED,
      20: TIP_PINKY_EXTENDED,
    });
    const result = classifyPose(hand);
    expect(result.pose).toBe('pinch');
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it('classifies a mixed hand (some fingers curled, some extended) as none', () => {
    const hand = buildHand({
      ...baseMcps,
      4: THUMB_FAR,
      8: TIP_INDEX_EXTENDED,
      12: TIP_MIDDLE_EXTENDED,
      16: TIP_RING_CURLED,
      20: TIP_PINKY_CURLED,
    });
    const result = classifyPose(hand);
    expect(result.pose).toBe('none');
    expect(result.confidence).toBe(0);
  });

  it('returns none for an incomplete landmark set', () => {
    const result = classifyPose([{ x: 0, y: 0, z: 0 }]);
    expect(result.pose).toBe('none');
  });

  it('gives a fist held tighter a higher confidence than a loosely curled one', () => {
    const tight = classifyPose(
      buildHand({
        ...baseMcps,
        4: THUMB_FAR,
        8: { x: 0.502, y: 0.656, z: 0 }, // essentially at the palm center
        12: { x: 0.502, y: 0.656, z: 0 },
        16: { x: 0.502, y: 0.656, z: 0 },
        20: { x: 0.502, y: 0.656, z: 0 },
      }),
    );
    const loose = classifyPose(
      buildHand({
        ...baseMcps,
        4: THUMB_FAR,
        8: TIP_INDEX_CURLED,
        12: TIP_MIDDLE_CURLED,
        16: TIP_RING_CURLED,
        20: TIP_PINKY_CURLED,
      }),
    );
    expect(tight.pose).toBe('fist');
    expect(loose.pose).toBe('fist');
    expect(tight.confidence).toBeGreaterThan(loose.confidence);
  });
});
