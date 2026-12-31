// ============================================================================
// SHARE SHEET
//
// Everything a coach does to get a play off this device, in one place that
// works with a thumb: send it as a link, save it as a video, print it.
// ============================================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { useAppServices, useAppState, useCommands } from '@/hooks/useAppState';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import { buildDrillStory } from '@/features/coaching/drillStory';
import { printPlayerCards } from '@/features/coaching/printPlayerCards';
import { MAX_SHARE_URL_LENGTH, buildShareUrl, copyText, shareUrl } from './shareLink';
import { canExportVideo, recordDrillVideo, shareOrDownloadVideo, type VideoResult } from './exportVideo';
import { isBoard3DReadyForVideo, recordBoard3DVideo } from './exportVideo3D';
import { exportTeamSyncBundle, extractTeamSyncBundle, restoreTeamExtras } from './teamSync';

const primary = 'ui-btn ui-btn-primary touch-target';
const secondary = 'ui-btn touch-target';
const section = 'ui-card space-y-2.5 p-3.5';

function appBaseUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { repository } = useAppServices();
  const { playback } = useEditorRuntime();
  const drill = state.drill;
  const title = drill.name || 'Hockey play';
  const story = useMemo(() => buildDrillStory(drill), [drill]);

  const [link, setLink] = useState<string | null>(null);
  const [linkStatus, setLinkStatus] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<string>('');
  const [videoMode, setVideoMode] = useState<'2d' | '3d'>('2d');
  const hasLive3D = isBoard3DReadyForVideo();
  const playerViewLink = useMemo(() => {
    if (!link) return null;
    return link.includes('#') ? link.replace('#', '?player=1#') : `${link}?player=1`;
  }, [link]);
  useEffect(() => {
    let live = true;
    void buildShareUrl(drill, appBaseUrl()).then(url => {
      if (live) setLink(url);
    });
    return () => {
      live = false;
    };
  }, [drill]);
  const tooLong = (link?.length ?? 0) > MAX_SHARE_URL_LENGTH;

  const [speed, setSpeed] = useState<1 | 0.5>(1);
  const [progress, setProgress] = useState<number | null>(null);
  const [video, setVideo] = useState<VideoResult | null>(null);
  const [videoStatus, setVideoStatus] = useState('');
  const abort = useRef<AbortController | null>(null);
  const videoUrl = useMemo(() => (video ? URL.createObjectURL(video.blob) : null), [video]);
  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);
  useEffect(() => () => abort.current?.abort(), []);
  const videoSupported = useMemo(() => canExportVideo(), []);

  const makeVideo = async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setVideo(null);
    setVideoStatus('');
    setProgress(0);
    const result =
      videoMode === '3d' && isBoard3DReadyForVideo()
        ? await recordBoard3DVideo(drill, playback, { speed, onProgress: setProgress, signal: controller.signal })
        : await recordDrillVideo(drill, { speed, onProgress: setProgress, signal: controller.signal });
    setProgress(null);
    if (controller.signal.aborted) return;
    if (!result) {
      setVideoStatus('This browser could not record the video.');
      return;
    }
    setVideo(result);
    setVideoStatus(`Ready: ${result.filename} (${(result.blob.size / 1_000_000).toFixed(1)} MB)`);
  };

  return (
    <Sheet open title="Share this play" description="Send it, save it as a video, or print it" onClose={onClose}>
      <div className="space-y-3 px-3 pb-6">
        <section className={section} aria-labelledby="share-link-heading">
          <h3 id="share-link-heading" className="ui-title">
            Send a link
          </h3>
          <p className="ui-hint">
            The play travels inside the link - nothing is uploaded. Whoever opens it gets their own copy to watch or edit.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={primary}
              disabled={!link || tooLong}
              onClick={async () => {
                if (!link) return;
                const outcome = await shareUrl(link, title);
                setLinkStatus(
                  outcome === 'shared' ? 'Shared.' : outcome === 'copied' ? 'Link copied - paste it in a text or the team chat.' : outcome === 'cancelled' ? '' : 'Could not share. Copy the link below.'
                );
              }}
            >
              Share link
            </button>
            <button
              type="button"
              className={secondary}
              disabled={!link || tooLong}
              onClick={async () => {
                if (!link) return;
                setLinkStatus((await copyText(link)) ? 'Link copied.' : 'Select the link below and copy it.');
              }}
            >
              Copy link
            </button>
          </div>
          <input
            aria-label="Play link"
            readOnly
            value={link ?? 'Making the link…'}
            onFocus={event => event.currentTarget.select()}
            className="w-full truncate rounded-xl border border-app-border bg-slate-900 px-3 py-2 font-mono text-[12px] text-white/70"
          />
          {tooLong && (
            <p className="text-[12px] font-bold text-amber-300">
              This play is too big for a link. Use Export play data from the menu and send the file instead.
            </p>
          )}
          <p role="status" className="min-h-[1em] text-[12.5px] font-bold text-emerald-300">
            {linkStatus}
          </p>
        </section>

        <section className={section} aria-labelledby="share-video-heading">
          <h3 id="share-video-heading" className="ui-title">
            Save as a video
          </h3>
          <p className="ui-hint">
            The whole play on the full rink, with the numbered steps written along the bottom - ready for the team chat
            or to show on a phone at the bench.
          </p>
          {videoSupported ? (
            <>
              <div role="radiogroup" aria-label="Video style" className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={videoMode === '2d'}
                  onClick={() => setVideoMode('2d')}
                  className="ui-chip touch-target min-h-[44px] rounded-xl"
                >
                  2D Diagram
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={videoMode === '3d'}
                  disabled={!hasLive3D}
                  onClick={() => setVideoMode('3d')}
                  title={hasLive3D ? 'Record live 3D broadcast arena view' : 'Switch to 3D view first to record 3D video'}
                  className="ui-chip touch-target min-h-[44px] rounded-xl disabled:opacity-45"
                >
                  {hasLive3D ? '3D Broadcast' : '3D (open 3D first)'}
                </button>
              </div>
              <div role="radiogroup" aria-label="Video speed" className="grid grid-cols-2 gap-2">
                {([1, 0.5] as const).map(value => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={speed === value}
                    onClick={() => setSpeed(value)}
                    className="ui-chip touch-target min-h-[44px] rounded-xl"
                  >
                    {value === 1 ? 'Game speed' : 'Slow motion (½×)'}
                  </button>
                ))}
              </div>
              {progress === null ? (
                <button type="button" className={`${primary} w-full`} onClick={() => void makeVideo()}>
                  {video ? 'Make it again' : 'Make video'}
                </button>
              ) : (
                <div className="space-y-2">
                  <div
                    role="progressbar"
                    aria-label="Making the video"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress * 100)}
                    className="h-3 overflow-hidden rounded-full bg-white/10"
                  >
                    <div className="h-full bg-app-cyan transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-white/60">
                    <span>Recording the play in real time… {Math.round(progress * 100)}%</span>
                    <button type="button" className="font-bold text-white/80 underline" onClick={() => abort.current?.abort()}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {video && videoUrl && (
                <div className="space-y-2">
                  <video
                    src={videoUrl}
                    controls
                    playsInline
                    muted
                    aria-label="Video preview"
                    className="w-full rounded-xl border border-app-border bg-black"
                  />
                  <button
                    type="button"
                    className={`${primary} w-full`}
                    onClick={async () => {
                      const outcome = await shareOrDownloadVideo(video, title);
                      if (outcome === 'failed') setVideoStatus('Could not save the video.');
                      if (outcome === 'downloaded') setVideoStatus(`Saved ${video.filename} to your downloads.`);
                    }}
                  >
                    Save or send video
                  </button>
                </div>
              )}
              <p role="status" className="min-h-[1em] text-[12.5px] font-bold text-emerald-300">
                {videoStatus}
              </p>
            </>
          ) : (
            <p className="text-[12.5px] font-bold text-amber-300">This browser cannot record video. Try Chrome or Safari.</p>
          )}
        </section>

        <section className={section} aria-labelledby="share-player-view-heading">
          <h3 id="share-player-view-heading" className="ui-title">
            Player View (by position)
          </h3>
          <p className="ui-hint">
            Players pick their jersey or position and see only their starting spot, steps, and shift animation.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={secondary}
              onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'player-view' })}
            >
              Open Player View
            </button>
            <button
              type="button"
              className={secondary}
              disabled={!playerViewLink || tooLong}
              onClick={async () => {
                if (!playerViewLink) return;
                setLinkStatus((await copyText(playerViewLink)) ? 'Player View link copied.' : 'Could not copy link.');
              }}
            >
              Copy player link
            </button>
          </div>
        </section>

        <section className={section} aria-labelledby="share-sync-heading">
          <h3 id="share-sync-heading" className="ui-title">
            Team sync across devices
          </h3>
          <p className="ui-hint">
            Move your plays, practices, teams, lineups and drill history to another device in one file. Opening it adds to
            what is already there.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={secondary}
              onClick={async () => {
                const res = await exportTeamSyncBundle(repository);
                setSyncStatus(res.message);
              }}
            >
              Export team bundle
            </button>
            <label className={`${secondary} cursor-pointer justify-center`}>
              Import bundle
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="Import team sync bundle"
                onChange={async event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  const text = await file.text();
                  const extracted = extractTeamSyncBundle(text);
                  if (extracted.bundle) {
                    const { restored, failed } = await restoreTeamExtras(extracted.bundle, repository);
                    const summary = [
                      restored.length > 0 ? `Added ${restored.join(', ')}.` : 'Practices and teams were already up to date.',
                      failed.length > 0 ? `Could not add ${failed.join(', ')}.` : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    setSyncStatus(summary);
                    commands.guide(summary);
                  }
                  if (extracted.hasDrills) await commands.prepareImport(extracted.drillsJsonText);
                }}
              />
            </label>
          </div>
          {syncStatus && (
            <p role="status" className="text-[12.5px] font-bold text-emerald-300">
              {syncStatus}
            </p>
          )}
        </section>

        <section className={section} aria-labelledby="share-print-heading">
          <h3 id="share-print-heading" className="ui-title">
            Print
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={secondary} onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'print-preview' })}>
              Drill sheet
            </button>
            <button type="button" className={secondary} onClick={() => printPlayerCards(drill, story)}>
              Player cards
            </button>
          </div>
        </section>
      </div>
    </Sheet>
  );
}
