// ============================================================================
// PRACTICE RUNNER
//
// Dedicated live session runner for coaches on the bench or ice.
// Features timestamp-based timer, explicit completion tracking, rotation
// management, session recovery across reloads, and coach observation notes.
// ============================================================================

import { useState, useEffect, useMemo } from 'react';
import type { PracticeSession, PracticeBlock } from '@/domain/practice/types';
import {
  type SessionRunState,
  loadSessionRunState,
  saveSessionRunState,
} from './practiceRunnerStorage';

export type { SessionRunState };

export interface PracticeRunnerProps {
  session: PracticeSession;
  onClose: () => void;
  onOpenDrillOnIce?: (block: PracticeBlock) => void;
}

export function PracticeRunner({ session, onClose, onOpenDrillOnIce }: PracticeRunnerProps) {
  const [runState, setRunState] = useState<SessionRunState>(() => loadSessionRunState(session.id));
  const [nowTimestamp, setNowTimestamp] = useState<number>(Date.now());
  const [observationInput, setObservationInput] = useState<string>('');

  const currentBlockIndex = Math.min(Math.max(0, runState.currentBlockIndex), session.blocks.length - 1);
  const currentBlock: PracticeBlock | undefined = session.blocks[currentBlockIndex];
  const nextBlock: PracticeBlock | undefined = session.blocks[currentBlockIndex + 1];

  // Timer tick interval
  useEffect(() => {
    if (!runState.isRunning) return;
    const interval = setInterval(() => {
      setNowTimestamp(Date.now());
    }, 500);
    return () => clearInterval(interval);
  }, [runState.isRunning]);

  // Persist state on change
  useEffect(() => {
    saveSessionRunState(runState);
  }, [runState]);

  // Sync current observation input when block changes
  useEffect(() => {
    if (currentBlock) {
      setObservationInput(runState.observations[currentBlock.id] || '');
    }
  }, [currentBlock, runState.observations]);

  // Calculate live elapsed seconds
  const liveElapsedSeconds = useMemo(() => {
    if (!runState.isRunning || !runState.timerStartedAtTimestamp) {
      return runState.accumulatedSeconds;
    }
    const delta = Math.max(0, Math.floor((nowTimestamp - runState.timerStartedAtTimestamp) / 1000));
    return runState.accumulatedSeconds + delta;
  }, [runState.isRunning, runState.timerStartedAtTimestamp, runState.accumulatedSeconds, nowTimestamp]);

  const blockDurationSeconds = (currentBlock?.durationMinutes || 10) * 60;
  const remainingSeconds = Math.max(0, blockDurationSeconds - liveElapsedSeconds);
  const isOvertime = liveElapsedSeconds > blockDurationSeconds;
  const overtimeSeconds = isOvertime ? liveElapsedSeconds - blockDurationSeconds : 0;

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleToggleTimer = () => {
    if (runState.isRunning) {
      // Pause
      setRunState(prev => ({
        ...prev,
        isRunning: false,
        accumulatedSeconds: liveElapsedSeconds,
        timerStartedAtTimestamp: null,
      }));
    } else {
      // Start
      const now = Date.now();
      setRunState(prev => ({
        ...prev,
        isRunning: true,
        timerStartedAtTimestamp: now,
      }));
    }
  };

  const handleResetBlockTimer = () => {
    setRunState(prev => ({
      ...prev,
      accumulatedSeconds: 0,
      timerStartedAtTimestamp: prev.isRunning ? Date.now() : null,
    }));
  };

  const handleSaveObservation = (text: string) => {
    setObservationInput(text);
    if (!currentBlock) return;
    setRunState(prev => ({
      ...prev,
      observations: {
        ...prev.observations,
        [currentBlock.id]: text,
      },
    }));
  };

  const advanceToNext = (updatedState: Partial<SessionRunState>) => {
    setRunState(prev => {
      const nextIdx = Math.min(session.blocks.length - 1, prev.currentBlockIndex + 1);
      return {
        ...prev,
        ...updatedState,
        currentBlockIndex: nextIdx,
        accumulatedSeconds: 0,
        timerStartedAtTimestamp: prev.isRunning ? Date.now() : null,
      };
    });
  };

  const handleCompleteBlock = () => {
    if (!currentBlock) return;
    if (runState.completedBlockIds.includes(currentBlock.id)) return; // prevent duplicate completion
    advanceToNext({
      completedBlockIds: [...runState.completedBlockIds, currentBlock.id],
    });
  };

  const handleModifyBlock = () => {
    if (!currentBlock) return;
    if (runState.modifiedBlockIds.includes(currentBlock.id)) return;
    advanceToNext({
      modifiedBlockIds: [...runState.modifiedBlockIds, currentBlock.id],
    });
  };

  const handleSkipBlock = () => {
    if (!currentBlock) return;
    if (runState.skippedBlockIds.includes(currentBlock.id)) return;
    advanceToNext({
      skippedBlockIds: [...runState.skippedBlockIds, currentBlock.id],
    });
  };

  return (
    <div className="fixed inset-0 z-[150] flex flex-col bg-app-bg text-app-text safe-top safe-bottom">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-3 border-b border-app-border bg-app-surface px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[12px] font-semibold text-emerald-300">
            Practice running
          </span>
          <h2 className="ui-title truncate text-[16px]">{session.title}</h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="ui-btn touch-target"
        >
          Exit
        </button>
      </header>

      {/* Main Runner Body */}
      <div className="flex-1 overflow-y-auto p-4 max-w-4xl mx-auto w-full flex flex-col gap-4">
        {/* Large Prominent Timer Display */}
        <div className="ui-card p-6 text-center">
          <div className="ui-label mb-1 text-[12px]">
            {isOvertime ? 'Over time' : 'Time left in this drill'}
          </div>

          <div
            className={`font-mono text-[64px] font-bold leading-none tracking-tight sm:text-[84px] ${
              isOvertime ? 'text-amber-400 animate-pulse' : 'text-app-cyan'
            }`}
          >
            {isOvertime ? `+${formatTime(overtimeSeconds)}` : formatTime(remainingSeconds)}
          </div>

          <div className="ui-hint mt-2 text-[13px]">
            Elapsed {formatTime(liveElapsedSeconds)} of {formatTime(blockDurationSeconds)}
          </div>

          {/* Large Touch Transport Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleTimer}
              className={`ui-btn touch-target min-h-[56px] min-w-[160px] rounded-2xl px-6 text-[17px] ${
                runState.isRunning ? '' : 'ui-btn-primary'
              }`}
            >
              {runState.isRunning ? 'Pause' : 'Start timer'}
            </button>

            <button
              type="button"
              onClick={handleResetBlockTimer}
              className="ui-btn touch-target min-h-[56px] rounded-2xl px-5 text-[15px]"
            >
              Reset timer
            </button>
          </div>
        </div>

        {/* Current Activity Card */}
        {currentBlock && (
          <div className="ui-card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border pb-3">
              <div>
                <span className="ui-label">
                  Drill {currentBlockIndex + 1} of {session.blocks.length}
                </span>
                <h3 className="ui-title text-[20px]">{currentBlock.title}</h3>
              </div>

              <div className="flex items-center gap-2">
                {currentBlock.stationSplit && currentBlock.stationSplit !== 'full' && (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-[12px] font-semibold capitalize text-amber-300">
                    {currentBlock.stationSplit.replace('_', ' ')}
                  </span>
                )}
                <span className="rounded-full border border-app-border bg-white/5 px-3 py-1 text-[12px] font-semibold capitalize text-white/70">
                  {currentBlock.rinkArea} ice
                </span>
                {onOpenDrillOnIce && (
                  <button
                    type="button"
                    onClick={() => onOpenDrillOnIce(currentBlock)}
                    className="ui-btn touch-target"
                  >
                    View on rink
                  </button>
                )}
              </div>
            </div>

            {currentBlock.drillSummary && (
              <p className="text-[14px] leading-relaxed text-white/80">{currentBlock.drillSummary}</p>
            )}

            {currentBlock.coachingPoints && currentBlock.coachingPoints.length > 0 && (
              <div className="rounded-xl border border-app-border bg-white/[0.03] p-3">
                <span className="ui-label mb-1.5 block">
                  Coaching points
                </span>
                <ul className="space-y-1 text-[13px] text-white/90">
                  {currentBlock.coachingPoints.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-app-cyan font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Quick Coach Observation Note */}
            <div>
              <label className="ui-label mb-1 block">
                Notes on this drill
              </label>
              <input
                type="text"
                placeholder="e.g. F2 struggled with stick angling; high compete on rebounds."
                value={observationInput}
                onChange={e => handleSaveObservation(e.target.value)}
                className="ui-input"
              />
            </div>

            {/* Explicit Completion Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border pt-3">
              <span className="ui-label">How did it go?</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCompleteBlock}
                  className="ui-btn ui-btn-primary touch-target"
                >
                  Done, next drill
                </button>
                <button
                  type="button"
                  onClick={handleModifyBlock}
                  className="ui-btn touch-target"
                >
                  Changed it, next drill
                </button>
                <button
                  type="button"
                  onClick={handleSkipBlock}
                  className="ui-btn ui-btn-quiet touch-target"
                >
                  Skip drill
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Up Next Preview */}
        {nextBlock && (
          <div className="ui-card flex items-center justify-between gap-3">
            <div>
              <span className="ui-label block">
                Up next (drill {currentBlockIndex + 2})
              </span>
              <span className="ui-subtitle text-[14px]">{nextBlock.title}</span>
            </div>
            <span className="font-mono text-[13px] font-semibold text-app-cyan">{nextBlock.durationMinutes} min</span>
          </div>
        )}
      </div>
    </div>
  );
}
