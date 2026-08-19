import { lazy, Suspense } from 'react';
import { useAppStore } from './state/appStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HelpModal } from './components/HelpModal';
import { LoadingSpinner } from './components/LoadingSpinner';
import { WelcomeScreen } from './screens/WelcomeScreen';
import type { OnboardingStage } from './types';

// Everything past the welcome screen is code-split: the very first paint
// only needs to ship WelcomeScreen (spec section 8/9 — render UI first,
// let optional/heavier systems load in the background afterward).
const CameraCheckScreen = lazy(() => import('./screens/CameraCheckScreen').then((m) => ({ default: m.CameraCheckScreen })));
const MicCheckScreen = lazy(() => import('./screens/MicCheckScreen').then((m) => ({ default: m.MicCheckScreen })));
const InstrumentSelectScreen = lazy(() =>
  import('./screens/InstrumentSelectScreen').then((m) => ({ default: m.InstrumentSelectScreen })),
);
const GestureTutorialScreen = lazy(() =>
  import('./screens/GestureTutorialScreen').then((m) => ({ default: m.GestureTutorialScreen })),
);
const CelebrationScreen = lazy(() => import('./screens/CelebrationScreen').then((m) => ({ default: m.CelebrationScreen })));
const MainStageScreen = lazy(() => import('./screens/MainStageScreen').then((m) => ({ default: m.MainStageScreen })));
const DebugScreen = lazy(() => import('./screens/DebugScreen').then((m) => ({ default: m.DebugScreen })));

const isDebugRoute = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

const SCREENS: Record<OnboardingStage, React.ComponentType> = {
  welcome: WelcomeScreen,
  'camera-check': CameraCheckScreen,
  'mic-check': MicCheckScreen,
  'instrument-select': InstrumentSelectScreen,
  'gesture-tutorial': GestureTutorialScreen,
  celebration: CelebrationScreen,
  'main-stage': MainStageScreen,
};

function App() {
  const onboardingStage = useAppStore((state) => state.onboardingStage);
  const Screen = isDebugRoute ? DebugScreen : SCREENS[onboardingStage];

  return (
    <ErrorBoundary subsystem="AIRBAND">
      <Suspense fallback={<CenteredLoading />}>
        <Screen />
      </Suspense>
      <HelpModal />
    </ErrorBoundary>
  );
}

function CenteredLoading() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <LoadingSpinner label="Getting ready…" />
    </main>
  );
}

export default App;
