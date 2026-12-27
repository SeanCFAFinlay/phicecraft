// ============================================================================
// SELECTION
//
// What is selected, and what can be done to it. Shared by the phone tray, the
// desktop context bar and the keyboard.
// ============================================================================

import type { EquipmentKind } from '@/core/types';
import { useAppState, useCommands } from './useAppState';


/** 'mini-net' reads as "Mini net". */
function gearLabel(kind: EquipmentKind): string {
  const words = kind === 'barrier' ? 'divider' : kind.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** How far a duplicate lands from its original, in world units. */
const DUPLICATE_OFFSET = 32;

export function useSelection() {
  const { state } = useAppState();
  const commands = useCommands();
  const { drill, selection } = state;

  const player = drill.players.find(item => item.id === selection.selectedPlayerId) ?? null;
  const eventIndex = drill.events.findIndex(item => item.id === selection.selectedEventId);
  const event = eventIndex >= 0 ? drill.events[eventIndex] : null;
  const coach = drill.coaches?.find(item => item.id === selection.selectedCoachId) ?? null;
  const equipment = drill.equipment?.find(item => item.id === selection.selectedEquipmentId) ?? null;

  const label = player
    ? `#${player.number} · ${player.role}`
    : event
      ? `${event.type.charAt(0).toUpperCase()}${event.type.slice(1)} ${eventIndex + 1}`
      : coach
        ? 'Coach'
        : equipment
          ? gearLabel(equipment.kind)
          : '';

  return {
    player,
    event,
    coach,
    equipment,
    label,
    /** Hidden while an action is armed: the action chip is what matters then. */
    visible: state.pendingAction.kind === 'none' && !!(player || event || coach || equipment),
    openDetails() {
      if (player) commands.openPlayerInspector(player.id);
      else if (event) commands.openEventInspector(event.id);
    },
    remove() {
      if (player) void commands.removePlayer(player.id);
      else if (event) commands.removeEvent(event.id);
      else if (coach) void commands.removeCoach(coach.id);
      else if (equipment) void commands.removeEquipment(equipment.id);
    },
    canDuplicate: !!(player || equipment),
    duplicate() {
      if (player) {
        const result = commands.addPlayer(
          { x: player.x + DUPLICATE_OFFSET, y: player.y + DUPLICATE_OFFSET },
          player.role === 'G' ? 'goalie' : player.team
        );
        if (result.status === 'done' && result.value) commands.selectPlayer(result.value);
      } else if (equipment) {
        const result = commands.addEquipment(equipment.kind, {
          x: equipment.position.x + DUPLICATE_OFFSET,
          y: equipment.position.y,
        });
        if (result.status === 'done' && result.value) commands.selectEquipment(result.value);
      }
    },
    /** Move the selected object by a small, exact amount. */
    nudge(dx: number, dy: number, newUndoStep: boolean): boolean {
      if (player) {
        if (newUndoStep) commands.pushUndo();
        commands.movePlayerTo(player.id, player.x + dx, player.y + dy);
      } else if (coach) commands.moveCoach(coach.id, coach.x + dx, coach.y + dy);
      else if (equipment) commands.moveEquipment(equipment.id, equipment.position.x + dx, equipment.position.y + dy);
      else return false;
      return true;
    },
  };
}
