import { useState } from 'react';
import { useAppStore } from '../state/appStore';
import { ArrangementBuilder } from '../components/loopPlayer/ArrangementBuilder';
import { CameraPractice } from '../components/loopPlayer/CameraPractice';
import { ChordTools } from '../components/loopPlayer/ChordTools';
import { JustSing } from '../components/loopPlayer/JustSing';
import { LearnMode } from '../components/loopPlayer/LearnMode';
import { LibraryPanel } from '../components/loopPlayer/LibraryPanel';
import { LoopBrowser } from '../components/loopPlayer/LoopBrowser';
import { NowPlayingBar } from '../components/loopPlayer/NowPlayingBar';
import { PlayerControls } from '../components/loopPlayer/PlayerControls';
import { GuitarStringsVisualizer, StrumVisualizer } from '../components/loopPlayer/Visualizers';
import { useLoopPlayerController } from '../components/loopPlayer/useLoopPlayerController';
import { HelpButton } from '../components/HelpButton';
import type { GuitarLoop } from '../loops/types';

type Tab = 'browse' | 'player' | 'arrangement' | 'learn' | 'just-sing';

const TABS: { key: Tab; label: string }[] = [
  { key: 'browse', label: '🔍 Browse' },
  { key: 'player', label: '🎸 Player' },
  { key: 'arrangement', label: '🗂 Arrangement' },
  { key: 'learn', label: '🎓 Learn' },
  { key: 'just-sing', label: '🎤 Just Sing' },
];

export function LoopPlayerScreen() {
  const setOnboardingStage = useAppStore((state) => state.setOnboardingStage);
  const controller = useLoopPlayerController();
  const [tab, setTab] = useState<Tab>('browse');
  const [showCameraPractice, setShowCameraPractice] = useState(false);
  const [playerExpanded, setPlayerExpanded] = useState(true);

  function handleSelect(loop: GuitarLoop) {
    void controller.loadAndPlay(loop.id);
    setTab('player');
  }
  function handlePreview(loop: GuitarLoop) {
    void controller.previewLoop(loop.id);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-airband-bg text-airband-text">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <button
          type="button"
          onClick={() => setOnboardingStage('main-stage')}
          className="text-sm font-semibold text-airband-text-muted hover:text-airband-text"
        >
          ← Back
        </button>
        <h1 className="text-lg font-extrabold">Acoustic Guitar Loop Library</h1>
        <HelpButton topicId="index" />
      </header>

      <nav className="flex gap-1 overflow-x-auto border-b border-white/10 px-4 py-2" role="tablist" aria-label="Loop player sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
              tab === t.key ? 'bg-airband-primary text-airband-primary-ink' : 'text-airband-text-muted hover:text-airband-text'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto p-4">
        {tab === 'browse' && <LoopBrowser onSelect={handleSelect} onPreview={handlePreview} />}

        {tab === 'player' && (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <section className="rounded-airband-xl bg-airband-surface p-4">
              <PlayerControls controller={controller} />
            </section>
            {controller.currentLoop && (
              <section className="flex flex-col gap-4 rounded-airband-xl bg-airband-surface p-4">
                <StrumVisualizer loop={controller.currentLoop} />
                <GuitarStringsVisualizer />
              </section>
            )}
            <section className="rounded-airband-xl bg-airband-surface p-4">
              <ChordTools controller={controller} />
            </section>
            <section className="rounded-airband-xl bg-airband-surface p-4">
              <LibraryPanel controller={controller} />
            </section>
          </div>
        )}

        {tab === 'arrangement' && (
          <div className="mx-auto max-w-3xl rounded-airband-xl bg-airband-surface p-4">
            <ArrangementBuilder />
          </div>
        )}

        {tab === 'learn' && (
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            <section className="rounded-airband-xl bg-airband-surface p-4">
              <LearnMode controller={controller} onOpenCameraPractice={() => setShowCameraPractice(true)} />
            </section>
            {showCameraPractice && (
              <section className="rounded-airband-xl bg-airband-surface p-4">
                <CameraPractice controller={controller} />
              </section>
            )}
          </div>
        )}

        {tab === 'just-sing' && (
          <div className="mx-auto max-w-2xl rounded-airband-xl bg-airband-surface p-4">
            <JustSing controller={controller} />
          </div>
        )}
      </main>

      {playerExpanded ? (
        <NowPlayingBar controller={controller} expanded onToggleExpanded={() => setPlayerExpanded(false)} />
      ) : (
        controller.currentLoop && (
          <button
            type="button"
            onClick={() => setPlayerExpanded(true)}
            className="sticky bottom-4 mx-auto mb-2 flex items-center gap-2 rounded-full bg-airband-surface-raised px-4 py-2 text-sm shadow-lg"
          >
            🎸 {controller.currentLoop.name} · {controller.store.playbackState === 'playing' ? '▶' : '⏸'}
          </button>
        )
      )}
    </div>
  );
}
