import { logEvent } from '../lib/errorLog';

// Microphone stream + a lightweight level meter for the "Great! I can hear
// you." check (spec section 3/18). Uses its own short-lived AudioContext
// so the mic check works before the user has chosen an instrument or
// touched the music AudioEngine.

export async function requestMicrophoneStream(deviceId?: string): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId ? { deviceId: { exact: deviceId } } : true,
    video: false,
  });
  logEvent('microphone', 'info', 'Microphone stream started');
  return stream;
}

export function stopMicrophoneStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
  logEvent('microphone', 'info', 'Microphone stream stopped');
}

export async function listAudioInputDevices(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === 'audioinput');
}

export function isMicrophoneSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export interface LevelMeter {
  /** Current input loudness, 0..1. */
  getLevel: () => number;
  dispose: () => void;
}

export function createLevelMeter(stream: MediaStream): LevelMeter {
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.6;
  source.connect(analyser);

  const buffer = new Uint8Array(analyser.frequencyBinCount);

  return {
    getLevel: () => {
      analyser.getByteTimeDomainData(buffer);
      let sumSquares = 0;
      for (const sample of buffer) {
        const normalized = (sample - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / buffer.length);
      return Math.min(1, rms * 4);
    },
    dispose: () => {
      source.disconnect();
      analyser.disconnect();
      void context.close();
    },
  };
}
