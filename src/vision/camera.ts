import { logEvent } from '../lib/errorLog';

// Camera stream lifecycle (spec section 16/17): request a stream, always
// stop every track when done so the browser's camera light turns off and
// no stream is left orphaned.

export interface CameraConstraintsOptions {
  /** Lower processing resolution in PERFORMANCE mode (spec section 14/15). */
  quality: 'auto' | 'balanced' | 'performance';
  deviceId?: string;
}

function resolutionFor(quality: CameraConstraintsOptions['quality']): { width: number; height: number } {
  switch (quality) {
    case 'performance':
      return { width: 480, height: 360 };
    case 'balanced':
      return { width: 960, height: 540 };
    default:
      return { width: 1280, height: 720 };
  }
}

export async function requestCameraStream(options: CameraConstraintsOptions): Promise<MediaStream> {
  const { width, height } = resolutionFor(options.quality);
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: width },
      height: { ideal: height },
      deviceId: options.deviceId ? { exact: options.deviceId } : undefined,
      facingMode: options.deviceId ? undefined : 'user',
    },
    audio: false,
  });
  logEvent('camera', 'info', 'Camera stream started', { width, height });
  return stream;
}

export function stopCameraStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
  logEvent('camera', 'info', 'Camera stream stopped');
}

export async function listVideoInputDevices(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === 'videoinput');
}

export function isCameraSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}
