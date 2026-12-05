// ============================================================================
// PLAYER INSPECTOR
//
// Opens only from an explicit gesture: the Details button on the selection
// chip, a second tap on an already-selected player, or Enter from the
// keyboard. Selecting a player no longer throws a fixed 230px panel over the
// rink.
// ============================================================================

import { Sheet } from '../a11y/Sheet';
import { SheetSection } from '../sheets/QuickSheets';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { ROLE_NAMES } from '@/core/constants';
import { distance } from '@/utils/geometry';
import { attackingNetFor, getCurrentPuckHolder } from '@/engine/puck';
import { MAX_COMFORTABLE_CONTROLS, ROUTE_CONTROL_TARGET } from '@/utils/curves';

export function PlayerInspector() {
  const { state } = useAppState();
  const commands = useCommands();

  const inspector = state.ui.inspector;
  if (inspector.kind !== 'player') return null;

  const player = state.drill.players.find(item => item.id === inspector.playerId);
  if (!player) return null;

  const holder = getCurrentPuckHolder(state.drill.players, state.drill.events);
  const hasPuck = holder?.id === player.id;
  const route = state.drill.skatePaths.find(path => path.ownerId === player.id);
  const routeFeet = route
    ? route.points
        .slice(1)
        .reduce((sum, point, index) => sum + distance(route.points[index], point), 0) / 5
    : 0;

  const lastEvent = state.drill.events[state.drill.events.length - 1];
  const loosePuck =
    !holder &&
    Boolean(lastEvent) &&
    (lastEvent.type === 'dump' ||
      (lastEvent.type === 'pass' && lastEvent.catchResult === 'missed') ||
      (lastEvent.type === 'shot' && lastEvent.result === 'rebound'));

  return (
    <Sheet
      open
      title={`${player.name ? player.name + ' · ' : ''}#${player.number} — ${ROLE_NAMES[player.role] ?? 'Player'}`}
      description={`${state.drill.settings?.coaching?.teams[player.team] || (player.team === 'home' ? 'Home' : 'Away')} team${hasPuck ? ' · has the puck' : ''}`}
      onClose={commands.closeInspector}
    >
      <SheetSection title="Position">
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => commands.beginPlayerMove(player.id)}
            className="ui-btn ui-btn-primary touch-target w-full"
          >
            Move this player
          </button>
          <p className="ui-hint mt-2">
            Then drag anywhere on the rink and release to drop.
          </p>
        </div>
      </SheetSection>

      <SheetSection title="Skating route">
        <div className="px-3 pb-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-400/15 bg-slate-900/60 px-3 py-2.5 text-[13px]">
            <span className="text-slate-400">Route length</span>
            <span className={route ? 'font-mono font-bold text-sky-300' : 'text-slate-400'}>
              {route ? `${Math.round(routeFeet)} ft` : 'Not drawn'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => commands.setPendingAction({ kind: 'draw-route', playerId: player.id })}
            className="ui-btn touch-target mt-2 w-full"
          >
            {route ? 'Redraw route' : 'Draw route'}
          </button>

          {route && (
            <>
              {/* Spline vs polyline: how the line runs between its points. */}
              <div className="mt-3 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Route shape">
                {(
                  [
                    { shape: 'spline' as const, label: 'Curved', hint: 'Carves through each point' },
                    { shape: 'polyline' as const, label: 'Straight', hint: 'Sharp corners at each point' },
                  ]
                ).map(option => (
                  <button
                    key={option.shape}
                    type="button"
                    role="radio"
                    aria-checked={(route.shape ?? 'spline') === option.shape}
                    onClick={() => commands.setRouteShape(route.id, option.shape)}
                    className="ui-chip touch-target h-auto flex-col items-start rounded-xl px-2 py-2 text-left"
                  >
                    <span className="block text-[13px] font-semibold">{option.label}</span>
                    <span className="block text-[11px] leading-snug opacity-70">{option.hint}</span>
                  </button>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5 text-[13px]">
                <span className="text-white/50">Editable points</span>
                <span className="font-bold text-app-text">{route.points.length}</span>
              </div>
              <p className="ui-hint mt-1.5">
                Drag any handle on the rink to reshape the route. Tap a “+” between two handles to
                add a point, or tap a handle twice to remove it.
              </p>

              {route.points.length > MAX_COMFORTABLE_CONTROLS && (
                <button
                  type="button"
                  onClick={() => commands.simplifyRoute(route.id)}
                  className="ui-btn touch-target mt-2 w-full border-amber-400/40 text-amber-200"
                >
                  Simplify to {ROUTE_CONTROL_TARGET} editable points
                </button>
              )}

              <div className="mt-3 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Skating style">
                {(['skate', 'glide', 'backward'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={(route.mode ?? 'skate') === mode}
                    onClick={() => commands.updateRouteStyle(route.id, { mode })}
                    className="ui-chip touch-target rounded-xl px-1 capitalize"
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  commands.updateRouteStyle(route.id, {
                    finish: (route.finish ?? 'stop') === 'stop' ? 'coast' : 'stop',
                  })
                }
                className="ui-btn touch-target mt-2 w-full"
              >
                Finish: {(route.finish ?? 'stop') === 'stop' ? 'Hockey stop' : 'Coast'}
              </button>

              <button
                type="button"
                onClick={() => commands.removeRoute(route.id)}
                className="ui-btn ui-btn-quiet touch-target mt-2 w-full"
              >
                Remove route
              </button>
            </>
          )}
        </div>
      </SheetSection>

      <SheetSection title="Puck actions">
        <div className="grid grid-cols-2 gap-2 px-3 pb-2">
          <button
            type="button"
            disabled={!hasPuck}
            onClick={() => commands.setPendingAction({ kind: 'pass', playerId: player.id })}
            className="ui-btn touch-target border-app-gold/40 text-app-gold"
          >
            Pass
          </button>
          {/* No mode to arm: a team attacks one net, so this IS the shot.
              Note the play already ends with an automatic shot - this only
              pins one down explicitly, before any further passes. */}
          <button
            type="button"
            disabled={!hasPuck}
            onClick={() => void commands.requestShot(player.id, attackingNetFor(player.team))}
            className="ui-btn touch-target border-app-orange/40 text-app-orange"
          >
            Shoot
          </button>
        </div>

        {!hasPuck && state.drill.events.length === 0 && (
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={() => void commands.setPuckCarrier(player.id)}
              className="ui-btn touch-target w-full border-app-gold/40 text-app-gold"
            >
              Start the drill with this player
            </button>
          </div>
        )}

        {loosePuck && (
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={() => commands.requestPickup(player.id)}
              className="ui-btn touch-target w-full border-emerald-400/40 text-emerald-200"
            >
              Recover the loose puck
            </button>
          </div>
        )}
      </SheetSection>

      {player.role !== 'G' && (
        <SheetSection title="Skater detail">
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={() =>
                commands.updatePlayerVisual(player.id, {
                  handedness: player.visual?.handedness === 'left' ? 'right' : 'left',
                })
              }
              className="ui-btn touch-target w-full"
            >
              Stick: {player.visual?.handedness ?? 'right'}-handed
            </button>
          </div>
        </SheetSection>
      )}

      <div className="px-3 py-3">
        <button
          type="button"
          onClick={() => void commands.removePlayer(player.id)}
          className="ui-btn ui-btn-danger touch-target w-full"
        >
          Remove #{player.number}
        </button>
      </div>
    </Sheet>
  );
}
