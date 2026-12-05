// ============================================================================
// RINK CHIPS
//
// The pending action's instruction. It normally renders as a row in the
// bottom tray (ContextTray) so nothing covers the ice; only a compact
// landscape phone, with no row to spare, pins it to the top of the rink.
//
//   ActionChip   the pending hockey action, its next input, and Cancel
//
// Selection (Move / Details / Delete, plus Pass and Shoot for the player in
// hand) now lives in the context tray at the bottom, not here - see
// `ContextTray.tsx`. Possession and the workflow guide moved to `Transport`
// and the menu sheet respectively.
// ============================================================================

import { useAppState, useCommands } from '@/hooks/useAppState';
import { useResponsive } from '@/ui/useResponsive';
import { instructionFor } from '@/editor/instructions';
import { getCurrentPuckHolder } from '@/engine/puck';

/**
 * The lane chip lives across the top of the rink, below the toast strip.
 * Exported so `FirstRunHint` shares it: the two are mutually exclusive (a
 * pending action always outranks the hint), so there is never a moment where
 * both would occupy the lane at once.
 */
export const CHIP_LANE = 'pointer-events-none absolute inset-x-0 top-11 z-30 flex px-2';

/**
 * The visible pending action. Route, Pass and Shoot can no longer become
 * invisible modes: whenever one is armed, this chip states which player it is
 * for, what to do next, and offers Cancel.
 */
const ROUTE_MODES = [
  { mode: 'skate', label: 'Forward', title: 'Skating forward' },
  { mode: 'backward', label: 'Backward', title: 'Skating backward' },
  { mode: 'glide', label: 'Glide', title: 'Gliding, no strides' },
] as const;

/**
 * `inline` renders the instruction as a row in the bottom tray, under the
 * rink, so it never covers the ice a coach is about to tap. The floating
 * version is kept only for compact-landscape phones, which have no room for
 * a row.
 */
export function ActionChip({ inline = false }: { inline?: boolean } = {}) {
  const { state } = useAppState();
  const commands = useCommands();
  const { isTouch, isPhone } = useResponsive();

  const pending = state.pendingAction;
  const tool = state.ui.currentTool;
  const isPlacing = tool !== 'move';

  if (pending.kind === 'none' && !isPlacing) return null;

  const subjectId =
    'playerId' in pending ? pending.playerId : 'coachId' in pending ? pending.coachId : null;
  const subject = subjectId
    ? state.drill.players.find(player => player.id === subjectId) ?? null
    : null;

  const instruction = instructionFor({
    tool,
    pendingAction: pending,
    carrier: getCurrentPuckHolder(state.drill.players, state.drill.events),
    subject,
    pointer: isTouch ? 'touch' : 'mouse',
    holdToMoveEnabled: true,
  });

  // Placing is one tap: the item goes where you tap and the tool goes back
  // to Move. Cancel backs out without placing anything.
  const cancel = () => (pending.kind === 'none' ? commands.setTool('move') : commands.cancelPendingAction());

  const routeModes = pending.kind === 'draw-route' && (
    <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-400/15 bg-slate-950/60 p-0.5" role="group" aria-label="Route drawing mode">
      {ROUTE_MODES.map(option => {
        const active = (pending.mode ?? 'skate') === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            aria-pressed={active}
            onClick={() => commands.setPendingAction({ ...pending, mode: option.mode })}
            title={option.title}
            className={`rounded-lg ${isPhone ? 'px-2' : 'px-2.5'} py-1 text-[12px] font-semibold transition-all ${
              active ? 'bg-sky-400/20 text-sky-200 ring-1 ring-inset ring-sky-400/35' : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );

  // A phone row is tight once the route-mode toggle is in it, so Cancel
  // becomes a compact X there (still named "Cancel" for assistive tech).
  const compactCancel = inline && isPhone;
  const cancelButton = (
    <button
      type="button"
      onClick={cancel}
      aria-label={compactCancel ? 'Cancel' : undefined}
      className={`ui-btn touch-target shrink-0 ${compactCancel ? 'px-0' : ''}`}
    >
      {compactCancel ? (
        <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      ) : (
        'Cancel'
      )}
    </button>
  );

  if (inline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex h-full w-full items-center gap-3 border-l-2 border-app-gold pl-3"
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-white">{instruction.label}</div>
          <div className="truncate text-[12px] leading-snug text-white/65">{instruction.next}</div>
        </div>
        {routeModes}
        {cancelButton}
      </div>
    );
  }

  return (
    // Compact landscape only: pinned under the toast strip at the TOP of the
    // rink, because there is no row to spare under it.
    <div className={`${CHIP_LANE} justify-center`}>
      <div
        role="status"
        aria-live="polite"
        className="rink-chip pointer-events-auto flex w-full max-w-[min(560px,96vw)] flex-col gap-1.5 rounded-xl px-3 py-2"
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-white">{instruction.label}</div>
            <div className="text-[12px] leading-snug text-white/65">{instruction.next}</div>
          </div>
          {cancelButton}
        </div>
        {routeModes && <div className="self-start">{routeModes}</div>}
      </div>
    </div>
  );
}
