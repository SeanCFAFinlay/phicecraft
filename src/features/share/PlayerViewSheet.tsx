// ============================================================================
// PLAYER VIEW SHEET
//
// Read-only, mobile-first view designed for players on the bench or bus:
// pick your jersey/position and see ONLY your starting spot, timed duties,
// personal coaching cues, and a 1-tap button to watch your shift on the ice.
// ============================================================================

import { useMemo, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import { buildDrillStory } from '@/features/coaching/drillStory';
import { jerseyColor } from '@/core/types';

export function PlayerViewSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { playback, controller } = useEditorRuntime();
  const drill = state.drill;
  const story = useMemo(() => buildDrillStory(drill), [drill]);

  const [selectedId, setSelectedId] = useState<string>(() => story.players[0]?.playerId ?? '');
  const activeCard = story.players.find(c => c.playerId === selectedId) ?? story.players[0] ?? null;

  const jumpToMoment = (seconds: number, playerId: string) => {
    controller.stop();
    dispatch({ type: 'STOP_PLAYBACK' });
    commands.selectPlayer(playerId);
    playback.seek(story.durationSeconds > 0 ? Math.min(1, seconds / story.durationSeconds) : 0);
    onClose();
  };

  const watchShift = (playerId: string, loop = false) => {
    commands.selectPlayer(playerId);
    onClose();
    commands.setMode('preview');
    commands.setPlaybackLoop(loop);
    playback.seek(0);
    commands.requestPlaybackStart();
  };

  return (
    <Sheet
      open
      title={`Player View · ${drill.name || 'Hockey Play'}`}
      description="Pick your jersey or position to see only your job in this drill."
      onClose={onClose}
      size="full"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-3 pb-16 safe-bottom">
        {story.players.length === 0 ? (
          <div className="ui-card p-6 text-center">
            <p className="ui-title">No players on the ice yet</p>
            <p className="ui-hint mt-1">Add players or load an example drill to see individual player jobs.</p>
          </div>
        ) : (
          <>
            <section className="space-y-2">
              <p className="ui-label">Choose your position</p>
              <div
                className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide"
                role="tablist"
                aria-label="Players in this drill"
              >
                {story.players.map(card => {
                  const selected = activeCard?.playerId === card.playerId;
                  const accent = jerseyColor(card.team, drill.settings);
                  return (
                    <button
                      key={card.playerId}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedId(card.playerId)}
                      className={`touch-target flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-bold transition-all ${
                        selected
                          ? 'border-sky-400/50 bg-sky-400/20 text-white shadow-[0_0_14px_rgba(56,189,248,0.18)]'
                          : 'border-slate-400/15 bg-slate-900/70 text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full ring-1 ring-white/40"
                        style={{ background: accent }}
                        aria-hidden="true"
                      />
                      <span>{card.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {activeCard && (
              <article
                className="ui-card space-y-4 p-4 sm:p-5"
                style={{ borderLeft: `6px solid ${jerseyColor(activeCard.team, drill.settings)}` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="ui-label text-sky-300">{activeCard.teamName}</p>
                    <h3 className="ui-title text-[20px]">{activeCard.label}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => watchShift(activeCard.playerId, false)}
                      className="ui-btn ui-btn-primary touch-target px-4"
                    >
                      ▶ Watch my shift
                    </button>
                    <button
                      type="button"
                      onClick={() => watchShift(activeCard.playerId, true)}
                      className="ui-btn touch-target px-4"
                    >
                      ⟲ Loop my shift
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-400/15 bg-slate-950/60 p-3">
                  <p className="ui-label text-sky-300">Starting spot</p>
                  <p className="mt-1 text-[14px] font-semibold text-white">{activeCard.start}</p>
                </div>

                <div className="space-y-2">
                  <p className="ui-label">Your steps (tap any timestamp to inspect)</p>
                  <ol className="space-y-2">
                    {activeCard.duties.map((duty, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-slate-400/15 bg-slate-900/60 p-3"
                      >
                        <button
                          type="button"
                          onClick={() => jumpToMoment(duty.atSeconds, activeCard.playerId)}
                          className="touch-target shrink-0 rounded-lg border border-sky-400/35 bg-sky-400/15 px-2.5 py-1 font-mono text-[12px] font-bold text-sky-200 hover:bg-sky-400/25"
                        >
                          {duty.atSeconds.toFixed(1)}s
                        </button>
                        <p className="pt-1 text-[14px] leading-snug text-slate-100">{duty.text}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                {activeCard.cues.length > 0 && (
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5">
                    <p className="ui-label text-emerald-300">Key habits to remember</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13.5px] text-emerald-100">
                      {activeCard.cues.map((cue, idx) => (
                        <li key={idx}>{cue}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
