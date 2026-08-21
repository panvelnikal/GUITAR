import { useRef, useState } from 'react';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY } from '../../loops';
import type { SongSection } from '../../loops/types';
import { getLoopPlayer } from '../../audio/LoopPlayer';
import { usePlayerStore } from '../../state/playerStore';
import type { ArrangementSection } from '../../state/playerStore';

const SECTIONS: SongSection[] = ['INTRO', 'VERSE', 'PRE_CHORUS', 'CHORUS', 'BRIDGE', 'CHORUS', 'OUTRO'];

function makeDefaultArrangement(): ArrangementSection[] {
  return SECTIONS.map((section, i) => ({
    id: `${section}-${i}-${Math.random().toString(36).slice(2, 7)}`,
    section,
    loopId: ACOUSTIC_GUITAR_LOOP_LIBRARY.find((l) => l.sections.includes(section))?.id ?? null,
    chord: 'C',
  }));
}

const SECTION_LABEL: Record<SongSection, string> = {
  INTRO: 'Intro', VERSE: 'Verse', PRE_CHORUS: 'Pre-Chorus', CHORUS: 'Chorus', BRIDGE: 'Bridge',
  BREAKDOWN: 'Breakdown', OUTRO: 'Outro', TURNAROUND: 'Turnaround', TRANSITION: 'Transition', FILL: 'Fill',
};

/**
 * A real, working section-by-section arrangement player (spec sections
 * 27/28). Deliberately not drag-and-drop (spec section 29) — each section
 * gets a loop/chord picker instead, and "Play Arrangement" performs the
 * sections in order, one loop-cycle each, advancing at the next musical
 * boundary rather than mid-beat.
 */
export function ArrangementBuilder() {
  const arrangement = usePlayerStore((s) => s.arrangement);
  const setArrangement = usePlayerStore((s) => s.setArrangement);
  const updateArrangementSection = usePlayerStore((s) => s.updateArrangementSection);
  const [isPlayingArrangement, setIsPlayingArrangement] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const stopRequested = useRef(false);

  if (arrangement.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-airband-text-muted">Build a simple verse → chorus → bridge arrangement, section by section.</p>
        <button
          type="button"
          onClick={() => setArrangement(makeDefaultArrangement())}
          className="rounded-airband-lg bg-airband-primary px-4 py-2 text-sm font-bold text-airband-primary-ink"
        >
          Start an arrangement
        </button>
      </div>
    );
  }

  async function playArrangement() {
    setIsPlayingArrangement(true);
    stopRequested.current = false;
    const player = getLoopPlayer();
    player.setLoopMode(false);

    for (const section of arrangement) {
      if (stopRequested.current || !section.loopId) continue;
      setActiveSectionId(section.id);
      await new Promise<void>((resolve) => {
        const unsubscribe = player.subscribe({
          onEnded: () => {
            unsubscribe();
            resolve();
          },
        });
        player.loadLoop(section.loopId!, section.chord);
        void player.play();
      });
    }

    player.setLoopMode(usePlayerStore.getState().loopMode);
    setActiveSectionId(null);
    setIsPlayingArrangement(false);
  }

  function stopArrangement() {
    stopRequested.current = true;
    getLoopPlayer().stop();
    setIsPlayingArrangement(false);
    setActiveSectionId(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Arrangement timeline</p>
        <div className="flex gap-2">
          {isPlayingArrangement ? (
            <button type="button" onClick={stopArrangement} className="rounded-airband-lg bg-airband-danger px-3 py-1.5 text-sm font-bold text-white">
              ⏹ Stop
            </button>
          ) : (
            <button type="button" onClick={() => void playArrangement()} className="rounded-airband-lg bg-airband-primary px-3 py-1.5 text-sm font-bold text-airband-primary-ink">
              ▶ Play arrangement
            </button>
          )}
          <button
            type="button"
            onClick={() => setArrangement([])}
            className="rounded-airband-lg bg-airband-surface-raised px-3 py-1.5 text-sm text-airband-text-muted hover:text-airband-danger"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {arrangement.map((section) => {
          const loop = ACOUSTIC_GUITAR_LOOP_LIBRARY.find((l) => l.id === section.loopId);
          const compatible = ACOUSTIC_GUITAR_LOOP_LIBRARY.filter((l) => l.sections.length === 0 || l.sections.includes(section.section));
          return (
            <div
              key={section.id}
              className={`flex flex-col gap-2 rounded-airband-lg border p-3 sm:flex-row sm:items-center sm:justify-between ${
                activeSectionId === section.id ? 'border-airband-primary bg-airband-surface-raised' : 'border-white/10 bg-airband-surface'
              }`}
            >
              <span className="w-28 shrink-0 font-bold text-airband-text">{SECTION_LABEL[section.section]}</span>
              <select
                value={section.loopId ?? ''}
                onChange={(e) => updateArrangementSection(section.id, { loopId: e.target.value || null })}
                aria-label={`Loop for ${SECTION_LABEL[section.section]}`}
                className="flex-1 rounded-airband-lg border border-white/10 bg-airband-bg px-2 py-1.5 text-sm text-airband-text"
              >
                <option value="">— choose a loop —</option>
                {compatible.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <input
                value={section.chord}
                onChange={(e) => updateArrangementSection(section.id, { chord: e.target.value })}
                aria-label={`Chord for ${SECTION_LABEL[section.section]}`}
                className="w-16 rounded-airband-lg border border-white/10 bg-airband-bg px-2 py-1.5 text-sm text-airband-text"
              />
              {loop && <span className="hidden font-mono text-xs text-airband-text-muted lg:inline">{loop.notation}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
