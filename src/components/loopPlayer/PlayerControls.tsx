import { useRef } from 'react';
import type { useLoopPlayerController } from './useLoopPlayerController';
import { useLoopPlayerPosition } from './useLoopPlayerPosition';

type Controller = ReturnType<typeof useLoopPlayerController>;

const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function PlayerControls({ controller }: { controller: Controller }) {
  const { store, currentLoop, play, pause, stop, restart, next, previous, setBpm, setSpeed, setLoopMode, setMetronome, setCountIn, setVolumeDb, setMuted, seekToProgress } =
    controller;
  const position = useLoopPlayerPosition();
  const timelineRef = useRef<HTMLDivElement>(null);

  const isPlaying = store.playbackState === 'playing';
  const isCountingIn = store.playbackState === 'counting-in';

  function handleTimelineClick(e: React.MouseEvent<HTMLDivElement>) {
    const el = timelineRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    seekToProgress(progress);
  }

  const barOneEvents = currentLoop?.events.filter((e) => e.bar === 1) ?? [];

  return (
    <div className="flex flex-col gap-4">
      {currentLoop ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-lg font-bold text-airband-text">🎸 {currentLoop.name}</p>
            <p className="text-sm text-airband-text-muted">
              {store.currentChord} · {store.bpm} BPM{store.speed !== 1 ? ` · ${store.speed}x` : ''} · Bar {position.bar}/{currentLoop.loopLengthBars}
            </p>
          </div>
          {isCountingIn && <span className="animate-pulse text-airband-primary">Count-in…</span>}
        </div>
      ) : (
        <p className="text-airband-text-muted">Select a loop from the library to begin.</p>
      )}

      {/* Timeline with musical subdivisions */}
      <div className="flex flex-col gap-1">
        <div
          ref={timelineRef}
          onClick={handleTimelineClick}
          role="slider"
          aria-label="Seek within the loop"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position.progress * 100)}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') seekToProgress(Math.min(1, position.progress + 0.05));
            if (e.key === 'ArrowLeft') seekToProgress(Math.max(0, position.progress - 0.05));
          }}
          className="relative h-3 cursor-pointer rounded-full bg-airband-surface-raised"
        >
          <div className="absolute inset-y-0 left-0 rounded-full bg-airband-primary" style={{ width: `${position.progress * 100}%` }} />
          <div
            className="absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-airband-primary-ink bg-airband-primary shadow"
            style={{ left: `calc(${position.progress * 100}% - 8px)` }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-airband-text-muted">
          <span>
            {formatTime(position.elapsedSeconds)} / {formatTime(position.totalSeconds)}
          </span>
          {currentLoop && (
            <span className="hidden sm:inline">
              {barOneEvents.map((e) => (e.beat % 1 === 0 ? `${e.beat}` : '&')).join(' ')}
            </span>
          )}
        </div>
      </div>

      {/* Transport */}
      <div className="flex items-center justify-center gap-3">
        <IconButton label="Previous loop" onClick={() => previous()}>⏮</IconButton>
        <IconButton label="Restart loop" onClick={restart}>⏹</IconButton>
        <button
          type="button"
          onClick={() => (isPlaying ? pause() : void play())}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          disabled={!currentLoop}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-airband-primary text-2xl text-airband-primary-ink shadow-lg disabled:opacity-40"
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <IconButton label="Stop" onClick={stop}>⏏</IconButton>
        <IconButton label="Next loop" onClick={() => next()}>⏭</IconButton>
        <IconButton label={store.loopMode ? 'Turn loop off' : 'Turn loop on'} active={store.loopMode} onClick={() => setLoopMode(!store.loopMode)}>
          🔁
        </IconButton>
      </div>

      {/* BPM + speed */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bpm-slider" className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">
            BPM
          </label>
          <div className="flex items-center gap-2">
            <input
              id="bpm-slider"
              type="range"
              min={40}
              max={160}
              value={store.bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-full"
              aria-label="Tempo in beats per minute"
            />
            <span className="w-12 text-right font-mono text-sm text-airband-text">{store.bpm}</span>
          </div>
        </div>
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Speed</span>
          <div className="flex flex-wrap gap-1.5">
            {SPEED_PRESETS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                aria-pressed={store.speed === s}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  store.speed === s ? 'border-airband-primary bg-airband-primary text-airband-primary-ink' : 'border-white/15 text-airband-text-muted hover:text-airband-text'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Metronome + count-in + volume */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ToggleRow label="🩰 Metronome" checked={store.metronomeOn} onChange={(v) => setMetronome(v)} />
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">Count-in</span>
          <div className="flex gap-1.5">
            {([0, 1, 2] as const).map((bars) => (
              <button
                key={bars}
                type="button"
                onClick={() => setCountIn(bars)}
                aria-pressed={store.countInBars === bars}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  store.countInBars === bars ? 'border-airband-primary bg-airband-primary text-airband-primary-ink' : 'border-white/15 text-airband-text-muted'
                }`}
              >
                {bars === 0 ? 'Off' : `${bars} bar${bars > 1 ? 's' : ''}`}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="volume-slider" className="text-xs font-semibold uppercase tracking-wide text-airband-text-muted">
            Volume
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted(!store.muted)}
              aria-label={store.muted ? 'Unmute' : 'Mute'}
              aria-pressed={store.muted}
              className="text-lg"
            >
              {store.muted ? '🔇' : '🔊'}
            </button>
            <input
              id="volume-slider"
              type="range"
              min={-40}
              max={6}
              value={store.volumeDb}
              onChange={(e) => setVolumeDb(Number(e.target.value))}
              className="w-full"
              aria-label="Volume in decibels"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function IconButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`flex h-10 w-10 items-center justify-center rounded-full text-lg ${
        active ? 'bg-airband-accent text-airband-primary-ink' : 'bg-airband-surface-raised text-airband-text hover:bg-white/10'
      }`}
    >
      {children}
    </button>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-airband-text">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5" />
    </label>
  );
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
