import { useAppStore } from '../state/appStore';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenShell } from '../components/ScreenShell';

export function CelebrationScreen() {
  const instrument = useAppStore((state) => state.instrument);
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);

  return (
    <ScreenShell>
      <span aria-hidden="true" className="text-6xl">
        🎉
      </span>
      <h1 className="text-4xl font-extrabold">You did it!</h1>
      <p className="max-w-sm text-lg text-airband-text-muted">
        You just played your first {instrument === 'ukulele' ? 'ukulele' : 'guitar'} chord — with a wave of your hand.
      </p>
      <PrimaryButton onClick={() => setOnboardingStage('main-stage')}>Start Playing</PrimaryButton>
    </ScreenShell>
  );
}
