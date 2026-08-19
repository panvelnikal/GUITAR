import { useState } from 'react';
import { useAppStore } from '../state/appStore';
import { getHelpTopic, searchHelp } from '../content/help';

/**
 * Universal Help (spec section 24/43): searchable, contextual, always one
 * click away. Opens pre-focused on a contextual topic when a screen passes
 * a topic id to `openHelp()`.
 */
export function HelpModal() {
  const helpTopicId = useAppStore((state) => state.helpTopicId);
  const closeHelp = useAppStore((state) => state.closeHelp);
  const [query, setQuery] = useState('');

  if (!helpTopicId) return null;

  const contextualTopic = getHelpTopic(helpTopicId);
  const results = searchHelp(query);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AIRBAND Help"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={closeHelp}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-lg flex-col gap-4 overflow-hidden rounded-airband-xl bg-airband-surface p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">❓ Help</h2>
          <button
            type="button"
            onClick={closeHelp}
            aria-label="Close help"
            className="rounded-full p-2 text-2xl leading-none hover:bg-white/10"
          >
            ×
          </button>
        </div>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ask a question, like “Why can't you hear me?”"
          aria-label="Search help"
          className="min-h-12 rounded-airband-lg border-2 border-airband-text-muted/30 bg-airband-bg px-4 text-base
            outline-none focus-visible:border-airband-accent"
        />

        <div className="flex-1 space-y-4 overflow-y-auto">
          {contextualTopic && !query && (
            <HelpEntry topic={contextualTopic} highlighted />
          )}
          {results
            .filter((topic) => topic.id !== contextualTopic?.id || !!query)
            .map((topic) => (
              <HelpEntry key={topic.id} topic={topic} />
            ))}
          {results.length === 0 && (
            <p className="text-airband-text-muted">
              I couldn't find anything for that. Try asking in a different way, or browse the topics above.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function HelpEntry({ topic, highlighted = false }: { topic: ReturnType<typeof getHelpTopic>; highlighted?: boolean }) {
  if (!topic) return null;
  return (
    <div className={`rounded-airband-lg p-3 ${highlighted ? 'bg-airband-primary/10' : ''}`}>
      <h3 className="font-bold">{topic.question}</h3>
      <p className="text-airband-text-muted">{topic.answer}</p>
    </div>
  );
}
