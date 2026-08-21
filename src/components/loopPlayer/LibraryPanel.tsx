import { useState } from 'react';
import { getLoopById } from '../../loops';
import { usePlayerStore } from '../../state/playerStore';
import type { useLoopPlayerController } from './useLoopPlayerController';

type Controller = ReturnType<typeof useLoopPlayerController>;
type Tab = 'queue' | 'favorites' | 'recent' | 'playlists';

export function LibraryPanel({ controller }: { controller: Controller }) {
  const [tab, setTab] = useState<Tab>('queue');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1.5" role="tablist" aria-label="Library views">
        {(
          [
            ['queue', 'Queue'],
            ['favorites', '⭐ Favorites'],
            ['recent', 'Recent'],
            ['playlists', 'Playlists'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              tab === key ? 'bg-airband-primary text-airband-primary-ink' : 'bg-airband-surface-raised text-airband-text-muted hover:text-airband-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'queue' && <QueueTab controller={controller} />}
      {tab === 'favorites' && <FavoritesTab controller={controller} />}
      {tab === 'recent' && <RecentTab controller={controller} />}
      {tab === 'playlists' && <PlaylistsTab controller={controller} />}
    </div>
  );
}

function QueueTab({ controller }: { controller: Controller }) {
  const queue = usePlayerStore((s) => s.queue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);

  if (queue.length === 0) return <EmptyState text="Your queue is empty. Add loops from the library with the + button." />;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => controller.playQueueFromStart()}
          className="rounded-airband-lg bg-airband-primary px-3 py-1.5 text-sm font-bold text-airband-primary-ink"
        >
          ▶ Play queue
        </button>
        <button type="button" onClick={clearQueue} className="text-xs text-airband-text-muted hover:text-airband-danger">
          Clear
        </button>
      </div>
      <ol className="flex flex-col gap-1">
        {queue.map((id, index) => {
          const loop = getLoopById(id);
          if (!loop) return null;
          return (
            <li key={`${id}-${index}`} className="flex items-center justify-between rounded-airband-lg bg-airband-surface-raised px-3 py-2 text-sm">
              <button type="button" onClick={() => controller.loadAndPlay(id)} className="text-left text-airband-text hover:text-airband-primary">
                {index + 1}. {loop.name}
              </button>
              <button type="button" onClick={() => removeFromQueue(index)} aria-label={`Remove ${loop.name} from queue`} className="text-airband-text-muted hover:text-airband-danger">
                ✕
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function FavoritesTab({ controller }: { controller: Controller }) {
  const favorites = usePlayerStore((s) => s.favorites);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const setQueue = usePlayerStore((s) => s.setQueue);

  if (favorites.length === 0) return <EmptyState text="Tap ☆ on any loop card to save it here." />;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => {
          setQueue(favorites);
          void controller.loadAndPlay(favorites[0]);
        }}
        className="self-start rounded-airband-lg bg-airband-primary px-3 py-1.5 text-sm font-bold text-airband-primary-ink"
      >
        ▶ Play all favorites
      </button>
      <LoopList ids={favorites} controller={controller} onRemove={toggleFavorite} removeLabel="Remove from favorites" />
    </div>
  );
}

function RecentTab({ controller }: { controller: Controller }) {
  const recents = usePlayerStore((s) => s.recents);
  if (recents.length === 0) return <EmptyState text="Loops you play will show up here." />;
  return <LoopList ids={recents} controller={controller} />;
}

function PlaylistsTab({ controller }: { controller: Controller }) {
  const playlists = usePlayerStore((s) => s.playlists);
  const createPlaylist = usePlayerStore((s) => s.createPlaylist);
  const deletePlaylist = usePlayerStore((s) => s.deletePlaylist);
  const removeFromPlaylist = usePlayerStore((s) => s.removeFromPlaylist);
  const [name, setName] = useState('');
  const [openPlaylist, setOpenPlaylist] = useState<string | null>(null);

  const names = Object.keys(playlists);

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) {
            createPlaylist(name.trim());
            setName('');
          }
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name…"
          aria-label="New playlist name"
          className="flex-1 rounded-airband-lg border border-white/10 bg-airband-surface-raised px-3 py-1.5 text-sm text-airband-text"
        />
        <button type="submit" className="rounded-airband-lg bg-airband-surface-raised px-3 py-1.5 text-sm font-semibold text-airband-text hover:bg-white/10">
          Create
        </button>
      </form>

      {names.length === 0 && <EmptyState text='Try "Songs I Practice", "Easy Guitar", or "Performance".' />}

      {names.map((playlistName) => (
        <div key={playlistName} className="rounded-airband-lg bg-airband-surface-raised p-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setOpenPlaylist(openPlaylist === playlistName ? null : playlistName)}
              className="text-left font-semibold text-airband-text"
            >
              {playlistName} <span className="text-airband-text-muted">({playlists[playlistName].length})</span>
            </button>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  const ids = playlists[playlistName];
                  if (ids.length > 0) void controller.loadAndPlay(ids[0]);
                }}
                className="font-semibold text-airband-accent hover:underline"
              >
                ▶ Play
              </button>
              <button type="button" onClick={() => deletePlaylist(playlistName)} className="text-airband-text-muted hover:text-airband-danger">
                Delete
              </button>
            </div>
          </div>
          {openPlaylist === playlistName && (
            <div className="mt-2">
              <LoopList
                ids={playlists[playlistName]}
                controller={controller}
                onRemove={(id) => removeFromPlaylist(playlistName, id)}
                removeLabel="Remove from playlist"
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function LoopList({ ids, controller, onRemove, removeLabel }: { ids: string[]; controller: Controller; onRemove?: (id: string) => void; removeLabel?: string }) {
  return (
    <ul className="flex flex-col gap-1">
      {ids.map((id) => {
        const loop = getLoopById(id);
        if (!loop) return null;
        return (
          <li key={id} className="flex items-center justify-between rounded-airband-lg bg-airband-surface-raised px-3 py-2 text-sm">
            <button type="button" onClick={() => controller.loadAndPlay(id)} className="text-left text-airband-text hover:text-airband-primary">
              🎸 {loop.name}
            </button>
            {onRemove && (
              <button type="button" onClick={() => onRemove(id)} aria-label={`${removeLabel} ${loop.name}`} className="text-airband-text-muted hover:text-airband-danger">
                ✕
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="rounded-airband-lg bg-airband-surface-raised p-4 text-sm text-airband-text-muted">{text}</p>;
}
