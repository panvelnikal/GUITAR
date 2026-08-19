import type { RefObject } from 'react';

interface CameraPreviewProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef?: RefObject<HTMLCanvasElement | null>;
}

/** Mirrored (selfie-style) camera preview with an optional hand-skeleton overlay. */
export function CameraPreview({ videoRef, canvasRef }: CameraPreviewProps) {
  return (
    <div className="relative aspect-video w-full max-w-xl overflow-hidden rounded-airband-xl bg-black shadow-xl">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="h-full w-full -scale-x-100 object-cover"
      />
      {canvasRef && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />}
    </div>
  );
}
