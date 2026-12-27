// ============================================================================
// FIRST-RUN HINT
//
// A three-step nudge for a coach's very first drill: place a player, draw a
// route, connect a pass. `createNewDrill()` seeds a 12-player demo lineup, so
// "no players" is NOT the normal first-run state - it is a drill emptied by
// hand. The sequence instead starts wherever the drill actually is:
//
//   no players           -> "Tap Add to place your first player."
//   players, no routes   -> "Select a player, then tap Skate to draw their route."
//   routes, no events     -> "Tap Pass with the puck carrier selected to connect a pass."
//
// One instruction shows at a time and advances on its own as the drill state
// satisfies it. Dismissing at any stage, or reaching the end of the last one,
// marks the whole sequence done - permanently, via `phicecraft.firstRunHintDone`
// in localStorage - so a coach who already knows the tools never sees it again.
// ============================================================================

import { useEffect, useState } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useResponsive } from '@/ui/useResponsive';
import { useShellLayout } from '@/ui/useShellLayout';

const FLAG_KEY = 'phicecraft.firstRunHintDone';

function readDone(): boolean {
  try {
    return localStorage.getItem(FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDone(): void {
  try {
    localStorage.setItem(FLAG_KEY, '1');
  } catch {
    /* a coach with storage disabled just sees the hint again next visit */
  }
}

type Stage = 'players' | 'routes' | 'events';

const MESSAGE: Record<Stage, string> = {
  players: 'Tap Add to place your first player.',
  routes: 'Select a player, then tap Skate to draw their route.',
  events: 'Tap Pass with the puck carrier selected to connect a pass.',
};

/** With the tool rail there is no Add button: the players are right there. */
const RAIL_PLAYERS_MESSAGE = 'Choose Home or Away, then tap the ice.';

function stageFor(drill: {
  players: unknown[];
  skatePaths: unknown[];
  events: unknown[];
}): Stage | null {
  if (drill.players.length === 0) return 'players';
  if (drill.skatePaths.length === 0) return 'routes';
  if (drill.events.length === 0) return 'events';
  return null;
}

export function FirstRunHint() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { isCompactLandscape } = useResponsive();
  const { hasRail } = useShellLayout();
  const [done, setDone] = useState(readDone);

  const stage = done ? null : stageFor(state.drill);

  // Reaching the end of the sequence dismisses it exactly like an explicit
  // Dismiss: the flag is written once and the hint never returns for this
  // drill or any other.
  useEffect(() => {
    if (done || stage !== null) return;
    writeDone();
    setDone(true);
  }, [done, stage]);

  if (state.ui.mode !== 'build') return null;
  if (isCompactLandscape) return null;
  if (state.pendingAction.kind !== 'none') return null;
  if (state.ui.currentTool !== 'move') return null;
  if (state.ui.activeToast !== null) return null;
  if (stage === null) return null;

  const dismiss = () => {
    writeDone();
    setDone(true);
  };

  return (
    <div className="pointer-events-none absolute left-2 right-[76px] top-2 z-30 flex justify-center">
      <div
        role="status"
        aria-live="polite"
        className="rink-chip pointer-events-auto flex w-full max-w-[580px] items-center justify-between gap-2 rounded-xl px-3 py-1">
        <div className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-app-text">
          {hasRail && stage === 'players' ? RAIL_PLAYERS_MESSAGE : MESSAGE[stage]}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* With the rail, "Set up drill" is already on screen. */}
          {!hasRail && (
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'OPEN_SHEET', sheet: 'formations' });
                dismiss();
              }}
              className="ui-btn ui-btn-primary"
            >
              Set up
            </button>
          )}
          {hasRail && (
            <button
              type="button"
              onClick={async () => {
                await commands.useTemplate('tpl-play-131-power-play');
                dismiss();
              }}
              className="ui-btn"
            >
              Example
            </button>
          )}
          <button type="button" onClick={dismiss} aria-label="Dismiss hint" className="ui-btn ui-btn-quiet">
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
