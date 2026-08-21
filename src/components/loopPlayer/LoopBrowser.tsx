import { useMemo, useState } from 'react';
import { searchLoops } from '../../loops';
import type { GuitarLoop, InstrumentCompat, LoopCategory, TimeSignature, VocalDensity } from '../../loops/types';
import { usePlayerStore } from '../../state/playerStore';

const CATEGORY_LABEL: Record<LoopCategory, string> = {
  BASIC_STRUM: 'Basic Strum', SOFT_STRUM: 'Soft Strum', ROMANTIC: 'Romantic', CONTEMPORARY: 'Contemporary',
  INDIE: 'Indie', POP: 'Pop', BALLAD: 'Ballad', FINGERSTYLE: 'Fingerstyle', ARPEGGIO: 'Arpeggio',
  BASS_CHORD: 'Bass + Chord', MUTED_PERCUSSIVE: 'Muted / Percussive', SYNCOPATED: 'Syncopated',
  CINEMATIC: 'Cinematic', CAMPFIRE: 'Campfire', EMOTIONAL_SPARSE: 'Emotional / Sparse', SECTION: 'Section',
  TRANSITION: 'Transition', FILL: 'Fill', TURNAROUND: 'Turnaround',
};
const TIME_SIGNATURES: TimeSignature[] = ['4/4', '3/4', '6/8', '12/8'];
const DIFFICULTY_BANDS = [
  { key: 'beg', label: 'Beginner', test: (l: GuitarLoop) => l.difficulty <= 3 },
  { key: 'int', label: 'Intermediate', test: (l: GuitarLoop) => l.difficulty >= 4 && l.difficulty <= 6 },
  { key: 'adv', label: 'Advanced', test: (l: GuitarLoop) => l.difficulty >= 7 },
];
const INSTRUMENTS: InstrumentCompat[] = ['GUITAR', 'UKULELE', 'BOTH'];
const VOCAL_DENSITIES: VocalDensity[] = ['LOW', 'MEDIUM', 'HIGH'];

interface LoopBrowserProps {
  onSelect: (loop: GuitarLoop) => void;
  onPreview: (loop: GuitarLoop) => void;
}

export function LoopBrowser({ onSelect, onPreview }: LoopBrowserProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<LoopCategory | null>(null);
  const [timeSignature, setTimeSignature] = useState<TimeSignature | null>(null);
  const [difficultyBand, setDifficultyBand] = useState<string | null>(null);
  const [instrument, setInstrument] = useState<InstrumentCompat | null>(null);
  const [vocalDensity, setVocalDensity] = useState<VocalDensity | null>(null);

  const favorites = usePlayerStore((s) => s.favorites);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const enqueueLoop = usePlayerStore((s) => s.enqueueLoop);
  const playAllCategoryTrigger = usePlayerStore((s) => s.buildCategoryQueue);

  const results = useMemo(() => {
    const filtered = searchLoops(query, {
      category: category ?? undefined,
      timeSignature: timeSignature ?? undefined,
      instrument: instrument ?? undefined,
      vocalDensity: vocalDensity ?? undefined,
    });
    const band = DIFFICULTY_BANDS.find((b) => b.key === difficultyBand);
    return band ? filtered.filter(band.test) : filtered;
  }, [query, category, timeSignature, difficultyBand, instrument, vocalDensity]);

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-col gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search “soft”, “6/8”, “fingerstyle”, “romantic”…"
          aria-label="Search the loop library"
          className="w-full rounded-airband-lg border border-white/10 bg-airband-surface-raised px-4 py-3 text-airband-text placeholder:text-airband-text-muted"
        />

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {(Object.keys(CATEGORY_LABEL) as LoopCategory[]).map((cat) => (
            <Chip key={cat} active={category === cat} onClick={() => setCategory(category === cat ? null : cat)}>
              {CATEGORY_LABEL[cat]}
            </Chip>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <FilterGroup label="Time">
            {TIME_SIGNATURES.map((ts) => (
              <Chip key={ts} small active={timeSignature === ts} onClick={() => setTimeSignature(timeSignature === ts ? null : ts)}>
                {ts}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label="Difficulty">
            {DIFFICULTY_BANDS.map((b) => (
              <Chip key={b.key} small active={difficultyBand === b.key} onClick={() => setDifficultyBand(difficultyBand === b.key ? null : b.key)}>
                {b.label}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label="Vocal density">
            {VOCAL_DENSITIES.map((v) => (
              <Chip key={v} small active={vocalDensity === v} onClick={() => setVocalDensity(vocalDensity === v ? null : v)}>
                {v}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label="Instrument">
            {INSTRUMENTS.map((i) => (
              <Chip key={i} small active={instrument === i} onClick={() => setInstrument(instrument === i ? null : i)}>
                {i}
              </Chip>
            ))}
          </FilterGroup>
        </div>

        <div className="flex items-center justify-between text-sm text-airband-text-muted">
          <span>
            <strong className="text-airband-text">{results.length}</strong> loops
          </span>
          {category && (
            <button
              type="button"
              onClick={() => playAllCategoryTrigger(category)}
              className="rounded-airband-lg bg-airband-surface-raised px-3 py-1.5 font-semibold text-airband-text hover:bg-white/10"
            >
              ▶ Play All: {CATEGORY_LABEL[category]}
            </button>
          )}
        </div>
      </div>

      <div className="grid flex-1 auto-rows-max grid-cols-1 gap-3 overflow-y-auto pb-4 sm:grid-cols-2 xl:grid-cols-3">
        {results.map((loop) => (
          <LoopCard
            key={loop.id}
            loop={loop}
            isFavorite={favorites.includes(loop.id)}
            onToggleFavorite={() => toggleFavorite(loop.id)}
            onPlay={() => onSelect(loop)}
            onPreview={() => onPreview(loop)}
            onEnqueue={() => enqueueLoop(loop.id)}
          />
        ))}
        {results.length === 0 && (
          <p className="col-span-full py-12 text-center text-airband-text-muted">No loops match those filters.</p>
        )}
      </div>
    </div>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Chip({ active, small, onClick, children }: { active: boolean; small?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 font-medium transition ${small ? 'text-xs' : 'text-sm'} ${
        active
          ? 'border-airband-primary bg-airband-primary text-airband-primary-ink'
          : 'border-white/15 bg-transparent text-airband-text-muted hover:border-white/30 hover:text-airband-text'
      }`}
    >
      {children}
    </button>
  );
}

interface LoopCardProps {
  loop: GuitarLoop;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onPlay: () => void;
  onPreview: () => void;
  onEnqueue: () => void;
}

function LoopCard({ loop, isFavorite, onToggleFavorite, onPlay, onPreview, onEnqueue }: LoopCardProps) {
  return (
    <div className="flex flex-col gap-2 rounded-airband-lg border border-white/10 bg-airband-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold leading-tight text-airband-text">{loop.name}</p>
          <p className="text-xs text-airband-text-muted">{CATEGORY_LABEL[loop.category]}</p>
        </div>
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={isFavorite ? `Remove ${loop.name} from favorites` : `Add ${loop.name} to favorites`}
          aria-pressed={isFavorite}
          className={`text-xl ${isFavorite ? 'text-airband-primary' : 'text-airband-text-muted hover:text-airband-text'}`}
        >
          {isFavorite ? '★' : '☆'}
        </button>
      </div>

      <p className="truncate font-mono text-sm text-airband-text-muted">{loop.technique === 'FINGERSTYLE' ? loop.fingers : loop.notation}</p>

      <div className="flex flex-wrap gap-2 text-xs text-airband-text-muted">
        <span>{loop.timeSignature}</span>
        <span>·</span>
        <span>
          {loop.bpmMin}–{loop.bpmMax} BPM
        </span>
        <span>·</span>
        <span>Difficulty {loop.difficulty}</span>
      </div>

      <div className="flex flex-wrap gap-1">
        {loop.mood.slice(0, 3).map((m) => (
          <span key={m} className="rounded-full bg-airband-surface-raised px-2 py-0.5 text-[11px] text-airband-text-muted">
            {m}
          </span>
        ))}
      </div>

      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onPreview}
          aria-label={`Preview ${loop.name}`}
          title="Preview"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-airband-primary text-airband-primary-ink"
        >
          ▶
        </button>
        <button
          type="button"
          onClick={onPlay}
          className="flex-1 rounded-airband-lg bg-airband-surface-raised px-3 py-2 text-sm font-semibold text-airband-text hover:bg-white/10"
        >
          Load into player
        </button>
        <button
          type="button"
          onClick={onEnqueue}
          aria-label={`Add ${loop.name} to queue`}
          title="Add to queue"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-airband-surface-raised text-airband-text hover:bg-white/10"
        >
          +
        </button>
      </div>
    </div>
  );
}
