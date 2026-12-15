// ============================================================================
// EXPANDED PLAYBACK SHEET
//
// The full timeline, speed, step controls, lifecycle and validation. All of it
// is here rather than in a permanent 72px bar, so a landscape phone keeps its
// rink height.
// ============================================================================

import { Sheet } from '../a11y/Sheet';
import { SheetItem, SheetSection } from './QuickSheets';
import { Timeline } from '../Timeline';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import { usePlaybackSnapshot } from '@/playback/usePlaybackSnapshot';
import { useDrillValidation } from '@/editor/useDrillValidation';
import { SpeedControl } from '../shell/SpeedControl';
import { isReviewComplete } from '@/commands';
import { PauseIcon, PlayIcon, RepeatIcon, StepBackIcon, StepForwardIcon } from '@/ui/icons';

const LOOP_PAUSE_OPTIONS = [
  { ms: 0, label: 'Seamless (0s)' },
  { ms: 500, label: 'Quick beat (0.5s)' },
  { ms: 1200, label: 'Coach pause (1.2s)' },
] as const;

export function PlaybackSheet() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { playback } = useEditorRuntime();
  const snapshot = usePlaybackSnapshot(playback);
  const issues = useDrillValidation();

  const open = state.ui.openSheet === 'playback';
  const close = () => dispatch({ type: 'CLOSE_SHEET' });

  const blocking = issues.filter(issue => issue.severity === 'error');
  const progress = snapshot.progressPercent / 100;

  return (
    <Sheet open={open} title="Playback" onClose={close}>
      <SheetSection title="Timeline">
        <div className="px-3 pb-2">
          <Timeline
            players={state.drill.players}
            activePlayerIds={[...new Set(state.drill.skatePaths.map(path => path.ownerId))]}
            events={state.drill.events}
            progress={progress}
            disabled={state.playback.isPlaying}
            onSeek={value => playback.seek(value)}
          />
          <div className="mt-2 text-[12px] tabular-nums text-white/60">
            {(progress * snapshot.durationSeconds).toFixed(2)}s of {snapshot.durationSeconds.toFixed(2)}s
          </div>
        </div>
      </SheetSection>

      <SheetSection title="Controls">
        <div className="flex gap-2 px-3 pb-2">
          <button
            type="button"
            onClick={commands.resetPlayback}
            aria-label="⏮ Reset"
            className="ui-btn touch-target flex-1"
          >
            <StepBackIcon size={14} />
            Reset
          </button>
          <button
            type="button"
            onClick={() =>
              state.playback.isPlaying ? commands.stopPlayback() : commands.requestPlaybackStart()
            }
            aria-label={state.playback.isPlaying ? '❚❚ Pause' : '▶ Play'}
            className="ui-btn ui-btn-primary touch-target flex-1"
          >
            {state.playback.isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            {state.playback.isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={commands.stepPlayback}
            aria-label="⏭ Step"
            className="ui-btn touch-target flex-1"
          >
            <StepForwardIcon size={14} />
            Step
          </button>
        </div>
      </SheetSection>

      <SheetSection title="Speed">
        <div className="px-3 pb-2">
          <SpeedControl />
        </div>
      </SheetSection>

      <SheetSection title="Repeat / Loop">
        <div className="space-y-2.5 px-3 pb-2">
          <button
            type="button"
            onClick={commands.togglePlaybackLoop}
            aria-pressed={state.playback.loop}
            className={`ui-btn touch-target w-full justify-between px-3.5 ${
              state.playback.loop
                ? 'border-sky-400/50 bg-sky-400/20 text-sky-100'
                : ''
            }`}
          >
            <span className="flex items-center gap-2 font-semibold">
              <RepeatIcon size={15} />
              Loop drill continuously
            </span>
            <span className="font-mono text-[12px] font-bold">
              {state.playback.loop
                ? state.playback.isPlaying && snapshot.loopCount > 1
                  ? `ON · Rep ${snapshot.loopCount}`
                  : 'ON'
                : 'OFF'}
            </span>
          </button>

          <div role="radiogroup" aria-label="Pause between loop reps" className="grid grid-cols-3 gap-1.5">
            {LOOP_PAUSE_OPTIONS.map(option => {
              const selected = state.playback.loopPauseMs === option.ms;
              return (
                <button
                  key={option.ms}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => commands.setPlaybackLoopPause(option.ms)}
                  className={`ui-chip touch-target min-h-[40px] rounded-xl text-[12px] ${
                    selected ? 'border-sky-400/50 bg-sky-400/20 text-sky-100' : ''
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </SheetSection>

      <SheetSection title="Status">
        <div className="px-3 pb-2 text-[13px] text-white/70">
          <div>
            Lifecycle: <span className="font-bold text-cyan-200">{state.playback.lifecycle}</span>
          </div>
          <div className="mt-1">
            Review:{' '}
            <span className={isReviewComplete(state) ? 'font-bold text-emerald-300' : 'text-white/50'}>
              {isReviewComplete(state) ? 'complete for this version' : 'not complete for this version'}
            </span>
          </div>
        </div>
      </SheetSection>

      {issues.length > 0 && (
        <SheetSection title={blocking.length > 0 ? `${blocking.length} blocking issue(s)` : 'Notes'}>
          {issues.slice(0, 8).map((issue, index) => (
            <SheetItem
              key={`${issue.message}-${index}`}
              icon={<span className="font-bold" aria-hidden="true">!</span>}
              label={issue.message}
              tone={issue.severity === 'error' ? 'danger' : 'default'}
              onClick={() => {
                if (issue.playerId) commands.openPlayerInspector(issue.playerId);
                else if (issue.eventId) commands.openEventInspector(issue.eventId);
                close();
              }}
            />
          ))}
        </SheetSection>
      )}
    </Sheet>
  );
}
