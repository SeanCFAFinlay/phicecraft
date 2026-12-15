// ============================================================================
// TRANSPORT
//
// The collapsed playback bar: possession, reset, play/pause, time, expand.
// Everything else - the full timeline, speed, step controls, lifecycle,
// diagnostics - lives in the expanded playback sheet, so the rink keeps its
// height on a phone.
//
// Possession (who has the puck, and how many passes so far) sits at the left
// end because it is playback-adjacent information, not an editing control -
// it used to be its own chip floating over the rink, collapsed with the
// workflow chip into `ContextChips`. The lifecycle badge that chip also
// carried on non-phone layouts lives here too, as plain status text. Both are
// dropped from the `inline` variant: that is the compact-landscape row folded
// into the tool dock, which has no width to spare for anything beyond the
// controls that were already there.
//
// It subscribes to the playback store's COARSE snapshot, so it re-renders
// about once per percent of progress rather than 60 times a second.
// ============================================================================

import { useRef, useState } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import { usePlaybackSnapshot } from '@/playback/usePlaybackSnapshot';
import { usePuckActions } from '@/hooks/usePuckActions';
import { useResponsive } from '@/ui/useResponsive';
import { PLAYBACK_SPEEDS } from '@/core/constants';
import { ExpandIcon, PauseIcon, PlayIcon, RepeatIcon, StepBackIcon } from '@/ui/icons';
import type { DrillEvent, Player } from '@/core/types';

function formatClock(progress: number, duration: number): string {
  const seconds = progress * duration;
  return `${seconds.toFixed(1)}s / ${duration.toFixed(1)}s`;
}

function describeEventStep(ev: DrillEvent, idx: number, players: Player[], duration: number): string {
  const from = players.find(p => p.id === ev.fromPlayerId);
  const sec = ((ev.at ?? (idx + 0.5) / Math.max(1, idx + 1)) * duration).toFixed(1);
  if (ev.type === 'pass') {
    const to = players.find(p => p.id === ev.toPlayerId);
    return `Step ${idx + 1}: #${from?.number ?? '?'} passes to #${to?.number ?? '?'} at ${sec}s`;
  }
  if (ev.type === 'shot') {
    return `Step ${idx + 1}: #${from?.number ?? '?'} shoots at ${sec}s`;
  }
  if (ev.type === 'dump') {
    return `Step ${idx + 1}: #${from?.number ?? '?'} dumps puck at ${sec}s`;
  }
  return `Step ${idx + 1}: #${from?.number ?? '?'} recovers puck at ${sec}s`;
}

/**
 * `inline` folds the transport into the tool dock. On a landscape phone a
 * separate 44px row is the difference between a usable rink and a strip, and
 * Play is already in the dock - so the two rows become one.
 *
 * `showExpand` hides the button that opens the full Playback sheet. Preview
 * already surfaces speed and validation inline, so it renders the transport
 * without a second door into the same controls.
 */
export function Transport({
  inline = false,
  showExpand = true,
}: {
  inline?: boolean;
  showExpand?: boolean;
}) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { playback } = useEditorRuntime();
  const snapshot = usePlaybackSnapshot(playback);
  const { isCompactLandscape, isPhone } = useResponsive();
  const { carrier, passesUsed } = usePuckActions();

  const isPlaying = state.playback.isPlaying;
  const isLooping = state.playback.loop;
  const progress = snapshot.progressPercent / 100;
  const trackRef = useRef<HTMLDivElement>(null);
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);
  const showInteractiveMarkers = !inline && !isPhone && state.ui.mode === 'build' && state.drill.events.length > 0;

  const commitMarkerPosition = (eventId: string, clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const raw = (clientX - rect.left) / rect.width;
    const clamped = Math.max(0.04, Math.min(0.94, Number(raw.toFixed(3))));
    commands.setEventTiming(eventId, clamped, false);
    playback.seek(clamped);
  };

  return (
    <div
      className={
        inline
          ? 'flex min-w-0 flex-[2] items-center gap-1.5'
          : 'app-chrome glass-bar safe-x flex flex-shrink-0 items-center gap-2.5 border-t border-slate-400/15 px-3 py-1.5'
      }
      style={inline ? undefined : { minHeight: 'var(--transport-height)' }}
    >
      {/* Compact landscape has no room to spare here: this used to be its
          own chip, and `ContextChips` hid it outright in that layout for the
          same reason - it would eat the progress bar's width. */}
      {!inline && (
        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'possession' })}
          aria-haspopup="dialog"
          className="touch-target flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold hover:bg-white/[0.08] transition-colors"
        >
          {/* /45 measured 4.32:1 against this row's background - just under
              the 4.5:1 axe requires; /60 clears it with room to spare. */}
          <span className="text-white/60">Puck</span>
          <span className={carrier ? 'text-app-gold' : 'text-white/40'}>
            {carrier ? `#${carrier.number}` : 'loose'}
          </span>
          {/* Same contrast fix as the "Puck" label above. */}
          {passesUsed > 0 && (
            <span className="text-white/60">· {passesUsed} pass{passesUsed === 1 ? '' : 'es'}</span>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={commands.resetPlayback}
        aria-label="Reset playback to the start"
        className="touch-target flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[15px] text-app-text hover:bg-white/[0.08] hover:text-white transition-colors"
      >
        <StepBackIcon size={16} />
      </button>

      {!inline && (
        <button
          type="button"
          onClick={commands.togglePlaybackLoop}
          aria-pressed={isLooping}
          aria-label={isLooping ? 'Loop playback on' : 'Loop playback off'}
          title={isLooping ? 'Looping continuously (L to disable)' : 'Repeat drill on a loop (L)'}
          className={`touch-target flex shrink-0 items-center justify-center gap-1 rounded-lg border px-2 text-[12px] font-bold transition-all ${
            isLooping
              ? 'border-sky-400/50 bg-sky-400/20 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
              : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
          }`}
        >
          <RepeatIcon size={15} />
          <span className="hidden sm:inline">
            {isLooping && isPlaying && snapshot.loopCount > 1 ? `Rep ${snapshot.loopCount}` : 'Loop'}
          </span>
        </button>
      )}

      {/* In Build the dock's Play, right below, is the one play button. A
          second round Play beside the timeline did exactly the same thing. */}
      {!inline && state.ui.mode !== 'build' && (
        <button
          type="button"
          onClick={() => (isPlaying ? commands.stopPlayback() : commands.requestPlaybackStart())}
          aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
          className={`touch-target flex items-center justify-center rounded-full border-2 text-[17px] shadow-sm transition-all ${
            isPlaying
              ? 'border-red-500 bg-red-600 text-white'
              : 'border-transparent bg-app-cyan text-[#03121c] hover:brightness-110'
          }`}
        >
          {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        </button>
      )}

      {/*
        Progress: a labelled bar, plus interactive scrubbing slider.
        The range input is a SIBLING of the `progressbar` div, not a
        descendant of it - axe's `nested-interactive` rule (and ARIA itself)
        forbids a focusable descendant inside `role="progressbar"`. Both
        elements are absolutely overlaid in the same box via `relative`/
        `absolute inset-0` so they still occupy one visual control.
      */}
      <div ref={trackRef} className="relative min-w-0 flex-1 flex items-center group py-2">
        <div
          className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-inset ring-white/[0.06] transition-all group-hover:h-2.5 pointer-events-none"
          role="progressbar"
          aria-label="Playback position"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={snapshot.progressPercent}
          aria-valuetext={formatClock(progress, snapshot.durationSeconds)}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.55)]"
            style={{ width: `${snapshot.progressPercent}%` }}
          />
          {!showInteractiveMarkers &&
            state.drill.events.map((ev, idx) => {
              const pct = Math.max(2, Math.min(98, (ev.at ?? (idx + 0.5) / Math.max(1, state.drill.events.length)) * 100));
              const dotColor =
                ev.type === 'shot'
                  ? 'bg-orange-400'
                  : ev.type === 'pickup'
                    ? 'bg-emerald-400'
                    : 'bg-amber-300';
              return (
                <span
                  key={ev.id}
                  aria-hidden="true"
                  className={`absolute top-1/2 h-2.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ${dotColor} opacity-85`}
                  style={{ left: `${pct}%` }}
                />
              );
            })}
        </div>
        <input
          type="range"
          min="0"
          max="1000"
          value={Math.round(progress * 1000)}
          aria-label="Scrub playback timeline"
          onChange={event => playback.seek(Number(event.currentTarget.value) / 1000)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {showInteractiveMarkers &&
          state.drill.events.map((ev, idx) => {
            const eventAt = ev.at ?? (idx + 0.5) / Math.max(1, state.drill.events.length);
            const pct = Math.max(3, Math.min(97, eventAt * 100));
            const isSelected = state.selection.selectedEventId === ev.id;
            const isDragging = draggingEventId === ev.id;
            const ringColor =
              ev.type === 'shot'
                ? 'border-orange-400'
                : ev.type === 'pickup'
                  ? 'border-emerald-400'
                  : 'border-amber-300';
            const label = describeEventStep(ev, idx, state.drill.players, snapshot.durationSeconds);

            return (
              <button
                key={ev.id}
                type="button"
                aria-label={`${label}. Drag or use arrow keys to adjust timing.`}
                title={`${label} · Drag to retime`}
                onPointerDown={e => {
                  e.stopPropagation();
                  if (isPlaying) commands.stopPlayback();
                  commands.selectEvent(ev.id);
                  playback.seek(eventAt);
                  setDraggingEventId(ev.id);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    /* fallback when pointer capture unavailable */
                  }
                }}
                onPointerMove={e => {
                  if (draggingEventId !== ev.id) return;
                  e.stopPropagation();
                  commitMarkerPosition(ev.id, e.clientX);
                }}
                onPointerUp={e => {
                  if (draggingEventId !== ev.id) return;
                  e.stopPropagation();
                  setDraggingEventId(null);
                  try {
                    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    /* ignore */
                  }
                }}
                onPointerCancel={() => setDraggingEventId(null)}
                onKeyDown={e => {
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    const delta = e.key === 'ArrowRight' ? 0.02 : -0.02;
                    const nextAt = Math.max(0.04, Math.min(0.94, Number((eventAt + delta).toFixed(3))));
                    commands.setEventTiming(ev.id, nextAt, false);
                    playback.seek(nextAt);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    commands.openEventInspector(ev.id);
                  }
                }}
                className={`absolute top-1/2 z-10 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border-2 bg-[#07101c] font-mono text-[10px] font-extrabold text-slate-50 shadow-[0_2px_8px_rgba(0,0,0,0.65)] transition-transform hover:scale-125 focus-visible:scale-125 ${ringColor} ${
                  isSelected || isDragging ? 'scale-125 ring-2 ring-sky-400/70' : ''
                }`}
                style={{ left: `${pct}%` }}
              >
                {idx + 1}
              </button>
            );
          })}
      </div>

      <span className="shrink-0 font-mono text-[12px] font-semibold tabular-nums text-slate-300/85">
        {isCompactLandscape
          ? `${(progress * snapshot.durationSeconds).toFixed(1)}s`
          : formatClock(progress, snapshot.durationSeconds)}
      </span>

      {/* Quick Playback Speed Selector Pills on Desktop / Tablet (in Build mode where SpeedControl is not stacked) */}
      {!inline && !isPhone && state.ui.mode === 'build' && (
        <div
          role="radiogroup"
          aria-label="Playback speed"
          className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-black/30 p-0.5 shrink-0"
        >
          {PLAYBACK_SPEEDS.map(speed => (
            <button
              key={speed}
              type="button"
              role="radio"
              aria-checked={state.playback.speed === speed}
              onClick={() => commands.setPlaybackSpeed(speed)}
              title={`${speed}x tempo`}
              className={`flex h-6 min-w-0 items-center justify-center rounded px-1.5 text-[10.5px] font-bold transition-all ${
                state.playback.speed === speed
                  ? 'bg-white/[0.14] text-white'
                  : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {speed}×
            </button>
          ))}
        </div>
      )}

      {showExpand && (
        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'playback' })}
          aria-label="Expand playback controls"
          aria-haspopup="dialog"
          className="touch-target flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[14px] text-app-text hover:bg-white/[0.08]"
        >
          <ExpandIcon size={16} />
        </button>
      )}
    </div>
  );
}
