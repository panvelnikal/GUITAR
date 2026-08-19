import { useEffect, useRef, useState } from 'react';
import { useCameraStream } from '../vision/useCameraStream';
import { useHandTracking, type HandTrackingDebugSnapshot } from '../vision/useHandTracking';
import { useMicrophoneCheck } from '../audio/useMicrophoneCheck';
import { getChordLibrary } from '../content/chords';
import { CameraPreview } from '../components/CameraPreview';
import { PrimaryButton } from '../components/PrimaryButton';
import type { AudioEngine } from '../audio/AudioEngine';
import type { GestureEvent } from '../types';

// Phase 5 / Phase 30 developer acceptance page (CORE_AUDIT.md). Reachable
// at ?debug=1. Every field here reads a live value from the real camera,
// real MediaPipe tracker, real gesture engine, and real audio engine — a
// field with no real source shows "Not implemented" in a muted color, not
// a placeholder number. See CORE_AUDIT.md for what "not implemented" means
// and why.

const POLL_INTERVAL_MS = 100;
const TEST_CHORD = getChordLibrary('guitar')[0]; // C major — a fixed, known chord for wiring verification
const GUITAR_PLAYING_WINDOW_MS = 900; // how long after a strum() call this page still says PLAYING

export function DebugScreen() {
  const [audioReady, setAudioReady] = useState(false);
  const [lastGesture, setLastGesture] = useState<GestureEvent | null>(null);
  const [snapshot, setSnapshot] = useState<HandTrackingDebugSnapshot>({ fps: 0, hands: [], lastGesture: null });
  const [now, setNow] = useState(() => performance.now());
  const [audioSnapshot, setAudioSnapshot] = useState<{
    latency: { base: number | null; output: number | null } | null;
    lastStrumAt: number | null;
  }>({ latency: null, lastStrumAt: null });
  const engineRef = useRef<AudioEngine | null>(null);

  const { videoRef, status: cameraStatus, error: cameraError } = useCameraStream('balanced', true);
  const { canvasRef, status: handStatus, debugRef } = useHandTracking({
    videoRef,
    active: cameraStatus === 'ready',
    quality: 'balanced',
    onGesture: (event) => {
      setLastGesture(event);
      const engine = engineRef.current;
      if (!engine) return;
      if (event.gesture === 'strum_down' || event.gesture === 'strum_up') {
        engine.strum(TEST_CHORD, event.gesture === 'strum_down' ? 'down' : 'up');
      } else if (event.gesture === 'fist') {
        engine.mute();
      }
    },
  });

  const mic = useMicrophoneCheck(true);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSnapshot({ ...debugRef.current });
      setNow(performance.now());
      const engine = engineRef.current;
      setAudioSnapshot({
        latency: engine ? engine.latencyMs : null,
        lastStrumAt: engine ? engine.lastStrumAt : null,
      });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [debugRef]);

  const unlockAudio = async () => {
    const { getAudioEngine } = await import('../audio/AudioEngine');
    const engine = getAudioEngine();
    await engine.resume();
    await engine.load('guitar');
    engineRef.current = engine;
    setAudioReady(true);
  };

  const guitarPlaying =
    audioSnapshot.lastStrumAt !== null && now - audioSnapshot.lastStrumAt < GUITAR_PLAYING_WINDOW_MS;

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 p-6 font-mono text-sm text-airband-text">
      <h1 className="font-sans text-2xl font-bold">CORE DEBUG</h1>
      <p className="font-sans text-airband-text-muted">
        Every value below is live. Fields with no real implementation say so — see{' '}
        <code>CORE_AUDIT.md</code>.
      </p>

      <div className="relative w-full max-w-sm">
        <CameraPreview videoRef={videoRef} canvasRef={canvasRef} />
      </div>

      {!audioReady && (
        <PrimaryButton onClick={unlockAudio} className="w-fit font-sans">
          🔊 Unlock audio (wires gestures to a real guitar strum)
        </PrimaryButton>
      )}

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
        <Row label="Camera" value={cameraStatus === 'ready' ? 'CONNECTED' : cameraStatus.toUpperCase()} />
        {cameraError && <Row label="Camera error" value={cameraError.message} />}
        <Row label="Hand tracker" value={handStatus.toUpperCase()} />
        <Row label="Hands visible" value={String(snapshot.hands.length)} />
        {snapshot.hands.length === 0 && <Row label="Hand" value="NONE" />}
        {snapshot.hands.map((hand, i) => (
          <Row
            key={i}
            label={`Hand ${i + 1}`}
            value={`${hand.side.toUpperCase()} — ${hand.landmarkCount} landmarks — confidence ${hand.confidence.toFixed(2)}`}
          />
        ))}
        <Row label="FPS" value={snapshot.fps > 0 ? String(snapshot.fps) : '—'} />
        <Row
          label="Last gesture"
          value={lastGesture ? `${lastGesture.gesture.toUpperCase()} (${lastGesture.hand})` : 'none yet'}
        />
        <Row label="Gesture confidence" value={lastGesture ? `${Math.round(lastGesture.confidence * 100)}%` : '—'} />
        <Row label="Gesture velocity" value={lastGesture ? lastGesture.velocity.toFixed(2) : '—'} />

        <Row label="Microphone" value={mic.status === 'ready' ? 'CONNECTED' : mic.status.toUpperCase()} />
        <Row label="Vocal activity" value="Not implemented" muted />
        <Row label="Pitch" value="Not implemented" muted />
        <Row label="Pitch confidence" value="Not implemented" muted />
        <Row label="Key" value="Not implemented" muted />
        <Row label="Key confidence" value="Not implemented" muted />
        <Row label="BPM" value="Not implemented" muted />
        <Row label="Chord (AI-inferred)" value="Not implemented" muted />
        <Row label="Next chord (AI-predicted)" value="Not implemented" muted />

        <Row label="Test chord (fixed)" value={`${TEST_CHORD.symbol} — for gesture-to-audio wiring only`} />
        <Row label="Guitar" value={audioReady ? (guitarPlaying ? 'PLAYING' : 'IDLE') : 'NOT LOADED'} />
        <Row
          label="Audio latency"
          value={
            !audioReady || !audioSnapshot.latency
              ? '—'
              : `base ${audioSnapshot.latency.base ?? 'not reported'} ms · output ${audioSnapshot.latency.output ?? 'not reported'} ms`
          }
        />
      </dl>
    </main>
  );
}

function Row({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <>
      <dt className="text-airband-text-muted">{label}</dt>
      <dd className={muted ? 'text-airband-text-muted' : 'font-semibold'}>{value}</dd>
    </>
  );
}
