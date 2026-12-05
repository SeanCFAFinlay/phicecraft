// ============================================================================
// EVENT INSPECTOR
//
// The details of one puck action. Its engine outcome comes from the
// revision-keyed cache, so opening it does not re-simulate the drill and
// leaving it open costs nothing during playback.
//
// The receiver pickers only offer TEAMMATES: an ordinary pass to an opponent
// is rejected by the domain rule, so offering it would be a dead end.
// ============================================================================

import { useState } from 'react';
import { Sheet } from '../a11y/Sheet';
import { SheetSection } from '../sheets/QuickSheets';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useEventOutcomes } from '@/editor/useDrillValidation';
import { getEventArrivalTime, getEventDepartureTime } from '@/engine/playback';
import { getMechanicsConfig } from '@/sim/config';
import { measureFlight } from '@/sim/flightPath';
import { RINK, FT } from '@/core/constants';

const SHOT_RESULTS = ['goal', 'save', 'rebound', 'wide', 'post'] as const;

export function EventInspector() {
  const { state } = useAppState();
  const commands = useCommands();
  const outcomes = useEventOutcomes();
  const [syncWithRoute, setSyncWithRoute] = useState(true);

  const inspector = state.ui.inspector;
  if (inspector.kind !== 'event') return null;

  const index = state.drill.events.findIndex(item => item.id === inspector.eventId);
  const event = state.drill.events[index];
  if (!event) return null;

  const duration = getMechanicsConfig(state.drill).durationSeconds || 1;
  const totalDuration = duration;
  const currentAt = event.at ?? (index + 0.5) / Math.max(state.drill.events.length, 1);
  const currentSeconds = (currentAt * totalDuration).toFixed(1);
  const hasSenderRoute = state.drill.skatePaths.some(p => p.ownerId === event.fromPlayerId);

  const passer = state.drill.players.find(player => player.id === event.fromPlayerId);
  const receiver =
    event.type === 'pass' ? state.drill.players.find(player => player.id === event.toPlayerId) : null;

  const title =
    event.type === 'pass'
      ? `Pass to #${receiver?.number ?? '?'}`
      : event.type === 'shot'
        ? 'Shot on net'
        : event.type === 'pickup'
          ? `Recovery by #${passer?.number ?? '?'}`
          : 'Dump / area pass';

  const waypoints = event.waypoints ?? [];
  // One foot of real ice is 5 world units.
  const flightFeet =
    measureFlight(event.fromPoint, waypoints, event.toPoint, event.shape ?? 'spline') / 5;
  const departure = getEventDepartureTime(event, index, state.drill.events.length);
  const arrival = getEventArrivalTime(event, index, state.drill.events.length);
  const engineOutcome = outcomes.get(event.id);

  // Only teammates, because a cross-team pass is not a legal ordinary pass.
  const teammates = state.drill.players.filter(
    player => player.id !== event.fromPlayerId && player.team === event.team
  );

  return (
    <Sheet
      open
      title={`Puck action ${index + 1} — ${title}`}
      description={`Released at ${(departure * duration).toFixed(1)}s, arrives at ${(
        arrival * duration
      ).toFixed(1)}s. The puck follows the drawn line exactly.`}
      onClose={commands.closeInspector}
    >
      {event.type !== 'pickup' && (
        <SheetSection title="Line shape">
          <div className="px-3 pb-2">
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Puck line shape">
              {(
                [
                  { shape: 'spline' as const, label: 'Curved', hint: 'Bends through each point' },
                  { shape: 'polyline' as const, label: 'Straight', hint: 'Sharp corners at each point' },
                ]
              ).map(option => (
                <button
                  key={option.shape}
                  type="button"
                  role="radio"
                  aria-checked={(event.shape ?? 'spline') === option.shape}
                  onClick={() => commands.setEventShape(event.id, option.shape)}
                  className="ui-chip touch-target h-auto flex-col items-start rounded-xl px-2 py-2 text-left"
                >
                  <span className="block text-[13px] font-semibold">{option.label}</span>
                  <span className="block text-[11px] leading-snug opacity-70">{option.hint}</span>
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5 text-[13px]">
              <span className="text-white/50">Bend points</span>
              <span className="font-bold text-app-text">{waypoints.length}</span>
            </div>

            {/* The puck flies the line, so the length of that line is a real
                number the coach may want, not decoration. */}
            <div className="mt-1.5 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5 text-[13px]">
              <span className="text-white/50">Puck travels</span>
              <span className="font-bold text-app-text">{Math.round(flightFeet)} ft</span>
            </div>

            <p className="ui-hint mt-1.5">
              Drag a gold handle on the rink to bend the line. Tap a “+” to add a bend point, or tap
              a bend point twice to remove it. Bending a line makes the puck travel further, so it
              takes longer to arrive.
            </p>

            {waypoints.length > 0 && (
              <button
                type="button"
                onClick={() => commands.removeEventWaypoint(event.id, waypoints.length - 1)}
                className="ui-btn touch-target mt-2 w-full"
              >
                Remove the last bend point
              </button>
            )}
          </div>
        </SheetSection>
      )}

      {event.type === 'pass' && (
        <>
          <SheetSection title="Pass style">
            <div className="px-3 pb-2">
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Pass style">
                {(
                  [
                    { value: 'tape' as const, label: 'Tape-to-Tape' },
                    { value: 'rim' as const, label: 'Rim / Bank' },
                    { value: 'saucer' as const, label: 'Saucer' },
                  ]
                ).map(option => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={(event.passStyle ?? 'tape') === option.value}
                    onClick={() => commands.updatePassStyle(event.id, option.value)}
                    className="ui-chip touch-target rounded-xl text-[12px]"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="ui-hint mt-1.5">
                Rim / Bank bends the puck off the nearest boards automatically; Saucer marks a lofted pass over sticks.
              </p>
            </div>
          </SheetSection>

          <SheetSection title="Outcome">
            <div className="px-3 pb-2">
              <div className="rounded-xl border border-app-border bg-white/5 px-3 py-2.5 text-[13px]">
                {event.catchResult ? 'Coach override' : 'Engine result'}:{' '}
                <span className="font-bold text-app-text">
                  {event.catchResult ?? engineOutcome ?? 'pending'}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Pass outcome">
                {(
                  [
                    { label: 'Auto', value: undefined },
                    { label: 'Caught', value: 'caught' as const },
                    { label: 'Missed', value: 'missed' as const },
                  ] as const
                ).map(option => (
                  <button
                    key={option.label}
                    type="button"
                    role="radio"
                    aria-checked={event.catchResult === option.value}
                    onClick={() => commands.updatePassResult(event.id, option.value)}
                    className="ui-chip touch-target rounded-xl"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </SheetSection>

          <SheetSection title="Receiver">
            <div className="grid grid-cols-4 gap-1.5 px-3 pb-2">
              {teammates.map(player => (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={player.id === event.toPlayerId}
                  onClick={() => commands.retargetPass(event.id, player.id)}
                  className="ui-chip touch-target rounded-xl px-1"
                >
                  #{player.number}
                </button>
              ))}
            </div>
          </SheetSection>
        </>
      )}

      {event.type === 'shot' && (
        <>
        <SheetSection title="Shot style">
          <div className="px-3 pb-2">
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Shot style">
              {(
                [
                  { value: 'standard' as const, label: 'Standard' },
                  { value: 'one-timer' as const, label: 'One-Timer' },
                  { value: 'screen-tip' as const, label: 'Screen / Tip' },
                ]
              ).map(option => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={(event.shotStyle ?? 'standard') === option.value}
                  onClick={() => commands.updateShotStyle(event.id, option.value)}
                  className="ui-chip touch-target rounded-xl text-[12px]"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </SheetSection>
        <SheetSection title="Where the shot is taken from">
          <div className="px-3 pb-2 space-y-2">
            <p className="ui-hint">
              Drag the <span className="font-semibold text-emerald-400">green handle</span> on the ice to move the release spot, or pick a spot below.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const targetNet = event.targetNet === 'L' || event.toPoint.x < RINK.centerX ? 'L' : 'R';
                  const x = targetNet === 'R' ? RINK.netRightX - 35 * FT : RINK.netLeftX + 35 * FT;
                  commands.setEventSource(event.id, { x, y: RINK.centerY });
                }}
                className="ui-btn touch-target"
              >
                High slot
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetNet = event.targetNet === 'L' || event.toPoint.x < RINK.centerX ? 'L' : 'R';
                  const x = targetNet === 'R' ? RINK.netRightX - 20 * FT : RINK.netLeftX + 20 * FT;
                  commands.setEventSource(event.id, { x, y: RINK.centerY });
                }}
                className="ui-btn touch-target"
              >
                Low slot
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetNet = event.targetNet === 'L' || event.toPoint.x < RINK.centerX ? 'L' : 'R';
                  const x = targetNet === 'R' ? RINK.netRightX - 31 * FT : RINK.netLeftX + 31 * FT;
                  commands.setEventSource(event.id, { x, y: RINK.centerY - 22 * FT });
                }}
                className="ui-btn touch-target"
              >
                Left circle
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetNet = event.targetNet === 'L' || event.toPoint.x < RINK.centerX ? 'L' : 'R';
                  const x = targetNet === 'R' ? RINK.netRightX - 31 * FT : RINK.netLeftX + 31 * FT;
                  commands.setEventSource(event.id, { x, y: RINK.centerY + 22 * FT });
                }}
                className="ui-btn touch-target"
              >
                Right circle
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetNet = event.targetNet === 'L' || event.toPoint.x < RINK.centerX ? 'L' : 'R';
                  const x = targetNet === 'R' ? RINK.netRightX - 60 * FT : RINK.netLeftX + 60 * FT;
                  commands.setEventSource(event.id, { x, y: RINK.centerY });
                }}
                className="ui-btn touch-target col-span-2"
              >
                Point (blue line)
              </button>
            </div>
          </div>
        </SheetSection>
        </>
      )}

      {event.type === 'shot' && (
        <SheetSection title="Result">
          <div className="px-3 pb-2">
            <div className="rounded-xl border border-app-orange/40 bg-app-orange/10 px-3 py-2.5 text-[13px] font-semibold text-app-orange">
              {event.result ? 'Coach override' : 'Engine result'}: {event.result ?? engineOutcome ?? 'pending'}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Shot result">
              {([undefined, ...SHOT_RESULTS] as const).map(result => (
                <button
                  key={result ?? 'auto'}
                  type="button"
                  role="radio"
                  aria-checked={event.result === result}
                  onClick={() => commands.updateShotResult(event.id, result)}
                  className="ui-chip touch-target rounded-xl capitalize"
                >
                  {result ?? 'auto'}
                </button>
              ))}
            </div>
          </div>
        </SheetSection>
      )}

      {event.type === 'dump' && (
        <SheetSection title="Assign a receiver">
          <p className="ui-hint px-3 pb-1">
            This action currently ends on open ice. Choose the teammate who should collect it.
          </p>
          <div className="grid grid-cols-4 gap-1.5 px-3 pb-2">
            {teammates.map(player => (
              <button
                key={player.id}
                type="button"
                onClick={() => commands.convertDumpToPass(event.id, player.id)}
                className="ui-btn touch-target px-1 border-app-gold/40 text-app-gold"
              >
                #{player.number}
              </button>
            ))}
          </div>
        </SheetSection>
      )}

      
      {/* Action Timing Section (When shot or pass is sent) */}
      <SheetSection title={event.type === 'shot' ? 'When the shot is taken' : 'When the pass is sent'}>
        <div className="px-3 pb-3 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-app-cyan/30 bg-app-cyan/10 px-3 py-2 text-app-cyan">
            <span className="text-[12px] font-semibold">Release time</span>
            <span className="font-mono text-[14px] font-bold">
              {currentSeconds}s
              <span className="ml-1 text-[11px] font-normal text-white/60">
                ({Math.round(currentAt * 100)}% of drill)
              </span>
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-white/50 font-medium">
              <span>Start (0.0s)</span>
              <span>Halfway</span>
              <span>Finish ({totalDuration.toFixed(0)}s)</span>
            </div>
            <input
              type="range"
              min="0.05"
              max="0.95"
              step="0.01"
              value={currentAt}
              onChange={e => {
                const nextAt = parseFloat(e.target.value);
                commands.setEventTiming(event.id, nextAt, syncWithRoute);
              }}
              className="w-full accent-app-cyan cursor-pointer"
              aria-label="Adjust when the action is sent"
            />
          </div>

          {/* Fine tune buttons */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                const step = 0.5 / totalDuration;
                commands.setEventTiming(event.id, Math.max(0.05, currentAt - step), syncWithRoute);
              }}
              className="ui-btn touch-target flex-1"
            >
              0.5 s earlier
            </button>
            <button
              type="button"
              onClick={() => {
                const step = 0.5 / totalDuration;
                commands.setEventTiming(event.id, Math.min(0.95, currentAt + step), syncWithRoute);
              }}
              className="ui-btn touch-target flex-1"
            >
              0.5 s later
            </button>
          </div>

          {/* Quick presets */}
          <div>
            <div className="ui-label mb-1.5">
              Quick timing
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => commands.setEventTiming(event.id, 0.08, syncWithRoute)}
                className="ui-btn touch-target justify-start text-left"
              >
                Start of drill (0.5 s)
              </button>
              <button
                type="button"
                onClick={() => commands.setEventTiming(event.id, 0.25, syncWithRoute)}
                className="ui-btn touch-target justify-start text-left"
              >
                Early (25%)
              </button>
              <button
                type="button"
                onClick={() => commands.setEventTiming(event.id, 0.50, syncWithRoute)}
                className="ui-btn touch-target justify-start text-left"
              >
                Halfway (50%)
              </button>
              <button
                type="button"
                onClick={() => commands.setEventTiming(event.id, 0.75, syncWithRoute)}
                className="ui-btn touch-target justify-start text-left"
              >
                Late (75%)
              </button>
            </div>
          </div>

          {/* Route Sync Checkbox if sender has a route */}
          {hasSenderRoute && (
            <label className="ui-hint flex cursor-pointer items-center gap-2 pt-1">
              <input
                type="checkbox"
                checked={syncWithRoute}
                onChange={e => setSyncWithRoute(e.target.checked)}
                className="rounded accent-app-cyan"
              />
              <span>Sync release spot along skater's route</span>
            </label>
          )}
        </div>
      </SheetSection>

      <div className="px-3 py-3">
        <button
          type="button"
          onClick={() => commands.removeEvent(event.id)}
          className="ui-btn ui-btn-danger touch-target w-full"
        >
          Remove this puck action
        </button>
      </div>
    </Sheet>
  );
}
