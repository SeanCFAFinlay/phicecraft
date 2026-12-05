// ============================================================================
// AUTHORING COMMANDS
//
// Every hockey edit in the app funnels through here: the canvas, the toolbar,
// the inspectors, the keyboard, and the menus. Rules live in `src/engine`, and
// this layer is what applies them consistently, records the undo boundary, and
// tells the user what happened.
// ============================================================================

import type {
  CoachMarker,
  CurveShape,
  Drill,
  DrillAnnotation,
  DrillEvent,
  DumpEvent,
  EquipmentItem,
  EquipmentKind,
  ID,
  PassEvent,
  PassStyle,
  Player,
  Point,
  ShotEvent,
  ShotStyle,
  SkatePath,
  Team,
} from '@/core/types';
import type { Zone } from '@/camera/cameraMath';
import {
  createCoach,
  createPlayer,
  createSkatePath,
  nextGoalieNumber,
  nextPlayerNumber,
} from '@/engine/drill';
import { getFormationPreset, type PlayFormationPreset } from '@/engine/formations';
import { findOptimalPassTiming, polishDrill as runDrillPolish } from '@/engine/drillPolish';
import type { TacticalStampId } from '@/engine/drillVariations';
import {
  attackingNetFor,
  authoredEvents,
  canAddEvents,
  getCurrentPuckHolder,
  teamForDefendedNet,
  netSideForPoint,
  validatePass,
  validateShot,
} from '@/engine/puck';
import { closestPointOnPolyline, constrainToRink, distance, isInsideRink } from '@/utils/geometry';
import {
  MAX_COMFORTABLE_CONTROLS,
  MIN_CONTROLS,
  ROUTE_CONTROL_TARGET,
  insertControl,
  moveControl,
  removeControl,
  pointAtProgress,
  simplifyToControls,
} from '@/utils/curves';
import { measureFlight } from '@/sim/flightPath';
import { IMPORT_LIMITS } from '@/persistence/schema';
import { generateId } from '@/utils/id';
import { DEFAULT_DRILL_DURATION, PLAYER_RADIUS, RINK_CENTER_X } from '@/core/constants';
import { compileDrill } from '@/sim/compileDrill';
import {
  getAuthoredPassInterception,
  getAuthoredPlayerBlade,
  getAuthoredPuck,
  getAuthoredReleaseProgress,
} from '@/sim/authoring';
import { CONFIRMATIONS } from './confirmations';
import { pendingActionEquals } from '@/core/state';
import { done, failed, rejected, type AuthoringCommands, type CommandHost, type CommandResult } from './commandTypes';

/** A puck line bent through more than this is a scribble, not a drill. */
const MAX_EVENT_WAYPOINTS = IMPORT_LIMITS.maxWaypointsPerEvent;

/** Keep authored objects this far off the boards so they stay grabbable. */
export const RINK_MARGIN = PLAYER_RADIUS;

export function createAuthoringCommands(host: CommandHost): AuthoringCommands {
  const { dispatch, getState, notify } = host;

  const reject = (reason: string): CommandResult<never> => {
    notify.toast({ message: reason, type: 'warning', dedupeKey: `reject:${reason}` });
    return rejected(reason);
  };

  const findPlayer = (id: ID): Player | undefined =>
    getState().drill.players.find(player => player.id === id);

  const findRoute = (id: ID): SkatePath | undefined =>
    getState().drill.skatePaths.find(route => route.id === id);

  const findEvent = (id: ID): DrillEvent | undefined =>
    getState().drill.events.find(event => event.id === id);

  /**
   * Apply a geometry change to a puck line, re-timing its arrival so the puck
   * keeps the speed it was authored at.
   *
   * Scaling the existing flight window by the length ratio - rather than
   * recomputing from a nominal puck speed - preserves whatever pace the author
   * or the interception solver originally chose, and only charges for the
   * extra distance the new shape adds.
   */
  function applyEventGeometry(
    event: DrillEvent,
    changes: { fromPoint?: Point; toPoint?: Point; waypoints?: Point[]; shape?: CurveShape; at?: number; arrivalAt?: number }
  ): void {
    const shape = changes.shape ?? event.shape ?? 'spline';
    const waypoints = changes.waypoints ?? event.waypoints ?? [];
    const fromPoint = changes.fromPoint ?? event.fromPoint;
    const toPoint = changes.toPoint ?? event.toPoint;
    const at = changes.at ?? event.at;

    const before = measureFlight(
      event.fromPoint,
      event.waypoints ?? [],
      event.toPoint,
      event.shape ?? 'spline'
    );
    const after = measureFlight(fromPoint, waypoints, toPoint, shape);

    let arrivalAt = changes.arrivalAt;
    const oldAt = event.at ?? at;
    if (
      arrivalAt === undefined &&
      at !== undefined &&
      oldAt !== undefined &&
      event.arrivalAt !== undefined &&
      before > 1e-6 &&
      event.arrivalAt > oldAt
    ) {
      const window = event.arrivalAt - oldAt;
      arrivalAt = Math.min(1, Math.max(at + 0.005, at + window * (after / before)));
    }

    dispatch({
      type: 'UPDATE_EVENT_GEOMETRY',
      id: event.id,
      ...changes,
      fromPoint,
      toPoint,
      waypoints: changes.waypoints,
      at,
      arrivalAt,
    });
  }

  // --------------------------------------------------------------------------
  // Event authoring helpers
  //
  // Ported verbatim from the old hook so the deterministic release/arrival
  // timing the simulation depends on is unchanged - only the call path moved.
  // --------------------------------------------------------------------------

  /**
   * The drill's compiled length in seconds. Read from the engine rather than
   * from playback state, so authoring a shot does not depend on whether the
   * playhead has ever been moved.
   */
  function drillDurationSeconds(): number {
    const duration = compileDrill(getState().drill).durationSeconds;
    return duration > 0 ? duration : DEFAULT_DRILL_DURATION;
  }

  function releaseTimeFor(playerId: ID, authoredSource: Point, floor = 0.12): number {
    const { drill } = getState();
    const hasRoute = drill.skatePaths.some(path => path.ownerId === playerId);
    // The automatic finishing shot is the last event but not the last thing
    // the coach did. Timing off it would schedule every new pass after the
    // shot had already been taken.
    const previous = authoredEvents(drill.events);
    const previousArrival = previous.length
      ? previous[previous.length - 1].arrivalAt ?? 0
      : 0;
    const release = hasRoute
      ? getAuthoredReleaseProgress(drill, playerId, authoredSource)
      : Math.max(floor, previousArrival + 0.04);
    return Math.min(0.94, Math.max(release, previousArrival + 0.04));
  }

  function buildPassEvent(fromPlayer: Player, toPlayer: Player, fromPoint?: Point): PassEvent {
    const { drill } = getState();
    const authoredSource = fromPoint ?? { x: fromPlayer.x, y: fromPlayer.y };
    const baseAt = releaseTimeFor(fromPlayer.id, authoredSource);

    // When the coach taps a teammate without pinning an exact drag origin,
    // snap-to-stride automatically chooses the clearest passing window along
    // moving routes so passes connect cleanly in motion.
    const receiverHasRoute = drill.skatePaths.some(p => p.ownerId === toPlayer.id);
    const passerHasRoute = drill.skatePaths.some(p => p.ownerId === fromPlayer.id);
    if (!fromPoint && (receiverHasRoute || passerHasRoute)) {
      const optimal = findOptimalPassTiming(drill, fromPlayer.id, toPlayer.id, baseAt);
      return {
        id: generateId(),
        type: 'pass',
        fromPlayerId: fromPlayer.id,
        toPlayerId: toPlayer.id,
        fromPoint: optimal.fromPoint,
        toPoint: optimal.toPoint,
        team: fromPlayer.team,
        at: optimal.at,
        arrivalAt: optimal.arrivalAt,
      };
    }

    const source = getAuthoredPlayerBlade(drill, fromPlayer.id, baseAt) ?? authoredSource;
    const interception = getAuthoredPassInterception(drill, source, toPlayer.id, baseAt) ?? {
      toPoint: { x: toPlayer.x, y: toPlayer.y },
      arrivalAt: Math.min(0.98, baseAt + 0.08),
    };

    return {
      id: generateId(),
      type: 'pass',
      fromPlayerId: fromPlayer.id,
      toPlayerId: toPlayer.id,
      fromPoint: source,
      toPoint: interception.toPoint,
      team: fromPlayer.team,
      at: baseAt,
      arrivalAt: interception.arrivalAt,
    };
  }

  // --------------------------------------------------------------------------
  // Commands
  // --------------------------------------------------------------------------

  return {
    setTool(tool) {
      dispatch({ type: 'SET_TOOL', tool });
      dispatch({ type: 'CANCEL_PENDING_ACTION' });
    },

    setEditorStep(step) {
      dispatch({ type: 'SET_EDITOR_STEP', step });
    },

    selectPlayer(id) {
      dispatch({ type: 'SELECT_PLAYER', id });
      if (id === null) dispatch({ type: 'CLOSE_INSPECTOR' });
    },

    selectEvent(id) {
      dispatch({ type: 'SELECT_EVENT', id });
      if (id === null) dispatch({ type: 'CLOSE_INSPECTOR' });
    },

    selectCoach(id: ID | null) {
      dispatch({ type: 'SELECT_COACH', id });
      if (id === null) dispatch({ type: 'CLOSE_INSPECTOR' });
    },

    selectEquipment(id: ID | null) {
      dispatch({ type: 'SELECT_EQUIPMENT', id });
      if (id === null) dispatch({ type: 'CLOSE_INSPECTOR' });
    },

    openPlayerInspector(id) {
      dispatch({ type: 'SELECT_PLAYER', id });
      dispatch({ type: 'OPEN_INSPECTOR', target: { kind: 'player', playerId: id } });
    },

    openEventInspector(id) {
      dispatch({ type: 'SELECT_EVENT', id });
      dispatch({ type: 'OPEN_INSPECTOR', target: { kind: 'event', eventId: id } });
    },

    closeInspector() {
      dispatch({ type: 'CLOSE_INSPECTOR' });
    },

    setPendingAction(action) {
      if (pendingActionEquals(getState().pendingAction, action)) return;
      dispatch({ type: 'SET_PENDING_ACTION', action });
    },

    cancelPendingAction() {
      const { pendingAction } = getState();
      if (pendingAction.kind === 'none') return;
      dispatch({ type: 'CANCEL_PENDING_ACTION' });
      host.announce('Action cancelled');
    },

    // ------------------------------------------------------------------------
    // Players and coaches
    // ------------------------------------------------------------------------

    addPlayer(point, kind) {
      const state = getState();
      const position = constrainToRink(point, RINK_MARGIN);

      // A goalie belongs to whichever team defends the end they were placed
      // in. This is the same convention the default lineup uses.
      const team: Team = kind === 'goalie' ? teamForDefendedNet(netSideForPoint(position)) : kind;
      const number =
        kind === 'goalie'
          ? nextGoalieNumber(state.drill.players, team)
          : nextPlayerNumber(state.drill.players, team);

      const player = createPlayer(
        position.x,
        position.y,
        team,
        number,
        kind === 'goalie' ? 'G' : 'F'
      );

      dispatch({ type: 'ADD_PLAYER', player });
      notify.toast({
        message:
          kind === 'goalie'
            ? `Goalie #${number} placed in the ${team} end`
            : `${team === 'home' ? 'Home' : 'Away'} #${number} placed`,
        type: 'success',
        dedupeKey: `placed:${player.id}`,
      });
      return done(player.id);
    },

    async removePlayer(id) {
      const player = findPlayer(id);
      if (!player) return rejected('That player is no longer on the ice.');

      const confirmed = await host.confirm({
        ...CONFIRMATIONS.removePlayer,
        title: `Remove #${player.number}?`,
      });
      if (!confirmed) return { status: 'cancelled' };

      dispatch({ type: 'REMOVE_PLAYER', id });
      dispatch({ type: 'CLOSE_INSPECTOR' });
      notify.toast({ message: `#${player.number} removed`, type: 'success' });
      return done();
    },

    beginPlayerMove(id) {
      if (!findPlayer(id)) return rejected('That player is no longer on the ice.');
      // One undo entry for the whole gesture, recorded before the first move.
      dispatch({ type: 'PUSH_UNDO' });
      dispatch({ type: 'SET_PENDING_ACTION', action: { kind: 'move-player', playerId: id } });
      return done();
    },

    movePlayerTo(id, x, y) {
      const position = constrainToRink({ x, y }, RINK_MARGIN);
      dispatch({ type: 'MOVE_PLAYER', id, x: position.x, y: position.y });
      return done();
    },

    async setPuckCarrier(id) {
      const state = getState();
      const player = findPlayer(id);
      if (!player) return rejected('That player is no longer on the ice.');

      if (state.drill.events.length > 0) {
        const confirmed = await host.confirm({
          ...CONFIRMATIONS.restartPossession,
          title: `Give the puck to #${player.number}?`,
        });
        if (!confirmed) return { status: 'cancelled' };
        dispatch({ type: 'CLEAR_PUCK_ACTIONS' });
      }

      dispatch({ type: 'SET_PUCK_CARRIER', id });
      notify.toast({ message: `#${player.number} starts with the puck`, type: 'success' });
      return done();
    },

    updatePlayerVisual(id, visual) {
      dispatch({ type: 'UPDATE_PLAYER_VISUAL', id, visual });
    },

    updatePlayerIdentity(id, identity) {
      dispatch({ type: 'UPDATE_PLAYER_IDENTITY', id, ...identity, name: identity.name ?? '' });
    },

    setCoaching(coaching) {
      dispatch({ type: 'SET_COACHING', coaching });
    },

    setJersey(team, hex) {
      dispatch({ type: 'SET_JERSEY', team, hex });
    },

    setFinishPolicy(policy) {
      dispatch({ type: 'SET_FINISH_POLICY', policy });
    },

    setPace(pace) {
      dispatch({ type: 'SET_PACE', pace });
    },

    guide(message) {
      notify.toast({ message, type: 'info', dedupeKey: `guide:${message}` });
      host.announce(message);
    },

    swapJerseys() {
      dispatch({ type: 'SWAP_JERSEYS' });
      notify.toast({ message: 'Team colours swapped', type: 'success', dedupeKey: 'swap-jerseys' });
    },

    addCoach(point) {
      const position = constrainToRink(point, RINK_MARGIN);
      const coach: CoachMarker = createCoach(position.x, position.y);
      dispatch({ type: 'ADD_COACH', coach });
      notify.toast({ message: 'Coach placed', type: 'success', dedupeKey: `coach:${coach.id}` });
      return done(coach.id);
    },

    moveCoach(id, x, y) {
      const position = constrainToRink({ x, y }, RINK_MARGIN);
      dispatch({ type: 'PUSH_UNDO' });
      dispatch({ type: 'MOVE_COACH', id, x: position.x, y: position.y });
    },

    removeCoach(id) {
      dispatch({ type: 'REMOVE_COACH', id });
      dispatch({ type: 'SELECT_COACH', id: null });
      notify.toast({ message: 'Coach removed', type: 'success' });
      return done();
    },

    addEquipment(kind: EquipmentKind, point: Point) {
      const position = constrainToRink(point, RINK_MARGIN);
      const item: EquipmentItem = {
        id: `equip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        position,
      };
      dispatch({ type: 'ADD_EQUIPMENT', item });
      const label = kind === 'mini-net' ? 'Mini net' : kind.charAt(0).toUpperCase() + kind.slice(1);
      notify.toast({ message: `${label} placed`, type: 'success', dedupeKey: `equip:${item.id}` });
      return done(item.id);
    },

    moveEquipment(id, x, y) {
      const position = constrainToRink({ x, y }, RINK_MARGIN);
      dispatch({ type: 'PUSH_UNDO' });
      dispatch({ type: 'MOVE_EQUIPMENT', id, x: position.x, y: position.y });
    },

    removeEquipment(id) {
      dispatch({ type: 'REMOVE_EQUIPMENT', id });
      notify.toast({ message: 'Equipment removed', type: 'success' });
      return done();
    },

    clearEquipment() {
      const state = getState();
      const count = (state.drill.equipment ?? []).length;
      if (count === 0) return rejected('No equipment on the ice to clear.');
      dispatch({ type: 'CLEAR_EQUIPMENT' });
      notify.toast({ message: `Cleared ${count} equipment item${count > 1 ? 's' : ''}`, type: 'success' });
      return done(count);
    },

    clearOpponents() {
      const state = getState();
      const awayPlayers = state.drill.players.filter(p => p.team === 'away');
      if (awayPlayers.length === 0) return rejected('No opposing players to clear.');
      dispatch({ type: 'CLEAR_OPPONENTS' });
      notify.toast({ message: `Removed ${awayPlayers.length} opposing player${awayPlayers.length > 1 ? 's' : ''}`, type: 'success' });
      return done(awayPlayers.length);
    },

    removeSelected() {
      const state = getState();
      const { selectedPlayerId, selectedCoachId, selectedEquipmentId, selectedEventId } = state.selection;
      if (selectedPlayerId) {
        void this.removePlayer(selectedPlayerId);
        return done();
      }
      if (selectedCoachId) {
        return this.removeCoach(selectedCoachId);
      }
      if (selectedEquipmentId) {
        return this.removeEquipment(selectedEquipmentId);
      }
      if (selectedEventId) {
        return this.removeEvent(selectedEventId);
      }
      return rejected('Nothing is currently selected to remove.');
    },

    // ------------------------------------------------------------------------
    // Routes
    // ------------------------------------------------------------------------

    commitRoute(ownerId, rawPoints, mode) {
      const owner = findPlayer(ownerId);
      if (!owner) return rejected('That player is no longer on the ice.');
      if (rawPoints.length < 2) return rejected('That route was too short to keep.');

      const pending = getState().pendingAction;
      const effectiveMode = mode ?? (pending?.kind === 'draw-route' ? pending.mode : undefined) ?? 'skate';

      // Hundreds of raw pointer samples become a handful of CONTROL POINTS,
      // every one of which is a grabbable handle. The route is stored as that
      // control polygon; its shape decides how it is drawn and skated.
      const points = simplifyToControls(rawPoints, ROUTE_CONTROL_TARGET).map(point =>
        constrainToRink(point, RINK_MARGIN)
      );
      const path: SkatePath = createSkatePath(ownerId, owner.team, points, effectiveMode);

      dispatch({ type: 'ADD_SKATE_PATH', path });
      dispatch({ type: 'SELECT_PLAYER', id: ownerId });
      dispatch({ type: 'CANCEL_PENDING_ACTION' });
      notify.toast({
        message: `${effectiveMode === 'backward' ? 'Backward route' : effectiveMode === 'glide' ? 'Glide route' : 'Route'} drawn for #${owner.number}. Drag the dots to reshape it.`,
        type: 'success',
        dedupeKey: 'route-drawn',
      });
      return done(path.id);
    },

    // ------------------------------------------------------------------------
    // Reshaping a route after it is drawn
    //
    // `points` is the stored control polygon, so these move exactly the point
    // the author grabbed. The previous implementation resampled five proxy
    // handles and, on drag, replaced the whole route with a five-point smooth -
    // adjusting a route destroyed it.
    // ------------------------------------------------------------------------

    moveRouteControl(pathId, index, to) {
      const path = findRoute(pathId);
      if (!path) return rejected('That route is no longer on the ice.');
      if (index <= 0 || index >= path.points.length) {
        // Index 0 is pinned to the player: a route has to start where they do.
        return rejected('That point cannot be moved.');
      }

      dispatch({
        type: 'UPDATE_SKATE_POINTS',
        id: pathId,
        points: moveControl(path.points, index, constrainToRink(to, RINK_MARGIN)),
      });
      return done();
    },

    insertRouteControl(pathId, index, at) {
      const path = findRoute(pathId);
      if (!path) return rejected('That route is no longer on the ice.');

      dispatch({ type: 'PUSH_UNDO' });
      dispatch({
        type: 'UPDATE_SKATE_POINTS',
        id: pathId,
        points: insertControl(path.points, index, constrainToRink(at, RINK_MARGIN)),
      });
      return done();
    },

    removeRouteControl(pathId, index) {
      const path = findRoute(pathId);
      if (!path) return rejected('That route is no longer on the ice.');
      if (path.points.length <= MIN_CONTROLS) {
        return reject('A route needs at least two points.');
      }
      if (index <= 0) return rejected('The starting point cannot be removed.');

      dispatch({ type: 'PUSH_UNDO' });
      dispatch({ type: 'UPDATE_SKATE_POINTS', id: pathId, points: removeControl(path.points, index) });
      return done();
    },

    setRouteShape(pathId, shape) {
      const path = findRoute(pathId);
      if (!path) return rejected('That route is no longer on the ice.');
      if ((path.shape ?? 'spline') === shape) return done();

      dispatch({ type: 'UPDATE_SKATE_PATH', id: pathId, updates: { shape } });
      notify.toast({
        message: shape === 'spline' ? 'Route curves through its points' : 'Route runs straight between its points',
        type: 'info',
        duration: 2200,
        dedupeKey: `route-shape:${shape}`,
      });
      return done();
    },

    simplifyRoute(pathId) {
      const path = findRoute(pathId);
      if (!path) return rejected('That route is no longer on the ice.');
      if (path.points.length <= MAX_COMFORTABLE_CONTROLS) {
        return reject('That route already has a handful of editable points.');
      }

      const before = path.points.length;
      const simplified = simplifyToControls(path.points);
      dispatch({ type: 'PUSH_UNDO' });
      dispatch({
        type: 'UPDATE_SKATE_POINTS',
        id: pathId,
        points: simplified,
      });
      notify.toast({
        message: `Route reduced from ${before} points to ${simplified.length} editable ones`,
        type: 'success',
      });
      return done();
    },

    updateRouteStyle(pathId, updates) {
      const path = findRoute(pathId);
      if (!path) return;
      dispatch({
        type: 'UPDATE_SKATE_PATH',
        id: pathId,
        updates: { mode: updates.mode ?? path.mode ?? 'skate', finish: updates.finish ?? path.finish ?? 'stop' },
      });
    },

    removeRoute(pathId) {
      dispatch({ type: 'REMOVE_SKATE_PATH', id: pathId });
      notify.toast({ message: 'Route removed', type: 'success' });
      return done();
    },

    // ------------------------------------------------------------------------
    // Puck actions
    // ------------------------------------------------------------------------

    requestPass(fromPlayerId, toPlayerId, options) {
      const state = getState();
      const fromPlayer = findPlayer(fromPlayerId);
      const toPlayer = findPlayer(toPlayerId);
      if (!fromPlayer || !toPlayer) return reject('That pass no longer has both players.');

      const validation = validatePass(fromPlayer, toPlayer, state.drill.players, state.drill.events);
      if (!validation.valid) return reject(validation.error!);

      dispatch({ type: 'ADD_PASS', event: buildPassEvent(fromPlayer, toPlayer, options?.fromPoint) });
      dispatch({ type: 'CANCEL_PENDING_ACTION' });
      // The receiver now has the puck, so selecting them leaves the chip's
      // Pass and Shoot buttons pointed at the next link in the chain. Building
      // a four-pass drill is then four taps of Pass, not four trips through a
      // sheet to find the carrier again.
      dispatch({ type: 'SELECT_PLAYER', id: toPlayerId });

      notify.toast({
        message: `Pass to #${toPlayer.number}`,
        type: 'success',
        dedupeKey: `pass:${fromPlayerId}:${toPlayerId}`,
      });
      return done();
    },

    requestShot(fromPlayerId, target, fromPoint?) {
      const state = getState();
      const fromPlayer = findPlayer(fromPlayerId);
      if (!fromPlayer) return reject('That shooter is no longer on the ice.');

      const validation = validateShot(fromPlayer, state.drill.players, state.drill.events);
      if (!validation.valid) return reject(validation.error!);

      const route = state.drill.skatePaths.find(path => path.ownerId === fromPlayerId);
      let source: Point;
      let at: number;

      if (fromPoint) {
        const constrained = constrainToRink(fromPoint, RINK_MARGIN);
        if (route && route.points.length >= 2) {
          const closest = closestPointOnPolyline(route.points, constrained);
          if (closest.distance < 25) {
            at = getAuthoredReleaseProgress(state.drill, fromPlayerId, closest.point);
            source = getAuthoredPlayerBlade(state.drill, fromPlayerId, at) ?? closest.point;
          } else {
            const newPoints = [...route.points.slice(0, -1), constrained];
            dispatch({ type: 'UPDATE_SKATE_POINTS', id: route.id, points: newPoints });
            at = releaseTimeFor(fromPlayerId, constrained);
            source = constrained;
          }
        } else {
          dispatch({ type: 'MOVE_PLAYER', id: fromPlayerId, x: constrained.x, y: constrained.y });
          at = releaseTimeFor(fromPlayerId, constrained);
          source = constrained;
        }
      } else {
        const authoredSource = route?.points.length
          ? route.points[route.points.length - 1]
          : { x: fromPlayer.x, y: fromPlayer.y };
        at = releaseTimeFor(fromPlayerId, authoredSource);
        source = getAuthoredPlayerBlade(state.drill, fromPlayerId, at) ?? authoredSource;
      }

      const flight = Math.max(0.025, distance(source, target) / 5 / 75 / drillDurationSeconds());

      dispatch({
        type: 'ADD_SHOT',
        event: {
          id: generateId(),
          type: 'shot',
          fromPlayerId,
          fromPoint: source,
          toPoint: target,
          targetNet: target.x < RINK_CENTER_X ? 'L' : 'R',
          team: fromPlayer.team,
          at,
          arrivalAt: Math.min(1, at + flight),
        },
      });
      dispatch({ type: 'CANCEL_PENDING_ACTION' });
      notify.toast({ message: 'Shot on net', type: 'success', dedupeKey: `shot:${fromPlayerId}` });
      return done();
    },

    requestDump(fromPlayerId, target, fromPoint) {
      const state = getState();
      const fromPlayer = findPlayer(fromPlayerId);
      if (!fromPlayer) return reject('That player is no longer on the ice.');
      if (!canAddEvents(state.drill.events)) {
        return reject('This drill already ends with a shot or dump. Undo it to continue.');
      }

      const authoredSource = fromPoint ?? { x: fromPlayer.x, y: fromPlayer.y };
      const at = releaseTimeFor(fromPlayerId, authoredSource);
      const source = getAuthoredPlayerBlade(state.drill, fromPlayerId, at) ?? authoredSource;
      const landing = constrainToRink(target, RINK_MARGIN);
      const flight = Math.max(0.035, distance(source, landing) / 5 / 50 / drillDurationSeconds());

      dispatch({
        type: 'ADD_DUMP',
        event: {
          id: generateId(),
          type: 'dump',
          fromPlayerId,
          fromPoint: source,
          toPoint: landing,
          targetNet: 'dump',
          team: fromPlayer.team,
          at,
          arrivalAt: Math.min(1, at + flight),
        },
      });
      dispatch({ type: 'CANCEL_PENDING_ACTION' });
      notify.toast({
        message: 'Puck sent to open ice — assign a receiver from the event details',
        type: 'success',
        dedupeKey: `dump:${fromPlayerId}`,
      });
      return done();
    },

    requestPickup(playerId) {
      const state = getState();
      const player = findPlayer(playerId);
      if (!player) return reject('That player is no longer on the ice.');

      const last = state.drill.events[state.drill.events.length - 1];
      if (!last) return reject('There is no loose puck to recover yet.');

      // Walk the authored timeline for the moment this skater is closest to
      // the loose puck; if they never get near it, say so rather than
      // inventing a teleport.
      const searchStart = Math.min(0.96, (last.arrivalAt ?? 0.72) + 0.01);
      let best: { at: number; puck: Point; stick: Point; gap: number } | null = null;

      for (let sample = 0; sample <= 48; sample++) {
        const at = searchStart + (0.98 - searchStart) * (sample / 48);
        const puck = getAuthoredPuck(state.drill, at);
        if (!puck || puck.state !== 'loose') continue;
        const stick = getAuthoredPlayerBlade(state.drill, playerId, at) ?? { x: player.x, y: player.y };
        const gap = distance(puck, stick);
        if (!best || gap < best.gap) best = { at, puck: { x: puck.x, y: puck.y }, stick, gap };
      }

      if (!best || best.gap > 32) {
        return reject(
          `#${player.number} cannot reach the puck. Draw their route through the loose puck first.`
        );
      }

      const arrivalAt = Math.min(0.995, best.at + 0.02);
      dispatch({
        type: 'ADD_PICKUP',
        event: {
          id: generateId(),
          type: 'pickup',
          fromPlayerId: playerId,
          fromPoint: best.puck,
          toPoint: getAuthoredPlayerBlade(state.drill, playerId, arrivalAt) ?? best.stick,
          team: player.team,
          at: best.at,
          arrivalAt,
        },
      });
      notify.toast({ message: `#${player.number} recovers the puck`, type: 'success' });
      return done();
    },

    retargetPass(eventId, receiverId) {
      const state = getState();
      const existing = state.drill.events.find(event => event.id === eventId);
      const receiver = findPlayer(receiverId);
      if (!existing || existing.type !== 'pass' || !receiver) {
        return reject('That receiver is not available for this pass.');
      }
      const passer = findPlayer(existing.fromPlayerId);
      if (!passer) return reject('That pass no longer has a passer.');

      // The same-team rule applies here exactly as it does to a fresh pass.
      const validation = validatePass(
        passer,
        receiver,
        state.drill.players,
        state.drill.events.filter(event => event.id !== eventId)
      );
      if (!validation.valid) return reject(validation.error!);

      const at = existing.at ?? 0.5;
      const interception = getAuthoredPassInterception(state.drill, existing.fromPoint, receiver.id, at) ?? {
        toPoint: { x: receiver.x, y: receiver.y },
        arrivalAt: Math.min(0.98, at + 0.08),
      };

      dispatch({
        type: 'RETARGET_PASS',
        event: {
          ...existing,
          toPlayerId: receiver.id,
          toPoint: interception.toPoint,
          arrivalAt: interception.arrivalAt,
          catchResult: undefined,
          catchQuality: undefined,
        },
      });
      notify.toast({ message: `Receiver changed to #${receiver.number}`, type: 'success' });
      return done();
    },

    convertDumpToPass(eventId, receiverId) {
      const state = getState();
      const existing = state.drill.events.find(event => event.id === eventId);
      const receiver = findPlayer(receiverId);
      if (!existing || existing.type !== 'dump' || !receiver) {
        return reject('That receiver is not available for this puck action.');
      }
      const passer = findPlayer(existing.fromPlayerId);
      if (!passer) return reject('That action no longer has a source player.');

      const validation = validatePass(
        passer,
        receiver,
        state.drill.players,
        state.drill.events.filter(event => event.id !== eventId)
      );
      if (!validation.valid) return reject(validation.error!);

      const at = existing.at ?? 0.5;
      const interception = getAuthoredPassInterception(state.drill, existing.fromPoint, receiver.id, at) ?? {
        toPoint: { x: receiver.x, y: receiver.y },
        arrivalAt: Math.min(0.98, at + 0.08),
      };

      dispatch({
        type: 'CONVERT_DUMP_TO_PASS',
        event: {
          id: existing.id,
          type: 'pass',
          fromPlayerId: existing.fromPlayerId,
          toPlayerId: receiver.id,
          fromPoint: existing.fromPoint,
          toPoint: interception.toPoint,
          team: existing.team,
          at,
          arrivalAt: interception.arrivalAt,
        },
      });
      notify.toast({ message: `#${receiver.number} will collect it`, type: 'success' });
      return done();
    },

    removeEvent(eventId) {
      const event = getState().drill.events.find(item => item.id === eventId);
      if (!event) return rejected('That puck action is already gone.');
      dispatch({ type: 'REMOVE_EVENT', id: eventId });
      dispatch({ type: 'CLOSE_INSPECTOR' });
      notify.toast({ message: `${event.type} removed`, type: 'success' });
      return done();
    },

    updatePassResult(eventId, result) {
      dispatch({ type: 'UPDATE_PASS_RESULT', id: eventId, result });
    },

    updateShotResult(eventId, result) {
      dispatch({ type: 'UPDATE_SHOT_RESULT', id: eventId, result });
    },

    // ------------------------------------------------------------------------
    // Reshaping a puck line after it is authored
    //
    // Waypoints are simulated, not decorative: the puck walks the arc length
    // of the drawn curve, so every one of these re-times the event's arrival
    // to keep the puck travelling at the speed it was authored with.
    // ------------------------------------------------------------------------

    moveEventWaypoint(eventId, index, to) {
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');

      const waypoints = event.waypoints ?? [];
      if (index < 0 || index >= waypoints.length) return rejected('That point cannot be moved.');

      const next = moveControl(waypoints, index, constrainToRink(to, RINK_MARGIN));
      applyEventGeometry(event, { waypoints: next });
      return done();
    },

    setEventSource(eventId, from) {
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');

      const constrained = constrainToRink(from, RINK_MARGIN);
      const state = getState();
      const shooter = findPlayer(event.fromPlayerId);

      dispatch({ type: 'PUSH_UNDO' });

      if (shooter) {
        const route = state.drill.skatePaths.find(path => path.ownerId === shooter.id);
        if (route && route.points.length >= 2) {
          const closest = closestPointOnPolyline(route.points, constrained);
          if (closest.distance < 25) {
            const at = getAuthoredReleaseProgress(state.drill, shooter.id, closest.point);
            const bladePos = getAuthoredPlayerBlade(state.drill, shooter.id, at) ?? closest.point;
            const flight = Math.max(0.025, distance(bladePos, event.toPoint) / 5 / 75 / drillDurationSeconds());
            applyEventGeometry(event, {
              fromPoint: bladePos,
              at,
              arrivalAt: Math.min(1, at + flight),
            });
          } else {
            const newPoints = [...route.points.slice(0, -1), constrained];
            dispatch({ type: 'UPDATE_SKATE_POINTS', id: route.id, points: newPoints });
            const at = releaseTimeFor(shooter.id, constrained);
            const flight = Math.max(0.025, distance(constrained, event.toPoint) / 5 / 75 / drillDurationSeconds());
            applyEventGeometry(event, {
              fromPoint: constrained,
              at,
              arrivalAt: Math.min(1, at + flight),
            });
          }
          notify.toast({ message: 'Shot origin adjusted', type: 'success' });
          return done();
        } else {
          dispatch({ type: 'MOVE_PLAYER', id: shooter.id, x: constrained.x, y: constrained.y });
          const flight = Math.max(0.025, distance(constrained, event.toPoint) / 5 / 75 / drillDurationSeconds());
          applyEventGeometry(event, {
            fromPoint: constrained,
            arrivalAt: Math.min(1, (event.at ?? 0.12) + flight),
          });
          notify.toast({ message: 'Shot origin adjusted', type: 'success' });
          return done();
        }
      }

      applyEventGeometry(event, { fromPoint: constrained });
      notify.toast({ message: 'Shot origin adjusted', type: 'success' });
      return done();
    },

    setEventTarget(eventId, to) {
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');
      if (event.type === 'pass') {
        // A pass ends on its receiver's blade; re-aim it by changing receiver.
        return rejected('A pass lands on its receiver — choose a different one instead.');
      }

      applyEventGeometry(event, { toPoint: constrainToRink(to, RINK_MARGIN) });
      return done();
    },

    insertEventWaypoint(eventId, index, at) {
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');

      const waypoints = event.waypoints ?? [];
      if (waypoints.length >= MAX_EVENT_WAYPOINTS) {
        return reject(`A puck line can bend through at most ${MAX_EVENT_WAYPOINTS} points.`);
      }

      const clamped = Math.max(0, Math.min(waypoints.length, index));
      const next = [...waypoints];
      next.splice(clamped, 0, constrainToRink(at, RINK_MARGIN));

      dispatch({ type: 'PUSH_UNDO' });
      applyEventGeometry(event, { waypoints: next });
      return done();
    },

    removeEventWaypoint(eventId, index) {
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');

      const waypoints = event.waypoints ?? [];
      if (index < 0 || index >= waypoints.length) return rejected('There is no such point.');

      dispatch({ type: 'PUSH_UNDO' });
      applyEventGeometry(event, { waypoints: waypoints.filter((_, current) => current !== index) });
      return done();
    },

    setEventShape(eventId, shape) {
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');
      if ((event.shape ?? 'spline') === shape) return done();

      applyEventGeometry(event, { shape });
      notify.toast({
        message:
          shape === 'spline'
            ? 'Puck line curves through its points'
            : 'Puck line runs straight between its points',
        type: 'info',
        duration: 2200,
        dedupeKey: `event-shape:${shape}`,
      });
      return done();
    },

    setEventTiming(eventId, at, syncRoute = true) {
      const state = getState();
      const event = findEvent(eventId);
      if (!event) return rejected('That puck action is already gone.');

      const clampedAt = Math.max(0.02, Math.min(0.98, at));

      // Determine if sender has a route and sync position if requested
      let fromPoint = event.fromPoint;
      const senderRoute = state.drill.skatePaths.find(p => p.ownerId === event.fromPlayerId);
      if (syncRoute && senderRoute && senderRoute.points.length >= 2) {
        fromPoint = pointAtProgress(senderRoute.points, clampedAt).position;
      }

      dispatch({ type: 'PUSH_UNDO' });
      applyEventGeometry(event, { fromPoint, at: clampedAt });

      const totalDuration = state.drill.settings?.timeLimitSeconds ?? DEFAULT_DRILL_DURATION;
      const seconds = (clampedAt * totalDuration).toFixed(1);
      const actionName = event.type === 'shot' ? 'Shot release' : event.type === 'pass' ? 'Pass release' : 'Puck release';
      notify.toast({
        message: `${actionName} timed to ${seconds}s (${Math.round(clampedAt * 100)}% of drill)`,
        type: 'info',
        duration: 1800,
        dedupeKey: `event-timing:${eventId}`,
      });

      return done();
    },

    // ------------------------------------------------------------------------
    // Recovery of legacy off-rink content
    // ------------------------------------------------------------------------

    generateOpposingDefense(tactic: 'gap' | 'forecheck' | 'box-shift' | 'backcheck' = 'gap'): CommandResult<number> {
      const state = getState();
      if (state.ui.mode !== 'build') dispatch({ type: 'SET_MODE', mode: 'build' });

      // Determine attacking and opposing defending teams
      const holder = getCurrentPuckHolder(state.drill.players, state.drill.events);
      const attackTeam: Team = holder ? holder.team : 'home';
      const defenseTeam: Team = attackTeam === 'home' ? 'away' : 'home';

      const retreatDirection = defenseTeam === 'away' ? 1 : -1;

      // Find opposing skaters (excluding goalies)
      let defSkaters = state.drill.players.filter(
        p => p.team === defenseTeam && p.role !== 'G'
      );

      // If no opposing skaters exist, create a canonical D-pair
      if (defSkaters.length === 0) {
        const d1 = createPlayer(
          defenseTeam === 'away' ? 680 : 320,
          165,
          defenseTeam,
          nextPlayerNumber(state.drill.players, defenseTeam),
          'D'
        );
        const d2 = createPlayer(
          defenseTeam === 'away' ? 680 : 320,
          260,
          defenseTeam,
          nextPlayerNumber([...state.drill.players, d1], defenseTeam),
          'D'
        );
        dispatch({ type: 'ADD_PLAYER', player: d1 });
        dispatch({ type: 'ADD_PLAYER', player: d2 });
        defSkaters = [d1, d2];
      }

      dispatch({ type: 'PUSH_UNDO' });

      // Remove any prior skate paths for these defending players so tactics don't duplicate
      const defPlayerIds = new Set(defSkaters.map(p => p.id));
      for (const existingPath of state.drill.skatePaths) {
        if (defPlayerIds.has(existingPath.ownerId)) {
          dispatch({ type: 'REMOVE_SKATE_PATH', id: existingPath.id });
        }
      }

      let routesCreated = 0;

      if (tactic === 'gap') {
        // Defensive Gap Control: Defensemen retreat backward toward the net/slot
        for (const player of defSkaters) {
          const start = { x: player.x, y: player.y };
          const targetY = player.y < 212.5 ? Math.max(160, player.y + 15) : Math.min(265, player.y - 15);
          const midX = constrainToRink({ x: player.x + retreatDirection * 70, y: player.y }, RINK_MARGIN).x;
          const endX = constrainToRink({ x: player.x + retreatDirection * 150, y: targetY }, RINK_MARGIN).x;

          const points: Point[] = [
            start,
            { x: midX, y: (player.y + targetY) / 2 },
            { x: endX, y: targetY },
          ];
          const path: SkatePath = {
            ...createSkatePath(player.id, defenseTeam, points),
            mode: 'backward',
            finish: 'stop',
          };
          dispatch({ type: 'ADD_SKATE_PATH', path });
          routesCreated++;
        }
      } else if (tactic === 'forecheck') {
        // Forecheck Pressure: Opponents press puck carrier / puck location
        const targetPuck = holder
          ? { x: holder.x, y: holder.y }
          : state.drill.initialPuck ?? { x: defenseTeam === 'away' ? 250 : 750, y: 212.5 };

        defSkaters.forEach((player, idx) => {
          const start = { x: player.x, y: player.y };
          let end: Point;
          if (idx === 0) {
            const angleOffset = player.y > targetPuck.y ? 20 : -20;
            end = constrainToRink({ x: targetPuck.x + (defenseTeam === 'away' ? -35 : 35), y: targetPuck.y + angleOffset }, RINK_MARGIN);
          } else if (idx === 1) {
            end = constrainToRink({ x: (targetPuck.x + player.x) / 2, y: 212.5 }, RINK_MARGIN);
          } else {
            end = constrainToRink({ x: player.x + (targetPuck.x > player.x ? 50 : -50), y: player.y }, RINK_MARGIN);
          }
          const mid: Point = {
            x: (start.x + end.x) / 2,
            y: (start.y + end.y) / 2 + (idx % 2 === 0 ? -15 : 15),
          };
          const path: SkatePath = {
            ...createSkatePath(player.id, defenseTeam, [start, mid, end]),
            mode: 'skate',
            finish: 'stop',
          };
          dispatch({ type: 'ADD_SKATE_PATH', path });
          routesCreated++;
        });
      } else if (tactic === 'box-shift') {
        // PK Box Shift: Slide toward puck quadrant
        const puckY = holder ? holder.y : 212.5;
        const shiftY = puckY < 212.5 ? -35 : 35;
        for (const player of defSkaters) {
          const start = { x: player.x, y: player.y };
          const end = constrainToRink({ x: player.x + retreatDirection * 30, y: player.y + shiftY }, RINK_MARGIN);
          const path: SkatePath = {
            ...createSkatePath(player.id, defenseTeam, [start, end]),
            mode: 'glide',
            finish: 'stop',
          };
          dispatch({ type: 'ADD_SKATE_PATH', path });
          routesCreated++;
        }
      } else if (tactic === 'backcheck') {
        // Backcheck: Sprint back through the middle lane
        for (const player of defSkaters) {
          const start = { x: player.x, y: player.y };
          const endX = constrainToRink({ x: player.x + retreatDirection * 200, y: 212.5 }, RINK_MARGIN).x;
          const endY = player.y < 212.5 ? 180 : 245;
          const path: SkatePath = {
            ...createSkatePath(player.id, defenseTeam, [start, { x: (player.x + endX) / 2, y: endY }, { x: endX, y: endY }]),
            mode: 'skate',
            finish: 'stop',
          };
          dispatch({ type: 'ADD_SKATE_PATH', path });
          routesCreated++;
        }
      }

      notify.toast({
        message: `Opposing defensive movement added (${routesCreated} routes)`,
        type: 'success',
        dedupeKey: 'opposing-movement-added',
      });
      host.announce('Opposing defensive movement added');
      return done(routesCreated);
    },

    generateDumpAndChase(corner?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'): CommandResult {
      const state = getState();
      if (state.ui.mode !== 'build') dispatch({ type: 'SET_MODE', mode: 'build' });

      dispatch({ type: 'PUSH_UNDO' });

      // If there are fewer than 2 players on the ice, apply the full tactical dump-in preset
      if (state.drill.players.length < 2) {
        void this.loadFormation('dump-in-right-bottom', true);
        if ((state.drill.coaches ?? []).length === 0) {
          dispatch({ type: 'ADD_COACH', coach: createCoach(460, 65) });
        }
        notify.toast({ message: 'Dump & chase drill generated — F1 pursuing corner puck', type: 'success' });
        return done();
      }

      // Determine attacking team & attacking direction
      const selectedPlayer = state.selection.selectedPlayerId
        ? state.drill.players.find(p => p.id === state.selection.selectedPlayerId)
        : null;
      const holder = getCurrentPuckHolder(state.drill.players, state.drill.events);
      const attackTeam: Team = selectedPlayer ? selectedPlayer.team : holder ? holder.team : 'home';
      const attackDir = attackTeam === 'home' ? 1 : -1;

      // Determine corner landing point
      let targetCorner: Point;
      if (corner) {
        switch (corner) {
          case 'top-right': targetCorner = { x: 885, y: 75 }; break;
          case 'bottom-right': targetCorner = { x: 885, y: 350 }; break;
          case 'top-left': targetCorner = { x: 115, y: 75 }; break;
          case 'bottom-left': targetCorner = { x: 115, y: 350 }; break;
        }
      } else {
        const dumperY = selectedPlayer?.y ?? holder?.y ?? 212.5;
        const cornerY = dumperY < 212.5 ? 75 : 350;
        targetCorner = { x: attackTeam === 'home' ? 885 : 115, y: cornerY };
      }

      // Find or assign dumper
      let dumper = selectedPlayer ?? holder;
      if (!dumper || dumper.team !== attackTeam || dumper.role === 'G') {
        const skaters = state.drill.players.filter(p => p.team === attackTeam && p.role !== 'G');
        dumper = skaters[0];
      }
      if (!dumper) {
        dumper = createPlayer(
          attackTeam === 'home' ? 520 : 480,
          targetCorner.y > 212.5 ? 280 : 140,
          attackTeam,
          nextPlayerNumber(state.drill.players, attackTeam),
          'C'
        );
        dispatch({ type: 'ADD_PLAYER', player: dumper });
      }

      // Clear existing puck events BEFORE changing carrier (SET_PUCK_CARRIER
      // is guarded when events exist).
      for (const ev of state.drill.events) {
        dispatch({ type: 'REMOVE_EVENT', id: ev.id });
      }
      for (const p of state.drill.skatePaths) {
        if (p.ownerId === dumper.id) {
          dispatch({ type: 'REMOVE_SKATE_PATH', id: p.id });
        }
      }

      // Ensure carrier has the puck
      if (!dumper.hasPuck) {
        dispatch({ type: 'SET_PUCK_CARRIER', id: dumper.id });
      }

      // 1. Add Dump Event
      const source = { x: dumper.x, y: dumper.y };
      const dumpEvent: DumpEvent = {
        id: generateId(),
        type: 'dump',
        fromPlayerId: dumper.id,
        fromPoint: source,
        toPoint: targetCorner,
        targetNet: 'dump',
        team: attackTeam,
        at: 0.05,
        arrivalAt: 0.32,
      };
      dispatch({ type: 'ADD_DUMP', event: dumpEvent });

      // 2. Chaser route (F1)
      const otherAttackers = state.drill.players.filter(p => p.team === attackTeam && p.role !== 'G' && p.id !== dumper!.id);
      let chaser = otherAttackers[0];
      if (!chaser) {
        chaser = createPlayer(
          attackTeam === 'home' ? 500 : 500,
          targetCorner.y > 212.5 ? 350 : 75,
          attackTeam,
          nextPlayerNumber([...state.drill.players, dumper], attackTeam),
          'LW'
        );
        dispatch({ type: 'ADD_PLAYER', player: chaser });
      }

      for (const p of state.drill.skatePaths) {
        if (p.ownerId === chaser.id) {
          dispatch({ type: 'REMOVE_SKATE_PATH', id: p.id });
        }
      }

      const midY = targetCorner.y > 212.5 ? Math.max(160, targetCorner.y - 45) : Math.min(265, targetCorner.y + 45);
      const chasePoints: Point[] = [
        { x: chaser.x, y: chaser.y },
        { x: (chaser.x + targetCorner.x) / 2, y: midY },
        { x: targetCorner.x, y: targetCorner.y },
      ];
      dispatch({
        type: 'ADD_SKATE_PATH',
        path: {
          ...createSkatePath(chaser.id, attackTeam, chasePoints),
          mode: 'skate',
          finish: 'stop',
        },
      });

      // 3. F2 Support route (if additional attacker exists)
      if (otherAttackers.length > 1) {
        const f2 = otherAttackers[1];
        for (const p of state.drill.skatePaths) {
          if (p.ownerId === f2.id) {
            dispatch({ type: 'REMOVE_SKATE_PATH', id: p.id });
          }
        }
        const f2End = { x: targetCorner.x - attackDir * 140, y: 212.5 };
        dispatch({
          type: 'ADD_SKATE_PATH',
          path: {
            ...createSkatePath(f2.id, attackTeam, [{ x: f2.x, y: f2.y }, { x: (f2.x + f2End.x) / 2, y: f2End.y }, f2End]),
            mode: 'skate',
            finish: 'coast',
          },
        });
      }

      // 4. Defending D route (if opposing skaters exist)
      const defTeam = attackTeam === 'home' ? 'away' : 'home';
      const defenders = state.drill.players.filter(p => p.team === defTeam && p.role !== 'G');
      if (defenders.length > 0) {
        const d1 = defenders[0];
        for (const p of state.drill.skatePaths) {
          if (p.ownerId === d1.id) {
            dispatch({ type: 'REMOVE_SKATE_PATH', id: p.id });
          }
        }
        const dEnd = { x: targetCorner.x - attackDir * 35, y: targetCorner.y + (targetCorner.y > 212.5 ? -35 : 35) };
        dispatch({
          type: 'ADD_SKATE_PATH',
          path: {
            ...createSkatePath(d1.id, defTeam, [{ x: d1.x, y: d1.y }, dEnd]),
            mode: 'skate',
            finish: 'stop',
          },
        });
      }

      // Ensure coach marker is placed near the blue line if none exists
      if ((state.drill.coaches ?? []).length === 0) {
        dispatch({ type: 'ADD_COACH', coach: createCoach(460, 65) });
      }

      dispatch({ type: 'SELECT_PLAYER', id: chaser.id });
      notify.toast({ message: 'Dump & chase drill generated — F1 pursuing corner puck', type: 'success' });
      return done();
    },

    generateCoachFeed(): CommandResult {
      const state = getState();
      if (state.ui.mode !== 'build') dispatch({ type: 'SET_MODE', mode: 'build' });

      dispatch({ type: 'PUSH_UNDO' });

      const holder = getCurrentPuckHolder(state.drill.players, state.drill.events);
      const attackTeam: Team = holder ? holder.team : 'home';
      const attackDir = attackTeam === 'home' ? 1 : -1;
      const targetNet = attackingNetFor(attackTeam);

      // Clear prior events BEFORE changing puck carrier
      for (const ev of state.drill.events) {
        dispatch({ type: 'REMOVE_EVENT', id: ev.id });
      }

      // 1. Feeder (passer from below goal line or half-wall)
      const feedOrigin: Point = { x: attackTeam === 'home' ? 880 : 120, y: 350 };
      let passer = state.drill.players.find(p => p.team === attackTeam && p.role !== 'G');
      if (!passer) {
        passer = createPlayer(feedOrigin.x, feedOrigin.y, attackTeam, nextPlayerNumber(state.drill.players, attackTeam), 'C');
        dispatch({ type: 'ADD_PLAYER', player: passer });
      } else {
        dispatch({ type: 'MOVE_PLAYER', id: passer.id, x: feedOrigin.x, y: feedOrigin.y });
      }
      dispatch({ type: 'SET_PUCK_CARRIER', id: passer.id });

      // 2. Shooter in the slot
      const slotPos: Point = { x: attackTeam === 'home' ? 740 : 260, y: 212.5 };
      let shooter = state.drill.players.find(p => p.team === attackTeam && p.role !== 'G' && p.id !== passer!.id);
      if (!shooter) {
        shooter = createPlayer(slotPos.x, slotPos.y, attackTeam, nextPlayerNumber([...state.drill.players, passer], attackTeam), 'RW');
        dispatch({ type: 'ADD_PLAYER', player: shooter });
      } else {
        dispatch({ type: 'MOVE_PLAYER', id: shooter.id, x: slotPos.x, y: slotPos.y });
      }

      // 3. Add Pass from feeder to slot shooter
      const passEvent: PassEvent = {
        id: generateId(),
        type: 'pass',
        fromPlayerId: passer.id,
        toPlayerId: shooter.id,
        fromPoint: feedOrigin,
        toPoint: slotPos,
        team: attackTeam,
        at: 0.1,
        arrivalAt: 0.35,
        catchResult: 'caught',
      };
      dispatch({ type: 'ADD_PASS', event: passEvent });

      // 4. Add One-Timer Shot from slot shooter to net
      const shotEvent: ShotEvent = {
        id: generateId(),
        type: 'shot',
        fromPlayerId: shooter.id,
        fromPoint: slotPos,
        toPoint: targetNet,
        targetNet: attackTeam === 'home' ? 'R' : 'L',
        team: attackTeam,
        at: 0.45,
        arrivalAt: 0.65,
        result: 'goal',
      };
      dispatch({ type: 'ADD_SHOT', event: shotEvent });

      // Ensure goalie is in the crease
      const defTeam = attackTeam === 'home' ? 'away' : 'home';
      if (!state.drill.players.some(p => p.team === defTeam && p.role === 'G')) {
        dispatch({ type: 'ADD_PLAYER', player: createPlayer(targetNet.x, 212.5, defTeam, '30', 'G') });
      }

      // Ensure coach marker is near the slot/blue line observing
      if ((state.drill.coaches ?? []).length === 0) {
        dispatch({ type: 'ADD_COACH', coach: createCoach(feedOrigin.x - attackDir * 80, 80) });
      }

      dispatch({ type: 'SELECT_PLAYER', id: shooter.id });
      notify.toast({ message: 'Coach feed & slot one-timer drill generated', type: 'success' });
      return done();
    },

    generateCoachRim(): CommandResult {
      const state = getState();
      if (state.ui.mode !== 'build') dispatch({ type: 'SET_MODE', mode: 'build' });

      dispatch({ type: 'PUSH_UNDO' });

      const attackTeam: Team = 'home';

      // Clear events BEFORE changing puck carrier
      for (const ev of state.drill.events) {
        dispatch({ type: 'REMOVE_EVENT', id: ev.id });
      }

      // Feeder at blue line boards
      const rimOrigin: Point = { x: 580, y: 390 };
      let rimmer = state.drill.players.find(p => p.team === attackTeam && p.role !== 'G');
      if (!rimmer) {
        rimmer = createPlayer(rimOrigin.x, rimOrigin.y, attackTeam, '11', 'D');
        dispatch({ type: 'ADD_PLAYER', player: rimmer });
      } else {
        dispatch({ type: 'MOVE_PLAYER', id: rimmer.id, x: rimOrigin.x, y: rimOrigin.y });
      }
      dispatch({ type: 'SET_PUCK_CARRIER', id: rimmer.id });

      // Far corner landing point around boards
      const rimCorner: Point = { x: 885, y: 75 };

      // Board rim dump event with waypoints following the rounded corner boards
      const rimEvent: DumpEvent = {
        id: generateId(),
        type: 'dump',
        fromPlayerId: rimmer.id,
        fromPoint: rimOrigin,
        toPoint: rimCorner,
        targetNet: 'dump',
        team: attackTeam,
        at: 0.05,
        arrivalAt: 0.40,
        waypoints: [
          { x: 740, y: 395 },
          { x: 890, y: 390 },
          { x: 940, y: 212.5 },
          { x: 910, y: 100 },
        ],
        shape: 'spline',
      };
      dispatch({ type: 'ADD_DUMP', event: rimEvent });

      // Winger sprinting down opposite boards to retrieve rim
      const wingerStart: Point = { x: 620, y: 65 };
      let winger = state.drill.players.find(p => p.team === attackTeam && p.role !== 'G' && p.id !== rimmer!.id);
      if (!winger) {
        winger = createPlayer(wingerStart.x, wingerStart.y, attackTeam, '13', 'LW');
        dispatch({ type: 'ADD_PLAYER', player: winger });
      } else {
        dispatch({ type: 'MOVE_PLAYER', id: winger.id, x: wingerStart.x, y: wingerStart.y });
      }

      for (const p of state.drill.skatePaths) {
        if (p.ownerId === winger.id) {
          dispatch({ type: 'REMOVE_SKATE_PATH', id: p.id });
        }
      }

      const wingerPathPoints: Point[] = [
        wingerStart,
        { x: 760, y: 70 },
        rimCorner,
      ];
      dispatch({
        type: 'ADD_SKATE_PATH',
        path: {
          ...createSkatePath(winger.id, attackTeam, wingerPathPoints),
          mode: 'skate',
          finish: 'stop',
        },
      });

      if ((state.drill.coaches ?? []).length === 0) {
        dispatch({ type: 'ADD_COACH', coach: createCoach(460, 65) });
      }

      dispatch({ type: 'SELECT_PLAYER', id: winger.id });
      notify.toast({ message: 'Hard board rim & corner retrieval drill generated', type: 'success' });
      return done();
    },

    mirrorDrill(axis: 'horizontal' | 'vertical' = 'horizontal') {
      const state = getState();
      const centerY = 212.5;
      const centerX = 500;

      const mirror = (p: Point): Point => {
        if (axis === 'horizontal') {
          return { x: p.x, y: Math.max(15, Math.min(410, centerY * 2 - p.y)) };
        } else {
          return { x: Math.max(15, Math.min(985, centerX * 2 - p.x)), y: p.y };
        }
      };

      const mirroredDrill = {
        ...state.drill,
        players: state.drill.players.map(player => {
          const next = mirror({ x: player.x, y: player.y });
          return { ...player, x: next.x, y: next.y };
        }),
        initialPuck: state.drill.initialPuck ? mirror(state.drill.initialPuck) : undefined,
        coaches: (state.drill.coaches ?? []).map(coach => {
          const next = mirror({ x: coach.x, y: coach.y });
          return { ...coach, x: next.x, y: next.y };
        }),
        equipment: (state.drill.equipment ?? []).map(item => ({
          ...item,
          position: mirror(item.position),
          rotation:
            item.rotation !== undefined
              ? axis === 'horizontal'
                ? -item.rotation
                : Math.PI - item.rotation
              : undefined,
        })),
        skatePaths: state.drill.skatePaths.map(path => ({
          ...path,
          points: path.points.map(mirror),
          legs: path.legs?.map(leg => ({
            ...leg,
            points: leg.points.map(mirror),
          })),
        })),
        events: state.drill.events.map((event): DrillEvent => {
          const base = {
            fromPoint: mirror(event.fromPoint),
            toPoint: mirror(event.toPoint),
            waypoints: event.waypoints?.map(mirror),
          };
          if (event.type === 'shot') {
            return {
              ...event,
              ...base,
              targetNet: axis === 'vertical' ? (event.targetNet === 'L' ? 'R' : 'L') : event.targetNet,
            };
          }
          return { ...event, ...base };
        }),
      };

      dispatch({ type: 'APPLY_DRILL_PATCH', drill: mirroredDrill });

      notify.toast({
        message: axis === 'horizontal' ? 'Drill mirrored top-to-bottom' : 'Drill mirrored end-to-end',
        type: 'success',
      });
      return done();
    },

    clearOpposingRoutes(): CommandResult<number> {
      const state = getState();
      const holder = getCurrentPuckHolder(state.drill.players, state.drill.events);
      const attackTeam: Team = holder ? holder.team : 'home';
      const defenseTeam: Team = attackTeam === 'home' ? 'away' : 'home';

      const opposingPaths = state.drill.skatePaths.filter(p => p.team === defenseTeam);
      if (opposingPaths.length === 0) {
        return reject('No opposing routes to clear.');
      }

      dispatch({ type: 'PUSH_UNDO' });
      for (const p of opposingPaths) {
        dispatch({ type: 'REMOVE_SKATE_PATH', id: p.id });
      }

      notify.toast({
        message: `Cleared ${opposingPaths.length} opposing route(s)`,
        type: 'success',
      });
      host.announce('Opposing routes cleared');
      return done(opposingPaths.length);
    },

    recoverOffRinkObjects() {
      const { drill } = getState();
      let recovered = 0;

      for (const player of drill.players) {
        if (isInsideRink(player, RINK_MARGIN)) continue;
        const fixed = constrainToRink(player, RINK_MARGIN);
        dispatch({ type: 'MOVE_PLAYER', id: player.id, x: fixed.x, y: fixed.y });
        recovered += 1;
      }

      for (const coach of drill.coaches ?? []) {
        if (isInsideRink(coach, RINK_MARGIN)) continue;
        const fixed = constrainToRink(coach, RINK_MARGIN);
        dispatch({ type: 'MOVE_COACH', id: coach.id, x: fixed.x, y: fixed.y });
        recovered += 1;
      }

      for (const route of drill.skatePaths) {
        if (route.points.every(point => isInsideRink(point, RINK_MARGIN))) continue;
        dispatch({
          type: 'UPDATE_SKATE_POINTS',
          id: route.id,
          points: route.points.map(point => constrainToRink(point, RINK_MARGIN)),
        });
        recovered += 1;
      }

      for (const event of drill.events) {
        // A bent line can have waypoints outside the boards even when both of
        // its endpoints are fine.
        const waypoints = event.waypoints ?? [];
        if (waypoints.length > 0 && waypoints.some(point => !isInsideRink(point, RINK_MARGIN))) {
          dispatch({
            type: 'UPDATE_EVENT_GEOMETRY',
            id: event.id,
            waypoints: waypoints.map(point => constrainToRink(point, RINK_MARGIN)),
          });
          recovered += 1;
        }

        // A shot legitimately ends inside the net, so only dumps and passes
        // are pulled back onto the sheet.
        if (event.type === 'shot') continue;
        if (isInsideRink(event.toPoint, RINK_MARGIN)) continue;
        dispatch({
          type: 'UPDATE_EVENT_GEOMETRY',
          id: event.id,
          toPoint: constrainToRink(event.toPoint, RINK_MARGIN),
        });
        recovered += 1;
      }

      notify.toast({
        message: recovered === 0 ? 'Everything is already on the rink' : `Recovered ${recovered} off-rink item(s)`,
        type: recovered === 0 ? 'info' : 'success',
        dedupeKey: 'recover-off-rink',
      });
      return done(recovered);
    },

    setupStationSplit(type, stationZone?: Zone) {
      const state = getState();
      dispatch({ type: 'PUSH_UNDO' });

      // Retain existing equipment except any previously auto-placed station dividers
      const existing = (state.drill.equipment ?? []).filter(e => !e.label?.startsWith('station-divider'));

      const newBarriers: EquipmentItem[] = [];

      const createBumper = (x: number, y: number, index: number, lineName: string): EquipmentItem => ({
        id: `station-divider-${lineName}-${index}-${Date.now().toString(36)}`,
        kind: 'barrier',
        position: { x, y },
        size: { width: 70, height: 16 },
        rotation: Math.PI / 2,
        label: `station-divider-${lineName}`,
      });

      // 5 bumper barriers span vertically across the rink
      const yStops = [55, 135, 212.5, 290, 370];

      if (type === 'cross-ice-3') {
        // Place dividers along left blue line (x = 375) and right blue line (x = 625)
        yStops.forEach((y, i) => {
          newBarriers.push(createBumper(375, y, i, 'blue-l'));
          newBarriers.push(createBumper(625, y, i, 'blue-r'));
        });
        dispatch({ type: 'SET_EQUIPMENT', items: [...existing, ...newBarriers] });
        host.camera.zoomToZone(stationZone ?? 'defensive');
        notify.toast({
          message: 'USA Hockey ADM 3-Station Cross-Ice setup applied with divider bumpers',
          type: 'success',
        });
      } else if (type === 'split-2' || type === 'half') {
        // Place dividers along center red line (x = 500)
        yStops.forEach((y, i) => {
          newBarriers.push(createBumper(500, y, i, 'red-center'));
        });
        dispatch({ type: 'SET_EQUIPMENT', items: [...existing, ...newBarriers] });
        host.camera.zoomToZone(stationZone ?? 'defensive');
        notify.toast({
          message: type === 'split-2' ? '2-Station Half-Ice Split applied' : 'Half-Ice divider setup applied',
          type: 'success',
        });
      } else {
        // 'full'
        dispatch({ type: 'SET_EQUIPMENT', items: existing });
        host.camera.zoomToZone('full');
        notify.toast({
          message: 'Full Ice view restored (station dividers removed)',
          type: 'info',
        });
      }
      return done();
    },

    // ------------------------------------------------------------------------
    // Destructive clears
    // ------------------------------------------------------------------------

    async clearPuckActions() {
      const state = getState();
      if (state.drill.events.length === 0) return rejected('There are no puck actions to clear.');
      if (!(await host.confirm(CONFIRMATIONS.clearPuckActions))) return { status: 'cancelled' };

      dispatch({ type: 'CLEAR_PUCK_ACTIONS' });
      notify.toast({ message: 'Puck actions cleared — routes kept', type: 'success' });
      return done();
    },

    async clearMovementRoutes() {
      const state = getState();
      if (state.drill.skatePaths.length === 0) return rejected('There are no routes to clear.');
      if (!(await host.confirm(CONFIRMATIONS.clearMovementRoutes))) return { status: 'cancelled' };

      dispatch({ type: 'CLEAR_MOVEMENT_ROUTES' });
      notify.toast({ message: 'Routes cleared — puck actions kept', type: 'success' });
      return done();
    },

    async resetBoard() {
      if (!(await host.confirm(CONFIRMATIONS.resetBoard))) return { status: 'cancelled' };
      dispatch({ type: 'RESET_BOARD' });
      notify.toast({ message: 'Board reset to the default lineup', type: 'success' });
      return done();
    },

    async loadFormation(preset: PlayFormationPreset, skipConfirm = false) {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to apply a quick setup.');
      const hasContent = state.drill.skatePaths.length > 0 || state.drill.events.length > 0;
      if (!skipConfirm && hasContent && !(await host.confirm(CONFIRMATIONS.loadFormation))) {
        return { status: 'cancelled' };
      }

      const definition = getFormationPreset(preset);
      const players = definition.players();
      const available = state.drill.players.filter(player => player.name?.trim());
      for (const player of players) {
        let index = available.findIndex(existing => existing.team === player.team && existing.role === player.role);
        if (index < 0) index = available.findIndex(existing => existing.team === player.team && (existing.role === 'G') === (player.role === 'G'));
        if (index >= 0) {
          const [existing] = available.splice(index, 1);
          player.name = existing.name;
          player.number = existing.number;
          player.visual = existing.visual;
        }
      }
      for (const player of players.filter(item => !item.name)) {
        if (players.some(other => other !== player && other.team === player.team && other.number === player.number)) {
          player.number = nextPlayerNumber(players, player.team);
        }
      }
      const sequence = definition.sequence?.(players);
      const settings = definition.settings || definition.coaching ? {
        assistance: 'standard' as const, recovery: 'authored' as const, timeLimitSeconds: DEFAULT_DRILL_DURATION, reducedEffects: false,
        ...state.drill.settings, ...definition.settings,
        ...(definition.coaching ? { coaching: {
          teams: { home: 'Home', away: 'Away' },
          ...state.drill.settings?.coaching, ...definition.coaching,
        } } : {}),
      } : undefined;
      dispatch({
        type: 'SET_FORMATION',
        players,
        initialPuck: definition.initialPuck,
        skatePaths: sequence?.skatePaths,
        events: sequence?.events,
        settings,
      });
      host.camera.setCamera({ ...host.camera.camera, tilt: 0, rotation: 0 });
      const zone = preset.includes('-left-') || preset === 'pk-box' || preset === 'breakout-5v5' ? 'defensive'
        : preset.includes('-right-') || preset === 'pp-131' || preset === 'faceoff-ozone' || preset === 'showcase-faceoff' ? 'offensive' : 'full';
      host.camera.zoomToZone(zone);

      notify.toast({
        message: `${definition.title} formation loaded`,
        type: 'success',
      });
      host.announce(`${definition.title} formation applied`);
      return done();
    },

    // ------------------------------------------------------------------------
    // Pass/Shot Style Modifiers & Whiteboard Annotations
    // ------------------------------------------------------------------------

    updatePassStyle(eventId: ID, style: PassStyle) {
      const state = getState();
      const target = state.drill.events.find(ev => ev.id === eventId);
      if (!target || target.type !== 'pass') return;
      const nextEvents = state.drill.events.map(ev => {
        if (ev.id !== eventId || ev.type !== 'pass') return ev;
        let waypoints = ev.waypoints;
        if (style === 'rim' && (!waypoints || waypoints.length === 0)) {
          // Bend pass toward the nearest side boards so rim/bank reads visually.
          const midX = (ev.fromPoint.x + ev.toPoint.x) * 0.5;
          const midY = (ev.fromPoint.y + ev.toPoint.y) * 0.5;
          const boardY = midY < 212.5 ? 24 : 401;
          waypoints = [{ x: Math.round(midX), y: boardY }];
        }
        return { ...ev, passStyle: style, waypoints };
      });
      dispatch({
        type: 'APPLY_DRILL_PATCH',
        drill: { ...state.drill, events: nextEvents, updatedAt: Date.now() },
      });
    },

    updateShotStyle(eventId: ID, style: ShotStyle) {
      const state = getState();
      const target = state.drill.events.find(ev => ev.id === eventId);
      if (!target || target.type !== 'shot') return;
      const nextEvents = state.drill.events.map(ev =>
        ev.id === eventId && ev.type === 'shot' ? { ...ev, shotStyle: style } : ev
      );
      dispatch({
        type: 'APPLY_DRILL_PATCH',
        drill: { ...state.drill, events: nextEvents, updatedAt: Date.now() },
      });
    },

    addAnnotation(annotation: Omit<DrillAnnotation, 'id'>) {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to add whiteboard markings.');
      const id = generateId();
      const pos = constrainToRink({ x: annotation.x, y: annotation.y }, 20);
      const item: DrillAnnotation = { ...annotation, id, x: Math.round(pos.x), y: Math.round(pos.y) };
      dispatch({
        type: 'APPLY_DRILL_PATCH',
        drill: {
          ...state.drill,
          annotations: [...(state.drill.annotations ?? []), item],
          updatedAt: Date.now(),
        },
      });
      notify.toast({
        message: annotation.kind === 'zone' ? `Added "${annotation.label}" zone` : `Added "${annotation.label}" callout`,
        type: 'success',
      });
      return done(id);
    },

    removeAnnotation(id: ID) {
      const state = getState();
      const existing = state.drill.annotations ?? [];
      if (!existing.some(a => a.id === id)) return rejected('Annotation not found.');
      dispatch({
        type: 'APPLY_DRILL_PATCH',
        drill: {
          ...state.drill,
          annotations: existing.filter(a => a.id !== id),
          updatedAt: Date.now(),
        },
      });
      return done();
    },

    clearAnnotations() {
      const state = getState();
      const count = (state.drill.annotations ?? []).length;
      if (count === 0) return done(0);
      dispatch({
        type: 'APPLY_DRILL_PATCH',
        drill: { ...state.drill, annotations: [], updatedAt: Date.now() },
      });
      notify.toast({ message: `Cleared ${count} whiteboard marking${count === 1 ? '' : 's'}`, type: 'info' });
      return done(count);
    },

    // ------------------------------------------------------------------------
    // Smart Drill Polish, Prompt Synthesis, Tactical Stamps & Variations
    // ------------------------------------------------------------------------

    polishDrill() {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to polish this drill.');
      const result = runDrillPolish(state.drill);
      if (result.changeCount === 0) {
        notify.toast({
          message: 'Drill timing, spacing, and bounds already look clean.',
          type: 'info',
          dedupeKey: 'polish-clean',
        });
        return done(0);
      }
      dispatch({ type: 'STOP_PLAYBACK' });
      dispatch({ type: 'APPLY_DRILL_PATCH', drill: result.drill });
      const summary = result.changes[0] ?? 'Polished drill timing and spacing';
      notify.toast({
        message: `Polished drill (${result.changeCount}): ${summary}`,
        type: 'success',
      });
      host.announce(`Polished drill with ${result.changeCount} improvements`);
      return done(result.changeCount);
    },

    applyGeneratedDrill(generatedDrill: Drill, summary?: string) {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to load a generated drill.');
      const patched = {
        ...generatedDrill,
        id: state.drill.id,
        createdAt: state.drill.createdAt,
      };
      dispatch({ type: 'STOP_PLAYBACK' });
      dispatch({ type: 'APPLY_DRILL_PATCH', drill: patched });
      dispatch({ type: 'RENAME_DRILL', name: patched.name });
      host.playback.seek(0);
      host.camera.fit();
      const msg = summary ?? `Built "${patched.name}" on the rink`;
      notify.toast({ message: msg, type: 'success' });
      host.announce(msg);
      return done();
    },

    async generateDrillFromPrompt(prompt: string) {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to generate a drill.');
      const { generateDrillFromPrompt: synthesizeDrillFromPrompt } = await import(
        '@/domain/drillGenerator/drillGenerator'
      );
      const generated = synthesizeDrillFromPrompt(prompt);
      const patched = {
        ...generated.drill,
        id: state.drill.id,
        createdAt: state.drill.createdAt,
      };
      dispatch({ type: 'STOP_PLAYBACK' });
      dispatch({ type: 'APPLY_DRILL_PATCH', drill: patched });
      dispatch({ type: 'RENAME_DRILL', name: patched.name });
      host.playback.seek(0);
      host.camera.fit();
      notify.toast({
        message: generated.summary,
        type: 'success',
      });
      host.announce(generated.summary);
      return done(generated.summary);
    },

    async applyTacticalStamp(stampId: TacticalStampId) {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to apply a tactical stamp.');
      const { TACTICAL_STAMPS } = await import('@/engine/drillVariations');
      const stamp = TACTICAL_STAMPS.find(item => item.id === stampId);
      if (!stamp) return reject('Unknown tactical stamp.');
      const built = stamp.build();
      const patched = {
        ...built,
        id: state.drill.id,
        createdAt: state.drill.createdAt,
      };
      dispatch({ type: 'STOP_PLAYBACK' });
      dispatch({ type: 'APPLY_DRILL_PATCH', drill: patched });
      dispatch({ type: 'RENAME_DRILL', name: stamp.title });
      host.playback.seek(0);
      host.camera.fit();
      notify.toast({
        message: `${stamp.title} applied — press Play to watch`,
        type: 'success',
      });
      host.announce(`${stamp.title} applied`);
      return done();
    },

    addDefenderPressure() {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to add defender pressure.');
      void import('@/engine/drillVariations').then(({ addDefenderPressure: runAdd }) => {
        const current = getState();
        const { drill, addedNumber } = runAdd(current.drill);
        dispatch({ type: 'STOP_PLAYBACK' });
        dispatch({ type: 'APPLY_DRILL_PATCH', drill });
        notify.toast({
          message: `Added active defender #${addedNumber} into the primary lane`,
          type: 'success',
        });
        host.announce(`Added defender #${addedNumber}`);
      });
      return done('added');
    },

    addContinuousSecondWave() {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to add a second wave.');
      void import('@/engine/drillVariations').then(({ addContinuousSecondWave: runWave }) => {
        const current = getState();
        const next = runWave(current.drill);
        dispatch({ type: 'STOP_PLAYBACK' });
        dispatch({ type: 'APPLY_DRILL_PATCH', drill: next });
        notify.toast({
          message: 'Added mirrored second wave + corner puck pile for continuous flow',
          type: 'success',
        });
      });
      return done();
    },

    convertToHalfIceStation() {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to convert to half-ice.');
      void import('@/engine/drillVariations').then(({ convertToHalfIceStation: runHalf }) => {
        const current = getState();
        const converted = runHalf(current.drill);
        dispatch({ type: 'STOP_PLAYBACK' });
        dispatch({ type: 'APPLY_DRILL_PATCH', drill: converted });
        host.camera.zoomToZone('offensive');
        notify.toast({
          message: 'Converted to Half-Ice Station with center dividers',
          type: 'success',
        });
        host.announce('Converted drill to half-ice station');
      });
      return done();
    },

    scaleDrillTempo(pace) {
      const state = getState();
      if (state.ui.mode !== 'build') return reject('Switch to Build to adjust drill tempo.');
      void import('@/engine/drillVariations').then(({ scaleDrillTempo: runScale }) => {
        const current = getState();
        const scaled = runScale(current.drill, pace);
        dispatch({ type: 'APPLY_DRILL_PATCH', drill: scaled });
        notify.toast({
          message: `Scaled drill tempo for ${pace.toUpperCase()}`,
          type: 'success',
        });
      });
      return done();
    },

    // ------------------------------------------------------------------------
    // History
    // ------------------------------------------------------------------------

    undo() {
      if (getState().undoStack.length === 0) {
        notify.toast({ message: 'Nothing to undo', type: 'info', duration: 1400, dedupeKey: 'nothing-to-undo' });
        return;
      }
      dispatch({ type: 'POP_UNDO' });
      host.announce('Undone');
    },

    redo() {
      if (getState().redoStack.length === 0) {
        notify.toast({ message: 'Nothing to redo', type: 'info', duration: 1400, dedupeKey: 'nothing-to-redo' });
        return;
      }
      dispatch({ type: 'REDO' });
      host.announce('Redone');
    },

    pushUndo() {
      dispatch({ type: 'PUSH_UNDO' });
    },
  };
}

/** Exposed for the canvas: who currently holds the puck, if anyone. */
export function currentCarrier(host: CommandHost): Player | null {
  const { drill } = host.getState();
  return getCurrentPuckHolder(drill.players, drill.events);
}

/** Exported so tests can assert the failure path without a host. */
export { failed };
