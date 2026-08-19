import { useAppStore } from '../state/appStore';

interface HelpButtonProps {
  /** The help topic to open directly to, e.g. "how-to-strum" on the guitar screen. */
  topicId?: string;
}

/** Present on every major screen (spec section 24). */
export function HelpButton({ topicId }: HelpButtonProps) {
  const openHelp = useAppStore((state) => state.openHelp);
  return (
    <button
      type="button"
      onClick={() => openHelp(topicId)}
      aria-label="Help"
      className="fixed right-4 top-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-airband-surface-raised
        text-2xl shadow-lg transition hover:brightness-110 active:scale-95"
    >
      <span aria-hidden="true">❓</span>
    </button>
  );
}
