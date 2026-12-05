// ============================================================================
// COACHING INTELLIGENCE PANEL & ACTIONABLE PROPOSALS
//
// Real-time hockey tactical validation and intelligence:
// - Pass timing synchronization (pass arrival vs receiver route arrival)
// - Crease and roster role sufficiency
// - Spatial separation (< 3ft starts)
// - 1-tap actionable corrective proposals
// - Fully responsive: sleek bottom drawer on mobile, floating HUD on desktop
// ============================================================================

import { useState, useMemo } from 'react';
import { useAppServices, useAppState, useCommands } from '@/hooks/useAppState';
import { projectToV2 } from '@/domain/v3/projectToV2';
import type { DrillValidationIssue } from '@/domain/validation/coachIntelligence';
import { EfficiencySummary } from './EfficiencySummary';
import { getCachedDrillIntelligence } from './intelligenceCache';

export function IntelligencePanel({
  isOpen = true,
  onClose,
}: {
  isOpen?: boolean;
  onClose?: () => void;
} = {}) {
  if (!isOpen) return null;
  return <IntelligencePanelBody onClose={onClose} />;
}

function IntelligencePanelBody({ onClose }: { onClose?: () => void }) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { playback } = useAppServices();
  const [filter, setFilter] = useState<'all' | 'timing' | 'roles' | 'spacing' | 'positioning'>('all');

  // Shared revision-keyed analysis (same cached result as IntelligenceBadge)
  const { v3Doc, report, efficiency, durationSeconds } = useMemo(
    () => getCachedDrillIntelligence(state.drill, state.documentRevision),
    [state.drill, state.documentRevision]
  );

  const canApplyFixes = state.ui.mode === 'build';

  const handleApplyProposal = (issue: DrillValidationIssue) => {
    if (!issue.proposal || !canApplyFixes) return;
    try {
      const fixedV3 = issue.proposal.apply(v3Doc);
      const { drill: projected } = projectToV2(fixedV3);
      // Preserve custom V2 drill settings (assistance, recovery, coaching, jerseys)
      const patchedDrill = {
        ...projected,
        settings: {
          ...state.drill.settings,
          ...projected.settings,
          timeLimitSeconds: state.drill.settings?.timeLimitSeconds ?? projected.settings?.timeLimitSeconds ?? 12,
          reducedEffects: state.drill.settings?.reducedEffects ?? projected.settings?.reducedEffects ?? false,
          assistance: state.drill.settings?.assistance ?? projected.settings?.assistance ?? 'standard',
          recovery: state.drill.settings?.recovery ?? projected.settings?.recovery ?? 'nearest-teammate',
          coaching: state.drill.settings?.coaching ?? projected.settings?.coaching,
          jerseys: state.drill.settings?.jerseys ?? projected.settings?.jerseys,
        },
      };
      dispatch({ type: 'APPLY_DRILL_PATCH', drill: patchedDrill });
      commands.guide(`Applied: ${issue.proposal.label} (Undoable)`);
    } catch (err) {
      console.error('Failed to apply proposal:', err);
    }
  };

  const handleJumpToMoment = (timestampSec: number) => {
    if (state.playback.isPlaying) {
      dispatch({ type: 'STOP_PLAYBACK' });
    }
    const progress = Math.max(0, Math.min(1, timestampSec / Math.max(0.5, durationSeconds)));
    playback.seek(progress);
  };

  const handleSelectActor = (actorId: string) => {
    if (state.drill.players.some(p => p.id === actorId)) {
      dispatch({ type: 'SELECT_PLAYER', id: actorId });
    }
  };

  const healthScore =
    report.issues.length === 0
      ? 100
      : Math.max(
          15,
          100 - report.errorCount * 25 - report.warningCount * 10 - report.suggestionCount * 3
        );
  const isClean = report.issues.length === 0;

  const timingIssues = report.issues.filter(i => i.kind === 'timing_mismatch' || i.kind === 'duration_mismatch');
  const roleIssues = report.issues.filter(i => i.kind === 'role_shortage');
  const spatialIssues = report.issues.filter(i => i.kind === 'space_conflict');
  // Hockey positioning: offside, the net front, the point, passing lanes, goalie angles.
  const positioningIssues = report.issues.filter(i =>
    i.kind === 'offside' ||
    i.kind === 'positioning' ||
    i.kind === 'passing_lane_obstruction' ||
    i.kind === 'goalie_coverage_angle'
  );

  const displayedIssues =
    filter === 'timing'
      ? timingIssues
      : filter === 'roles'
        ? roleIssues
        : filter === 'spacing'
          ? spatialIssues
          : filter === 'positioning'
            ? positioningIssues
            : report.issues;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm sm:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="region"
        aria-label="Play check"
        className="glass-pill fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] w-full flex-col rounded-t-2xl border-t border-sky-400/25 p-4 animate-in slide-in-from-bottom duration-200 sm:absolute sm:inset-auto sm:right-3 sm:top-14 sm:max-h-[calc(100vh-120px)] sm:w-96 sm:rounded-2xl sm:border sm:slide-in-from-top-2"
      >
        {/* Mobile pull / grab handle */}
        <div className="mx-auto mb-2 h-1.5 w-12 shrink-0 rounded-full bg-white/20 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="ui-title">Play check</h2>
            <p className="ui-hint">Pass timing, roles, spacing and positioning</p>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close play check"
              className="ui-btn touch-target"
            >
              Close
            </button>
          )}
        </div>

        {/* Summary Score Bar */}
        <div className="ui-card mt-3 flex items-center justify-between p-2.5">
          <div>
            <span className="ui-label">
              Drill health
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[18px] font-bold text-white">
                {healthScore}%
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isClean
                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                    : report.errorCount > 0
                      ? 'border border-red-500/40 bg-red-500/15 text-red-300'
                      : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {isClean
                  ? 'All good'
                  : report.errorCount > 0
                    ? `${report.errorCount} ${report.errorCount === 1 ? 'error' : 'errors'}`
                    : `${report.issues.length} ${report.issues.length === 1 ? 'note' : 'notes'}`}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className="ui-label">
              Players
            </span>
            <p className="text-[14px] font-bold text-white">
              {v3Doc.actors.length} on ice
            </p>
          </div>
        </div>

        {/* How much each player gets out of it */}
        <details className="ui-card mt-2.5 p-2.5">
          <summary className="ui-label cursor-pointer">
            Activity grade: {efficiency.grade}
          </summary>
          <div className="mt-2">
            <EfficiencySummary efficiency={efficiency} compact />
          </div>
        </details>

        {/* One-Click Fix & Polish Action */}
        {canApplyFixes && (
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => commands.polishDrill()}
              className="ui-btn ui-btn-primary touch-target flex-1 py-1.5 text-[12px]"
            >
              Auto-sync &amp; polish drill
            </button>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                dispatch({ type: 'OPEN_SHEET', sheet: 'drill-studio' });
              }}
              className="ui-btn touch-target py-1.5 text-[12px]"
            >
              Drill Studio
            </button>
          </div>
        )}

        {/* Quick Category Filter Pills */}
        {report.issues.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
            <button
              type="button"
              onClick={() => setFilter('all')}
              aria-pressed={filter === 'all'}
              className="ui-chip shrink-0"
            >
              All ({report.issues.length})
            </button>
            {timingIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter('timing')}
                aria-pressed={filter === 'timing'}
                className="ui-chip shrink-0"
              >
                Timing ({timingIssues.length})
              </button>
            )}
            {roleIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter('roles')}
                aria-pressed={filter === 'roles'}
                className="ui-chip shrink-0"
              >
                Roles ({roleIssues.length})
              </button>
            )}
            {positioningIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter('positioning')}
                aria-pressed={filter === 'positioning'}
                className="ui-chip shrink-0"
              >
                Positioning ({positioningIssues.length})
              </button>
            )}
            {spatialIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter('spacing')}
                aria-pressed={filter === 'spacing'}
                className="ui-chip shrink-0"
              >
                Spacing ({spatialIssues.length})
              </button>
            )}
          </div>
        )}

        {/* Issues & Proposals List */}
        <div className="mt-2.5 flex-1 overflow-y-auto space-y-2.5 pr-1 text-[12px] scrollbar-thin">
          {displayedIssues.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-5 text-center">
              <div className="space-y-1">
                <p className="ui-subtitle text-emerald-300">Nothing to fix</p>
                <p className="ui-hint max-w-[260px]">
                  {filter === 'all'
                    ? 'Pass timing, receiver routes, spacing and roles all line up cleanly.'
                    : `No issues in the ${filter} category.`}
                </p>
              </div>
              {canApplyFixes && filter === 'all' && (
                <div className="w-full space-y-1.5 border-t border-slate-400/15 pt-3 text-left">
                  <p className="ui-label">Level up this drill</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => commands.addDefenderPressure()}
                      className="ui-btn touch-target justify-start py-1.5 text-[12px]"
                    >
                      + Add defender
                    </button>
                    <button
                      type="button"
                      onClick={() => commands.mirrorDrill('horizontal')}
                      className="ui-btn touch-target justify-start py-1.5 text-[12px]"
                    >
                      Mirror wings
                    </button>
                    <button
                      type="button"
                      onClick={() => commands.convertToHalfIceStation()}
                      className="ui-btn touch-target justify-start py-1.5 text-[12px]"
                    >
                      Half-ice station
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        dispatch({ type: 'OPEN_SHEET', sheet: 'library' });
                      }}
                      className="ui-btn touch-target justify-start py-1.5 text-[12px]"
                    >
                      ▶ Live examples
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            displayedIssues.map(issue => {
              const isError = issue.severity === 'error';
              const isTiming = issue.kind === 'timing_mismatch';
              const isRole = issue.kind === 'role_shortage';
              const isSpatial = issue.kind === 'space_conflict';
              const isOffside = issue.kind === 'offside';
              const isPositioning = issue.kind === 'positioning';

              const borderClass = isError
                ? 'border-red-400/50 bg-red-500/15 text-red-100'
                : isOffside
                  ? 'border-orange-400/40 bg-orange-500/10 text-orange-100'
                  : isPositioning
                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                    : isTiming
                      ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
                      : isRole
                        ? 'border-cyan-400/35 bg-app-cyan/10 text-cyan-100'
                        : isSpatial
                          ? 'border-red-400/35 bg-red-500/10 text-red-100'
                          : 'border-white/15 bg-white/[0.05] text-white/85';

              const badgeColor = isError
                ? 'text-red-300'
                : isTiming
                  ? 'text-amber-300'
                  : isRole
                    ? 'text-app-cyan'
                    : isSpatial
                      ? 'text-red-300'
                      : 'text-white/95';

              const affectedPlayers = (issue.affectedActorIds ?? [])
                .map(id => state.drill.players.find(p => p.id === id))
                .filter((p): p is NonNullable<typeof p> => Boolean(p));

              return (
                <div
                  key={issue.id}
                  className={`rounded-xl border p-2.5 transition-all ${borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[12px] font-semibold ${badgeColor}`}>
                      {issue.title || issue.kind.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())}
                    </span>
                    <div className="flex items-center gap-1">
                      {issue.timestamp !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleJumpToMoment(issue.timestamp!)}
                          title="Jump playback to this moment"
                          className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/90 hover:bg-white/20"
                        >
                          {issue.timestamp.toFixed(1)}s
                        </button>
                      )}
                      {issue.proposal && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/70">
                          Quick fix
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed opacity-90">{issue.message}</p>
                  {affectedPlayers.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {affectedPlayers.map(player => (
                        <button
                          key={player.id}
                          type="button"
                          onClick={() => handleSelectActor(player.id)}
                          className="rounded-md border border-white/15 bg-black/25 px-1.5 py-0.5 text-[10px] font-semibold text-white/85 hover:bg-white/15"
                        >
                          #{player.number} {player.role}
                        </button>
                      ))}
                    </div>
                  )}
                  {issue.proposal && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                      <span className="text-[10.5px] opacity-80 leading-tight">
                        {issue.proposal.description}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleApplyProposal(issue)}
                        disabled={!canApplyFixes}
                        title={canApplyFixes ? issue.proposal.description : 'Switch to Build mode to apply fixes'}
                        className={`touch-target flex h-8 shrink-0 items-center justify-center rounded-xl border px-3 text-[11px] font-semibold transition-colors ${
                          isError
                            ? 'border-red-400/50 bg-red-400/25 text-red-100 hover:bg-red-400/35 active:scale-95'
                            : isTiming
                              ? 'border-amber-400/50 bg-amber-400/25 text-amber-200 hover:bg-amber-400/35 active:scale-95'
                              : 'border-cyan-400/50 bg-cyan-400/25 text-cyan-200 hover:bg-cyan-400/35 active:scale-95'
                        } disabled:opacity-45`}
                      >
                        {issue.proposal.label}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Teaching Points Footer */}
        <div className="mt-2.5 border-t border-white/10 pt-2">
          <span className="ui-label">
            Coaching cues
          </span>
          <div className="mt-1 flex flex-wrap gap-1">
            {v3Doc.metadata.coachingPoints.length > 0 ? (
              v3Doc.metadata.coachingPoints.slice(0, 3).map((cp, idx) => (
                <span
                  key={idx}
                  className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-white/70"
                >
                  • {cp}
                </span>
              ))
            ) : (
              <span className="text-[10px] italic text-white/40">No specific cues set</span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
