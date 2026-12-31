import { useState } from 'react';
import { loadDrillVideos, normaliseVideoUrl, setDrillVideo, videoSiteName } from '@/domain/practice/drillVideos';

/** Pin a video to a drill, watch it, or take it off again. */
export function DrillVideoLink({ drillId }: { drillId: string }) {
  const [url, setUrl] = useState<string | null>(() => loadDrillVideos()[drillId] ?? null);
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');

  const store = (next: string | null) => {
    if (!setDrillVideo(drillId, next)) {
      setMessage('Could not be saved on this device.');
      return;
    }
    setUrl(next);
    setDraft('');
    setMessage(next ? 'Video saved with this drill.' : 'Video link taken off.');
  };

  return (
    <div className="space-y-2 px-3 pb-2">
      {url ? (
        <div className="flex flex-wrap gap-2">
          <a href={url} target="_blank" rel="noopener noreferrer" className="ui-btn ui-btn-primary touch-target">
            Watch on {videoSiteName(url)}
          </a>
          <button type="button" className="ui-btn touch-target" onClick={() => store(null)}>
            Take link off
          </button>
        </div>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={event => {
            event.preventDefault();
            const next = normaliseVideoUrl(draft);
            if (next) store(next);
            else setMessage('That does not look like a web link. Copy it from YouTube and paste it here.');
          }}
        >
          <input
            aria-label="Video link"
            inputMode="url"
            className="ui-input min-w-0 flex-1"
            placeholder="Paste a YouTube link"
            value={draft}
            onChange={event => setDraft(event.target.value)}
          />
          <button type="submit" className="ui-btn touch-target">
            Save
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="ui-hint">
          {message}
        </p>
      )}
    </div>
  );
}
