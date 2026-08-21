import { useAppStore } from '../state/appStore';
import { PrimaryButton } from '../components/PrimaryButton';
import { SecondaryButton } from '../components/SecondaryButton';
import { ScreenShell } from '../components/ScreenShell';

export function WelcomeScreen() {
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);

  return (
    <ScreenShell helpTopicId="index">
      <span aria-hidden="true" className="text-6xl">
        👋
      </span>
      <h1 className="text-4xl font-extrabold">Hi! Let's make some music.</h1>
      <p className="max-w-sm text-lg text-airband-text-muted">
        Point your camera at your hand, and AIRBAND will turn your movements into music.
      </p>
      <PrimaryButton onClick={() => setOnboardingStage('camera-check')}>Let's start!</PrimaryButton>
      <SecondaryButton onClick={() => setOnboardingStage('loop-player')}>🎸 Browse the Loop Library instead</SecondaryButton>
    </ScreenShell>
  );
}
