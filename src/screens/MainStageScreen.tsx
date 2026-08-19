import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../state/appStore';
import { useCameraStream } from '../vision/useCameraStream';
import { useHandTracking } from '../vision/useHandTracking';
import { getBeginnerProgression } from '../content/chords';
import { CameraPreview } from '../components/CameraPreview';
import { PrimaryButton } from '../components/PrimaryButton';
import { SecondaryButton } from '../components/SecondaryButton';
import { StatusBadge } from '../components/StatusBadge';
import { RecoverablePrompt } from '../components/RecoverablePrompt';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { HelpButton } from '../components/HelpButton';
import type { AudioEngine } from '../audio/AudioEngine';

export function MainStageScreen() {
  const instrument = useAppStore((state) => state.instrument);
  const performanceMode = useAppStore((state) => state.performanceMode);
  const setPerformanceMode = useAppStore((state) => state.setPerformanceMode);
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);
  const recordGesture = useAppStore((state) => state.recordGesture);
  const unlockAchievement = useAppStore((state) => state.unlockAchievement);

  const [isPlaying, setIsPlaying] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [chordIndex, setChordIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const engineRef = useRef<AudioEngine | null>(null);
  const loopsCompletedRef = useRef(0);

  const progression = instrument ? getBeginnerProgression(instrument) : [];

  const { videoRef, status: cameraStatus, error: cameraError, retry: retryCamera } = useCameraStream(
    performanceMode,
    isPlaying,
  );

  const { canvasRef, status: handStatus, handVisible } = useHandTracking({
    videoRef,
    active: isPlaying && cameraStatus === 'ready',
    quality: performanceMode,
    onGesture: (event) => {
      if (!instrument || progression.length === 0) return;
      recordGesture(event);

      switch (event.gesture) {
        case 'strum_down':
        case 'strum_up': {
          if (muted) return; // a closed fist mutes: strums are ignored until an open palm releases it
          unlockAchievement('first-chord');
          const chord = progression[chordIndex];
          engineRef.current?.strum(chord, event.gesture === 'strum_down' ? 'down' : 'up');
          setChordIndex((index) => {
            const next = (index + 1) % progression.length;
            if (next === 0) {
              loopsCompletedRef.current += 1;
              unlockAchievement(instrument === 'ukulele' ? 'first-ukulele-song' : 'first-song');
            }
            return next;
          });
          break;
        }
        case 'fist':
          setMuted(true);
          engineRef.current?.mute();
          break;
        case 'open_palm':
          setMuted(false);
          break;
        case 'pinch':
          // Configured interaction (spec Phase 6/25): pinch manually advances to the next
          // chord without strumming, for practicing a chord change on its own.
          setChordIndex((index) => (index + 1) % progression.length);
          break;
      }
    },
  });

  useEffect(() => {
    if (!isPlaying) {
      engineRef.current?.mute();
      setMuted(false);
    }
  }, [isPlaying]);

  const handleStart = async () => {
    if (!instrument) return;
    const { getAudioEngine } = await import('../audio/AudioEngine');
    const engine = getAudioEngine();
    await engine.resume();
    await engine.load(instrument);
    engineRef.current = engine;
    setChordIndex(0);
    setIsPlaying(true);
  };

  const handleStop = () => {
    setIsPlaying(false);
  };

  useEffect(() => {
    if (!instrument) setOnboardingStage('instrument-select');
  }, [instrument, setOnboardingStage]);

  if (!instrument) return null;

  const currentChord = progression[chordIndex];

  return (
    <main className="flex min-h-dvh flex-col items-center gap-6 px-4 py-8 text-center">
      <HelpButton topicId="how-to-strum" />

      <header className="flex flex-col items-center gap-1">
        <span aria-hidden="true" className="text-4xl">
          {instrument === 'ukulele' ? '🪕' : '🎸'}
        </span>
        <h1 className="text-2xl font-extrabold capitalize">{instrument}</h1>
      </header>

      {isPlaying && (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <StatusBadge status={cameraStatus} label={`Camera: ${cameraStatus === 'ready' ? 'ready' : cameraStatus}`} />
          <StatusBadge status={handStatus} label={handVisible ? 'Hand: visible' : 'Hand: not visible'} />
          <StatusBadge status={muted ? 'warning' : 'ready'} label={muted ? 'Muted (fist)' : 'Sound: on'} />
        </div>
      )}

      {isPlaying && cameraStatus === 'error' && cameraError && (
        <RecoverablePrompt error={cameraError} onAction={() => retryCamera()} />
      )}

      {isPlaying && cameraStatus !== 'error' && (
        <ErrorBoundary subsystem="Hand tracking">
          <CameraPreview videoRef={videoRef} canvasRef={canvasRef} />
        </ErrorBoundary>
      )}

      {progression.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3" role="list" aria-label="Chord progression">
          {progression.map((chord, index) => (
            <span
              key={chord.symbol}
              role="listitem"
              className={`flex h-14 w-14 items-center justify-center rounded-full text-lg font-bold ${
                index === chordIndex && isPlaying
                  ? 'bg-airband-primary text-airband-primary-ink'
                  : 'bg-airband-surface text-airband-text'
              }`}
            >
              {chord.symbol}
            </span>
          ))}
        </div>
      )}

      {isPlaying ? (
        <>
          <p className="text-airband-text-muted">
            Strum down to play <strong>{currentChord?.symbol}</strong>.
          </p>
          <p className="text-sm text-airband-text-muted">
            ✊ Fist to mute &middot; 🖐 Open palm to resume &middot; 🤏 Pinch to skip to the next chord
          </p>
          <SecondaryButton onClick={handleStop}>■ Stop</SecondaryButton>
        </>
      ) : (
        <PrimaryButton onClick={handleStart}>▶ Start</PrimaryButton>
      )}

      <SecondaryButton onClick={() => setShowMore((value) => !value)}>More options</SecondaryButton>

      {showMore && (
        <div className="flex flex-col items-center gap-3 rounded-airband-xl bg-airband-surface p-4">
          <SecondaryButton
            onClick={() => {
              setIsPlaying(false);
              setOnboardingStage('instrument-select');
            }}
          >
            Change Instrument
          </SecondaryButton>
          <div className="flex items-center gap-2">
            <span className="text-sm text-airband-text-muted">Performance:</span>
            {(['auto', 'balanced', 'performance'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPerformanceMode(mode)}
                className={`rounded-airband-lg px-3 py-1 text-sm capitalize ${
                  performanceMode === mode ? 'bg-airband-primary text-airband-primary-ink' : 'bg-airband-bg'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
