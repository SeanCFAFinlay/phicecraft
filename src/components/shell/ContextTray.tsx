// ============================================================================
// CONTEXT TRAY
//
// The one bottom surface. A first tap selects a player or event and this
// extends upward from the dock to show it - the full inspector only opens
// from the explicit Details button, a second tap, or the keyboard, so
// selecting no longer throws a chip over the rink or a panel over the ice.
//
// The selection row costs the same height as the dock it sits above, so the
// rink loses that height for as long as the selection lasts - and gets it
// back the moment the selection clears. That trade is why this used to be an
// absolutely-positioned chip floating over the ice instead: this task moves
// it into the layout on purpose, because a control that can be mistaken for
// part of the ice is a control a coach can tap through by accident.
//
// On a compact-landscape phone that trade measured short of the rink-height
// floor in a real browser (667x375 and 844x390 - see e2e/viewports.spec.ts):
// stacking a second row on top of the dock's own row left too little ice.
// There, the selection does not get a row of its own at all - Details and
// Delete replace Add and Play inside the dock's one row instead (`ToolDock`'s
// `compactSelection` prop), so the total chrome height never changes.
// ============================================================================

import { useAppState, useCommands } from '@/hooks/useAppState';
import { useHoldProgress } from '@/hooks/useEditorRuntime';
import { useResponsive } from '@/ui/useResponsive';
import { PuckActionButtons } from './PuckActions';
import { usePuckActions } from '@/hooks/usePuckActions';
import { ToolDock } from './ToolDock';
import { PuckIcon } from '@/ui/icons';
import { ActionChip } from './RinkChips';
import { FirstRunHint } from './FirstRunHint';

export function ContextTray() {
  const { state } = useAppState();
  const commands = useCommands();
  const hold = useHoldProgress();
  const { isPhone, isCompactLandscape, isTouch } = useResponsive();
  const { carrier } = usePuckActions();
  const actionPending = state.pendingAction.kind !== 'none' || state.ui.currentTool !== 'move';

  const playerId = state.selection.selectedPlayerId;
  const eventId = state.selection.selectedEventId;
  const coachId = state.selection.selectedCoachId;
  const equipmentId = state.selection.selectedEquipmentId;

  const player = playerId ? state.drill.players.find(item => item.id === playerId) ?? null : null;
  const eventIndex = eventId ? state.drill.events.findIndex(item => item.id === eventId) : -1;
  const event = eventIndex >= 0 ? state.drill.events[eventIndex] : null;
  const coach = coachId ? (state.drill.coaches ?? []).find(item => item.id === coachId) ?? null : null;
  const equipment = equipmentId ? (state.drill.equipment ?? []).find(item => item.id === equipmentId) ?? null : null;

  // The row deliberately stays mounted while the inspector is open. Removing
  // it meant the Details button that opened the inspector no longer existed
  // when the inspector closed, so focus had nowhere to return to.
  const hasSelection = state.pendingAction.kind === 'none' && (player !== null || event !== null || coach !== null || equipment !== null);
  const openDetails = () => {
    if (player) commands.openPlayerInspector(player.id);
    else if (event) commands.openEventInspector(event.id);
  };
  const remove = () => {
    if (player) void commands.removePlayer(player.id);
    else if (event) commands.removeEvent(event.id);
    else if (coach) void commands.removeCoach(coach.id);
    else if (equipment) void commands.removeEquipment(equipment.id);
  };

  // In compact landscape the selection folds into the dock row itself
  // (below); everywhere else it is the stacked row this component is named
  // for.
  const showSelection = hasSelection && !isCompactLandscape;
  // The armed action's instruction (Pass from #11 ..., Cancel) takes the same
  // row, so it sits under the rink instead of over the ice being tapped.
  const showAction = actionPending && !isCompactLandscape && state.ui.mode === 'build';
  // On tablets and desktops the row is always there, showing a short hint
  // when nothing is selected. Adding and removing it resized the rink, and
  // the camera re-fit the ice under the cursor on every click. Phones keep
  // the row only while something is selected: their rink is width-bound, so
  // the extra height is not worth taking from it permanently.
  const keepRow = !isPhone && !isCompactLandscape && state.ui.mode === 'build';
  const pointerVerb = isTouch ? 'Tap' : 'Click';

  return (
    <div className="shrink-0">
      {showAction && (
        <div className="flex h-[var(--tool-dock-height)] items-center overflow-hidden border-t border-slate-400/15 bg-[#09111c] px-3">
          <ActionChip inline />
        </div>
      )}
      {!showAction && keepRow && !showSelection && (
        <div className="flex h-10 items-center gap-2 overflow-hidden border-t border-slate-400/15 bg-[#09111c]/95 px-3">
          <FirstRunHint
            inline
            fallback={
              <span className="truncate text-[12px] font-medium text-slate-400">
                {`${pointerVerb} a player to select it. Drag a player to draw where they skate. Drag the puck carrier to a teammate to pass.`}
              </span>
            }
          />
        </div>
      )}
      {/* A phone keeps no idle row, except while the first-run hint has
          something to say: then it gets its own row rather than covering a
          goalie at either end of the ice. */}
      {!showAction && !keepRow && !hasSelection && !isCompactLandscape && state.ui.mode === 'build' && (
        <FirstRunHint
          inline
          rowClassName="h-[var(--tool-dock-height)] border-t border-slate-400/15 bg-[#09111c] px-3"
        />
      )}
      {!showAction && showSelection && (
        <div
          role="group"
          aria-label="Selection"
          className="flex h-[var(--tool-dock-height)] items-center gap-2 overflow-x-auto scrollbar-hide border-t border-slate-400/15 bg-[#0a1320] px-3"
        >
          <span className="truncate pr-1 text-[13px] font-semibold text-white">
            {player
              ? `#${player.number} · ${player.role}`
              : event
                ? `${event.type} ${eventIndex + 1}`
                : coach
                  ? 'Coach'
                  : equipment
                    ? (equipment.kind === 'mini-net' ? 'Mini Net' : equipment.kind.charAt(0).toUpperCase() + equipment.kind.slice(1))
                    : ''}
          </span>

          {player && (
            <button
              type="button"
              onClick={() => commands.beginPlayerMove(player.id)}
              // Named for its player: the dock has a Move button too, and two
              // controls reading just "Move" are indistinguishable to anyone
              // listening rather than looking.
              aria-label={`Move #${player.number}`}
              className="touch-target relative overflow-hidden rounded-lg border border-white/10 bg-white/[0.05] px-3 text-[12.5px] font-semibold text-white/90 hover:bg-white/[0.09]"
            >
              {/* Hold-to-move progress, when that shortcut is being used. */}
              {hold.playerId === player.id && hold.fraction > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-app-cyan/25"
                  style={{ width: `${hold.fraction * 100}%` }}
                />
              )}
              <span className="relative">Move</span>
            </button>
          )}

          {/* Skate is not repeated here: the dock's Skate, right below, already
              draws a route for the selected player. */}

          {/* The player holding the puck can pass or shoot from here, which is
              what makes a four-pass chain four taps: each pass selects the
              receiver, so the next Pass button is already under the thumb. */}
          {player && <PuckActionButtons onlyFor={player.id} compact={isPhone} />}

          {player && carrier?.id !== player.id && (
            <button
              type="button"
              onClick={() => void commands.setPuckCarrier(player.id)}
              aria-label={`Give puck to #${player.number}`}
              className="touch-target flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 text-[12.5px] font-semibold text-white/90 hover:bg-white/[0.09]"
            >
              <PuckIcon size={16} />
              <span>Give puck</span>
            </button>
          )}

          {(coach || equipment) && <span className="text-[12px] text-white/50">Drag it on the ice to move it</span>}
          {(player || event) && (
            <button
              type="button"
              onClick={openDetails}
              className="touch-target rounded-lg border border-white/10 bg-white/[0.05] px-3 text-[12.5px] font-semibold text-white/90 hover:bg-white/[0.09]"
            >
              Details
            </button>
          )}

          <button
            type="button"
            onClick={remove}
            className="touch-target rounded-lg border border-red-400/25 bg-transparent px-3 text-[12.5px] font-semibold text-red-300 hover:bg-red-500/10"
          >
            Delete
          </button>
        </div>
      )}
      <ToolDock
        compactSelection={hasSelection && isCompactLandscape ? { onDetails: openDetails, onDelete: remove } : null}
      />
    </div>
  );
}
