// ============================================================================
// DRAW ACTIONS
//
// Move, Skate, Pass and Shoot, as the tool surfaces start them. The rail and
// the phone dock both use these, so a verb behaves the same wherever it is.
// ============================================================================

import { useAppState, useCommands } from './useAppState';
import { usePuckActions } from './usePuckActions';
import { attackingNetFor } from '@/engine/puck';

export function useDrawActions() {
  const { state } = useAppState();
  const commands = useCommands();
  const { carrier, passBlockedReason } = usePuckActions();
  const { players } = state.drill;

  const selected = players.find(p => p.id === state.selection.selectedPlayerId) ?? null;
  const firstSkater = players.find(p => p.role !== 'G') ?? players[0] ?? null;
  const shooter = carrier ?? players.find(p => p.hasPuck) ?? selected ?? firstSkater;
  const skater = selected ?? carrier ?? firstSkater;

  const needPlayer = () => commands.guide('Place a player on the ice first.');

  return {
    carrier,
    selected,
    passBlockedReason,
    move() {
      commands.cancelPendingAction();
      commands.setTool('move');
    },
    skate() {
      if (!skater) return needPlayer();
      commands.selectPlayer(skater.id);
      commands.setTool('move');
      commands.setPendingAction({ kind: 'draw-route', playerId: skater.id });
    },
    pass() {
      if (!shooter) return needPlayer();
      if (!shooter.hasPuck && !carrier) void commands.setPuckCarrier(shooter.id);
      commands.setTool('move');
      commands.setPendingAction({ kind: 'pass', playerId: shooter.id });
    },
    shoot() {
      if (!shooter) return needPlayer();
      if (!shooter.hasPuck && !carrier) void commands.setPuckCarrier(shooter.id);
      commands.setTool('move');
      void commands.requestShot(shooter.id, attackingNetFor(shooter.team));
    },
  };
}
