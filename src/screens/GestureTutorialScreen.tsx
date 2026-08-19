import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../state/appStore';
import { useCameraStream } from '../vision/useCameraStream';
import { useHandTracking } from '../vision/useHandTracking';
import { getFirstChord } from '../content/chords';
import { CameraPreview } from '../components/CameraPreview';
import { PrimaryButton } from '../components/PrimaryButton';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { RecoverablePrompt } from '../components/RecoverablePrompt';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ScreenShell } from '../components/ScreenShell';
import type { AudioEngine } from '../audio/AudioEngine';

const ADVANCE_DELAY_MS = 1400;

export function GestureTutorialScreen() {
  const instrument = useAppStore((state) => state.instrument);
  const performanceMode = useAppStore((state) => state.performanceMode);
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);
  const setHandTrackingStatus = useAppStore((state) => state.setHandTrackingStatus);
  const setAudioStatus = useAppStore((state) => state.setAudioStatus);
  const recordGesture = useAppStore((state) => state.recordGesture);
  const unlockAchievement = useAppStore((state) => state.unlockAchievement);

  const [audioReady, setAudioReady] = useState(false);
  const [justStrummed, setJustStrummed] = useState(false);
  const engineRef = useRef<AudioEngine | null>(null);

  const { videoRef, status: cameraStatus, error: cameraError, retry: retryCamera } = useCameraStream(
    performanceMode,
    audioReady,
  );

  const { canvasRef, status: handStatus, error: handError, handVisible } = useHandTracking({
    videoRef,
    active: audioReady && cameraStatus === 'ready',
    quality: performanceMode,
    onGesture: (event) => {
      if (justStrummed || !instrument) return;
      if (event.gesture !== 'strum_down' && event.gesture !== 'strum_up') return;
      setJustStrummed(true);
      recordGesture(event);
      unlockAchievement('first-strum');
      engineRef.current?.strum(getFirstChord(instrument), event.gesture === 'strum_down' ? 'down' : 'up');
      window.setTimeout(() => setOnboardingStage('celebration'), ADVANCE_DELAY_MS);
    },
  });

  useEffect(() => setHandTrackingStatus(handStatus), [handStatus, setHandTrackingStatus]);

  const handleTapToStart = async () => {
    if (!instrument) return;
    const { getAudioEngine } = await import('../audio/AudioEngine');
    const engine = getAudioEngine();
    setAudioStatus('checking');
    try {
      await engine.resume();
      await engine.load(instrument);
      engineRef.current = engine;
      setAudioStatus('ready');
      setAudioReady(true);
    } catch {
      setAudioStatus('error');
    }
  };

  if (!audioReady) {
    return (
      <ScreenShell helpTopicId="no-sound">
        <h1 className="text-3xl font-extrabold">Now let's make your first sound. 🔊</h1>
        <p className="max-w-sm text-airband-text-muted">Tap anywhere to start the sound.</p>
        <PrimaryButton onClick={handleTapToStart}>Tap to start sound</PrimaryButton>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell helpTopicId="how-to-strum">
      <h1 className="text-3xl font-extrabold">Move your hand down like a strum! ✋⬇️</h1>

      {cameraStatus === 'error' && cameraError && (
        <RecoverablePrompt error={cameraError} onAction={() => retryCamera()} />
      )}

      {cameraStatus !== 'error' && (
        <ErrorBoundary subsystem="Hand tracking">
          <div className="relative">
            <CameraPreview videoRef={videoRef} canvasRef={canvasRef} />
            {justStrummed && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-5xl font-extrabold">
                🎉
              </div>
            )}
          </div>

          {cameraStatus === 'checking' && <LoadingSpinner label="Getting your camera ready…" />}
          {handStatus === 'checking' && <LoadingSpinner label="Warming up hand tracking…" />}
          {handError && <RecoverablePrompt error={handError} onAction={() => window.location.reload()} />}

          {handStatus === 'ready' && !justStrummed && (
            <p className={handVisible ? 'font-semibold text-airband-accent' : 'text-airband-text-muted'}>
              {handVisible ? 'Great! I can see your hand. Now strum down!' : 'Hold your hand up where I can see it.'}
            </p>
          )}

          {justStrummed && <p className="text-xl font-semibold text-airband-accent">You did it!</p>}
        </ErrorBoundary>
      )}
    </ScreenShell>
  );
}
