import { useAppStore } from '../state/appStore';
import { ScreenShell } from '../components/ScreenShell';
import type { Instrument } from '../types';

const OPTIONS: { instrument: Instrument; icon: string; label: string }[] = [
  { instrument: 'guitar', icon: '🎸', label: 'Guitar' },
  { instrument: 'ukulele', icon: '🪕', label: 'Ukulele' },
];

export function InstrumentSelectScreen() {
  const setInstrument = useAppStore((state) => state.setInstrument);
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);

  const choose = (instrument: Instrument) => {
    setInstrument(instrument);
    setOnboardingStage('gesture-tutorial');
  };

  return (
    <ScreenShell helpTopicId="guitar-vs-ukulele">
      <h1 className="text-3xl font-extrabold">Pick an instrument.</h1>
      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
        {OPTIONS.map((option) => (
          <button
            key={option.instrument}
            type="button"
            onClick={() => choose(option.instrument)}
            className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-airband-xl bg-airband-surface
              p-6 text-2xl font-bold shadow-lg transition hover:bg-airband-surface-raised hover:brightness-110
              active:scale-[0.98]"
          >
            <span aria-hidden="true" className="text-6xl">
              {option.icon}
            </span>
            {option.label}
          </button>
        ))}
      </div>
    </ScreenShell>
  );
}
