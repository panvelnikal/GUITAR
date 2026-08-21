import type { GuitarLoop, PatternEvent, PatternEventType } from '../../loops/types';
import { usePlayerStore } from '../../state/playerStore';

const GLYPH: Partial<Record<PatternEventType, string>> = {
  DOWN: '↓',
  UP: '↑',
  BASS: '●',
  MUTE: '×',
  GHOST_DOWN: '↓',
  GHOST_UP: '↑',
  HOLD: '–',
  REST: '·',
  FINGER: '•',
  STRING: '•',
};

/** spec section 15: DOWN / UP / REST / MUTE / ACCENT, highlighting the current event as it plays. */
export function StrumVisualizer({ loop }: { loop: GuitarLoop | null }) {
  const currentEvent = usePlayerStore((s) => s.currentEvent);
  if (!loop) return null;

  const firstBarEvents = loop.events.filter((e) => e.bar === 1);

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="img" aria-label="Strum pattern visualizer">
      {firstBarEvents.map((event) => {
        const isCurrent = currentEvent?.slot === event.slot;
        const isGhostOrRest = event.type === 'REST' || event.type === 'HOLD' || event.type.startsWith('GHOST');
        return (
          <span
            key={event.slot}
            className={`flex h-9 w-9 items-center justify-center rounded-airband-lg text-lg font-bold transition-all ${
              isCurrent ? 'scale-110 bg-airband-primary text-airband-primary-ink shadow-lg' : isGhostOrRest ? 'bg-transparent text-airband-text-muted/50' : 'bg-airband-surface-raised text-airband-text'
            } ${event.accent ? 'ring-2 ring-airband-accent' : ''}`}
          >
            {GLYPH[event.type] ?? '•'}
          </span>
        );
      })}
    </div>
  );
}

const STRING_COUNT = 6;

/** spec section 16: a virtual guitar whose strings react to the currently playing event. */
export function GuitarStringsVisualizer() {
  const currentEvent = usePlayerStore((s) => s.currentEvent);
  const width = 260;
  const height = 90;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Virtual guitar strings">
      {Array.from({ length: STRING_COUNT }, (_, i) => i).map((i) => {
        const y = 10 + (i * (height - 20)) / (STRING_COUNT - 1);
        const displacement = stringDisplacement(currentEvent, i);
        return (
          <path
            key={i}
            d={`M 0 ${y} Q ${width / 2} ${y + displacement} ${width} ${y}`}
            fill="none"
            className={displacement !== 0 ? 'stroke-airband-primary' : 'stroke-airband-text-muted'}
            strokeWidth={displacement !== 0 ? 2.5 : 1.5}
            style={{ transition: 'd 90ms ease-out, stroke 200ms ease-out' }}
          />
        );
      })}
    </svg>
  );
}

/** String index 0 = low E (string 6) .. 5 = high E (string 1), top to bottom, matching ChordDiagram's convention. */
function stringDisplacement(event: PatternEvent | null, stringIndex: number): number {
  if (!event) return 0;
  const stringNumber = 6 - stringIndex;

  switch (event.type) {
    case 'DOWN':
    case 'GHOST_DOWN':
      return 10;
    case 'UP':
    case 'GHOST_UP':
      return -10;
    case 'MUTE':
      return event.slot % 2 === 0 ? 4 : -4;
    case 'BASS':
      return stringNumber >= 5 ? 8 : 0;
    case 'FINGER':
    case 'STRING':
      return event.string === stringNumber ? 12 : 0;
    default:
      return 0;
  }
}
