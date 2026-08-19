import { useEffect } from 'react';
import { useAppStore } from '../state/appStore';
import { useCameraStream } from '../vision/useCameraStream';
import { PrimaryButton } from '../components/PrimaryButton';
import { RecoverablePrompt } from '../components/RecoverablePrompt';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { CameraPreview } from '../components/CameraPreview';
import { ScreenShell } from '../components/ScreenShell';

export function CameraCheckScreen() {
  const performanceMode = useAppStore((state) => state.performanceMode);
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);
  const setCameraStatus = useAppStore((state) => state.setCameraStatus);

  const { videoRef, status, error, retry, stop } = useCameraStream(performanceMode, true);

  useEffect(() => {
    setCameraStatus(status);
  }, [status, setCameraStatus]);

  const handleContinue = () => {
    stop(); // release this screen's stream; the main stage opens its own when needed
    setOnboardingStage('mic-check');
  };

  const handleErrorAction = (action: string) => {
    if (action === 'Try Again') retry();
    else {
      setCameraStatus('warning');
      handleContinue();
    }
  };

  return (
    <ScreenShell helpTopicId="camera-not-working">
      <h1 className="text-3xl font-extrabold">First, let's check your camera. 📷</h1>

      {status === 'checking' && <LoadingSpinner label="Looking for your camera…" />}

      {status === 'error' && error && <RecoverablePrompt error={error} onAction={handleErrorAction} />}

      {(status === 'ready' || status === 'idle') && (
        <>
          <CameraPreview videoRef={videoRef} />
          {status === 'ready' && (
            <>
              <p className="text-xl font-semibold text-airband-accent">Great! I can see you! ✓</p>
              <PrimaryButton onClick={handleContinue}>Continue</PrimaryButton>
            </>
          )}
        </>
      )}
    </ScreenShell>
  );
}
