// ACOUSTIC_GUITAR_LOOP_LIBRARY — master aggregator.
//
// This is the single source of truth for AIRBAND's acoustic performance
// vocabulary (spec section 51). Every category, meter, technique, and song
// section lives in one exported array; the data files under ./data/*.ts are
// an implementation-organization detail (the same convention the rest of
// this codebase uses — see src/content/), not separate libraries.

import { arpeggioLoops } from './data/arpeggio';
import { balladLoops } from './data/ballad';
import { bassChordLoops } from './data/bassChord';
import { cinematicCampfireEmotionalLoops } from './data/cinematicCampfireEmotional';
import { contemporaryIndiePopLoops } from './data/contemporaryIndiePop';
import { fingerstyleLoops } from './data/fingerstyle';
import { mutedSyncopatedLoops } from './data/mutedSyncopated';
import { romanticLoops } from './data/romantic';
import { sectionLoops } from './data/sections';
import { sixEightLoops } from './data/sixEight';
import { strummingLoops } from './data/strumming';
import { threeFourLoops } from './data/threeFour';
import { transitionFillTurnaroundLoops } from './data/transitionsFillsTurnarounds';
import { twelveEightLoops } from './data/twelveEight';
import type { GuitarLoop, LoopCategory, TimeSignature } from './types';

export * from './types';
export * from './notation';
export { loop } from './defineLoop';

/** The complete, single master library — see spec section 51. */
export const ACOUSTIC_GUITAR_LOOP_LIBRARY: GuitarLoop[] = [
  ...strummingLoops,
  ...sixEightLoops,
  ...threeFourLoops,
  ...twelveEightLoops,
  ...romanticLoops,
  ...balladLoops,
  ...contemporaryIndiePopLoops,
  ...fingerstyleLoops,
  ...arpeggioLoops,
  ...bassChordLoops,
  ...mutedSyncopatedLoops,
  ...cinematicCampfireEmotionalLoops,
  ...sectionLoops,
  ...transitionFillTurnaroundLoops,
];

const byId = new Map<string, GuitarLoop>(ACOUSTIC_GUITAR_LOOP_LIBRARY.map((l) => [l.id, l]));

export function getLoopById(id: string): GuitarLoop | undefined {
  return byId.get(id);
}

export function getLoopsByCategory(category: LoopCategory): GuitarLoop[] {
  return ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.category === category);
}

export function getLoopsByTimeSignature(timeSignature: TimeSignature): GuitarLoop[] {
  return ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.timeSignature === timeSignature);
}

export function getLoopsByFamily(variationGroup: string): GuitarLoop[] {
  return ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.variationGroup === variationGroup);
}

/** spec section 48 — free-text + faceted library search. */
export interface LoopSearchFilters {
  category?: LoopCategory;
  timeSignature?: TimeSignature;
  minDifficulty?: number;
  maxDifficulty?: number;
  minEnergy?: number;
  maxEnergy?: number;
  technique?: GuitarLoop['technique'];
  instrument?: GuitarLoop['instrument'];
  vocalDensity?: GuitarLoop['vocalDensity'][number];
}

/** Matches free text against name, mood, genre, description, and bestUse — e.g. "soft", "6/8", "fingerstyle", "chorus", "romantic". */
export function searchLoops(query: string, filters: LoopSearchFilters = {}, loops: GuitarLoop[] = ACOUSTIC_GUITAR_LOOP_LIBRARY): GuitarLoop[] {
  const needle = query.trim().toLowerCase();

  return loops.filter((l) => {
    if (filters.category && l.category !== filters.category) return false;
    if (filters.timeSignature && l.timeSignature !== filters.timeSignature) return false;
    if (filters.minDifficulty !== undefined && l.difficulty < filters.minDifficulty) return false;
    if (filters.maxDifficulty !== undefined && l.difficulty > filters.maxDifficulty) return false;
    if (filters.minEnergy !== undefined && l.energy < filters.minEnergy) return false;
    if (filters.maxEnergy !== undefined && l.energy > filters.maxEnergy) return false;
    if (filters.technique && l.technique !== filters.technique) return false;
    if (filters.instrument && l.instrument !== 'BOTH' && l.instrument !== filters.instrument) return false;
    if (filters.vocalDensity && !l.vocalDensity.includes(filters.vocalDensity)) return false;
    if (!needle) return true;

    const haystack = [
      l.id,
      l.name,
      l.category,
      l.timeSignature,
      l.technique,
      l.description,
      l.bestUse,
      ...l.mood,
      ...l.genre,
      ...l.sections,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}
