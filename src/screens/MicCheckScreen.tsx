import { useEffect } from 'react';
import { useAppStore } from '../state/appStore';
import { useMicrophoneCheck } from '../audio/useMicrophoneCheck';
import { PrimaryButton } from '../components/PrimaryButton';
import { RecoverablePrompt } from '../components/RecoverablePrompt';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ScreenShell } from '../components/ScreenShell';

export function MicCheckScreen() {
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);
  const setMicStatus = useAppStore((state) => state.setMicStatus);

  const { status, error, meterBarRef, heard, retry, stop } = useMicrophoneCheck(true);

  useEffect(() => {
    setMicStatus(status);
  }, [status, setMicStatus]);

  const handleContinue = () => {
    stop();
    setOnboardingStage('instrument-select');
  };

  const handleErrorAction = (action: string) => {
    if (action === 'Try Again') retry();
    else {
      setMicStatus('warning');
      handleContinue();
    }
  };

  return (
    <ScreenShell helpTopicId="mic-not-working">
      <h1 className="text-3xl font-extrabold">Now, let's check your microphone. 🎤</h1>

      {status === 'checking' && <LoadingSpinner label="Looking for your microphone…" />}

      {status === 'error' && error && <RecoverablePrompt error={error} onAction={handleErrorAction} />}

      {status === 'ready' && (
        <>
          <p className="text-lg text-airband-text-muted">Say something, or clap your hands!</p>
          <div className="h-6 w-full max-w-sm overflow-hidden rounded-full bg-airband-surface">
            <div ref={meterBarRef} className="h-full w-0 rounded-full bg-airband-accent transition-[width]" />
          </div>
          {heard ? (
            <>
              <p className="text-xl font-semibold text-airband-accent">Great! I can hear you! ✓</p>
              <PrimaryButton onClick={handleContinue}>Continue</PrimaryButton>
            </>
          ) : (
            <p className="text-airband-text-muted">Waiting to hear you…</p>
          )}
        </>
      )}
    </ScreenShell>
  );
}
