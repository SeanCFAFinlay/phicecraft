// ============================================================================
// APPLICATION STATE - Reducer and initial state
//
// This reducer owns the PERSISTED DOCUMENT and the LOW-FREQUENCY EDITOR
// SESSION, and nothing else.
//
// Deliberately not here any more:
//   - camera        -> src/camera/CameraStore (changes on every pointer move)
//   - playback frame-> src/playback/PlaybackStore (changes 60x a second)
//   - pointer/drag  -> src/editor/input (transient, never rendered by React)
//
// Those all used to live in this object, which meant a pan, a pinch, or a
// single playback frame republished the whole application state and re-rendered
// every panel, toolbar and toast in the app.
// ============================================================================

import type {
  AppState,
  AppAction,
  Drill,
  DrillSettings,
  Player,
  UndoSnapshot,
  PendingEditorAction,
} from './types';
import {
  DEFAULT_PLAYBACK,
  DEFAULT_SELECTION,
  DEFAULT_UI,
  MAX_UNDO_STACK,
} from './constants';
import { DEFAULT_JERSEYS } from '@/core/types';
import { createDefaultPlayers, createNewDrill } from '@/engine/drill';
import { removePlayerFromEvents } from '@/engine/puck';
import { withFinishingShot } from '@/engine/finishingShot';

const FALLBACK_SETTINGS = {
  assistance: 'standard' as const,
  recovery: 'nearest-teammate' as const,
  timeLimitSeconds: 8,
  reducedEffects: false,
};

function resetPlaybackState(state: AppState, loop: boolean = state.playback.loop): AppState['playback'] {
  return {
    ...DEFAULT_PLAYBACK,
    speed: state.playback.speed,
    loop,
    loopPauseMs: state.playback.loopPauseMs,
  };
}

/**
 * Create initial application state
 */
export function createInitialState(): AppState {
  const drill = createNewDrill();

  return {
    drill,
    documentRevision: 0,
    reviewedRevision: null,
    pendingAction: { kind: 'none' },
    selection: { ...DEFAULT_SELECTION },
    playback: { ...DEFAULT_PLAYBACK },
    ui: { ...DEFAULT_UI },
    undoStack: [],
    redoStack: [],
    drillList: [],
    currentDrillId: drill.id,
    lastCreatedDrillId: null,
  };
}

/**
 * Guarantee exactly one initial puck carrier, preferring whoever already had
 * it. Used by the clear commands, which must never leave a drill with no puck.
 */
function ensureSingleCarrier(players: Player[]): Player[] {
  if (players.length === 0) return players;
  const existing = players.findIndex(player => player.hasPuck);
  const carrierIndex = existing >= 0 ? existing : 0;
  return players.map((player, index) => ({ ...player, hasPuck: index === carrierIndex }));
}

/**
 * Create an undo snapshot of the drill's mutable content.
 *
 * structuredClone is a deep copy, so two snapshots never share a settings
 * object and a later edit cannot reach back and rewrite history.
 */
function createUndoSnapshot(drill: Drill): UndoSnapshot {
  return structuredClone({
    players: drill.players,
    initialPuck: drill.initialPuck,
    skatePaths: drill.skatePaths,
    events: drill.events,
    coaches: drill.coaches ?? [],
    equipment: drill.equipment ?? [],
    annotations: drill.annotations ?? [],
    settings: drill.settings,
  });
}

function applySnapshot(state: AppState, snapshot: UndoSnapshot): Drill {
  return {
    ...state.drill,
    players: snapshot.players,
    initialPuck: snapshot.initialPuck,
    skatePaths: snapshot.skatePaths,
    events: snapshot.events,
    coaches: snapshot.coaches ?? [],
    equipment: snapshot.equipment ?? [],
    annotations: snapshot.annotations ?? [],
    settings: snapshot.settings,
    updatedAt: Date.now(),
  };
}

/**
 * Actions that change drill content and should each be a single undo step.
 *
 * MOVE_PLAYER is deliberately absent: it fires continuously while dragging, so
 * the command layer dispatches PUSH_UNDO once when the gesture starts instead.
 */
const UNDOABLE_ACTIONS: ReadonlySet<AppAction['type']> = new Set([
  'ADD_PLAYER',
  'REMOVE_PLAYER',
  'SET_PUCK_CARRIER',
  'UPDATE_PLAYER_VISUAL',
  'UPDATE_PLAYER_IDENTITY',
  'SET_COACHING',
  'SET_JERSEY',
  'SET_FINISH_POLICY',
  'SET_PACE',
  'SWAP_JERSEYS',
  'ADD_COACH',
  'REMOVE_COACH',
  'ADD_EQUIPMENT',
  'SET_EQUIPMENT',
  'REMOVE_EQUIPMENT',
  'CLEAR_EQUIPMENT',
  'CLEAR_OPPONENTS',
  'ADD_SKATE_PATH',
  'REMOVE_SKATE_PATH',
  'UPDATE_SKATE_PATH',
  'ADD_PASS',
  'ADD_SHOT',
  'ADD_DUMP',
  'ADD_PICKUP',
  'REMOVE_EVENT',
  'UPDATE_PASS_RESULT',
  'UPDATE_SHOT_RESULT',
  'CONVERT_DUMP_TO_PASS',
  'RETARGET_PASS',
  'CLEAR_PUCK_ACTIONS',
  'CLEAR_MOVEMENT_ROUTES',
  'RESET_BOARD',
  'SET_FORMATION',
  'APPLY_DRILL_PATCH',
]);

/** Actions that begin a fresh document; their history is dropped, not extended. */
const DOCUMENT_SWITCH_ACTIONS: ReadonlySet<AppAction['type']> = new Set(['NEW_DRILL', 'LOAD_DRILL']);

/**
 * Main application reducer.
 *
 * Wraps the core reducer to:
 *   - record undo history for drill-mutating actions, so individual call sites
 *     can't forget to,
 *   - bump `documentRevision` whenever the drill actually changes, which is
 *     what validation caches and review completion key off,
 *   - cancel any pending hockey action whose subject just disappeared.
 */
const EDIT_ONLY_OUTSIDE_UNDOABLE = new Set(['SET_PENDING_ACTION', 'SET_TOOL']);

/**
 * Actions blocked outside build even though they are not each their own undo
 * step. Every one of these mutates the document directly (or rewinds/replays
 * one that does), and none of them has legitimate business firing from
 * Preview or Present - defence in depth alongside hiding their controls in
 * the UI (TopStrip, MoreSheet).
 */
const BLOCKED_OUTSIDE_BUILD: ReadonlySet<AppAction['type']> = new Set([
  'POP_UNDO',
  'REDO',
  'MOVE_PLAYER',
  'MOVE_COACH',
  'UPDATE_SKATE_POINTS',
  'UPDATE_EVENT_GEOMETRY',
]);

export function pendingActionEquals(a: PendingEditorAction, b: PendingEditorAction): boolean {
  if (a === b) return true;
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'none':
      return true;
    case 'move-player':
    case 'draw-route':
    case 'pass':
    case 'shoot':
      return a.playerId === (b as typeof a).playerId;
    case 'move-coach':
      return a.coachId === (b as typeof a).coachId;
    case 'edit-route':
      return a.pathId === (b as typeof a).pathId;
    case 'edit-event':
      return a.eventId === (b as typeof a).eventId;
  }
  return false;
}

export function appReducer(state: AppState, action: AppAction): AppState {
  // Preview and Present are read-only: a document mutation or an armed editing
  // action arriving there is a bug in a caller, and the safe answer is a no-op.
  if (
    state.ui.mode !== 'build' &&
    action.type !== 'LOAD_DRILL' &&
    (UNDOABLE_ACTIONS.has(action.type) ||
      EDIT_ONLY_OUTSIDE_UNDOABLE.has(action.type) ||
      BLOCKED_OUTSIDE_BUILD.has(action.type))
  ) {
    return state;
  }

  const next = reduce(state, action);

  // Nothing changed (e.g. a rejected SET_PUCK_CARRIER) - don't record history.
  if (next === state) return state;

  let result = next;

  // A play ends with a shot. It is derived rather than authored, so it is
  // reconciled here - the one point every drill mutation passes through,
  // including undo, redo, import and load. `withFinishingShot` returns the
  // same object when nothing needs to change, so this cannot itself count as
  // a document change.
  if (next.drill !== state.drill) {
    const withShot = withFinishingShot(next.drill);
    if (withShot !== next.drill) result = { ...result, drill: withShot };
  }

  if (result.drill !== state.drill) {
    result = { ...result, documentRevision: state.documentRevision + 1 };
    // An edit invalidates any prior review of this drill.
    if (!DOCUMENT_SWITCH_ACTIONS.has(action.type)) {
      result = { ...result, reviewedRevision: null };
    }
  }

  if (DOCUMENT_SWITCH_ACTIONS.has(action.type)) {
    // A fresh or newly-opened document always lands in Build, regardless of
    // which mode was showing beforehand - Preview and Present describe a
    // relationship to the PREVIOUS document, not a standing preference.
    result = {
      ...result,
      documentRevision: 0,
      reviewedRevision: null,
      ui: { ...result.ui, mode: 'build' },
    };
  }

  result = cancelOrphanedPendingAction(result);

  if (UNDOABLE_ACTIONS.has(action.type) || action.type === 'PUSH_UNDO') {
    const undoStack = [...state.undoStack, createUndoSnapshot(state.drill)];
    if (undoStack.length > MAX_UNDO_STACK) undoStack.shift();
    return { ...result, undoStack, redoStack: [] };
  }

  return result;
}

/**
 * Automatic cancellation: if the player, coach, route, or event a pending
 * action refers to has been removed, the action is dropped rather than left
 * pointing at nothing.
 */
function cancelOrphanedPendingAction(state: AppState): AppState {
  const pending = state.pendingAction;
  if (pending.kind === 'none') return state;

  const exists = (() => {
    switch (pending.kind) {
      case 'move-player':
      case 'draw-route':
      case 'pass':
      case 'shoot':
        return state.drill.players.some(player => player.id === pending.playerId);
      case 'move-coach':
        return (state.drill.coaches ?? []).some(coach => coach.id === pending.coachId);
      case 'edit-route':
        return state.drill.skatePaths.some(path => path.id === pending.pathId);
      case 'edit-event':
        return state.drill.events.some(event => event.id === pending.eventId);
    }
  })();

  return exists ? state : { ...state, pendingAction: { kind: 'none' } };
}

function reduce(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    // ========================================================================
    // DRILL MANAGEMENT
    // ========================================================================

    case 'NEW_DRILL': {
      const drill = action.drill ?? createNewDrill();
      return {
        ...state,
        drill,
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
        playback: resetPlaybackState(state, drill.settings?.finishPolicy === 'loop'),
        undoStack: [],
        redoStack: [],
        currentDrillId: drill.id,
        lastCreatedDrillId: drill.id,
      };
    }

    case 'APPLY_DRILL_PATCH': {
      const drill: Drill = {
        ...action.drill,
        id: state.drill.id,
        name: action.drill.name || state.drill.name,
        updatedAt: Date.now(),
      };
      const playerIds = new Set(drill.players.map(p => p.id));
      const eventIds = new Set(drill.events.map(e => e.id));
      const coachIds = new Set((drill.coaches ?? []).map(c => c.id));
      const equipmentIds = new Set((drill.equipment ?? []).map(e => e.id));
      return {
        ...state,
        drill,
        selection: {
          selectedPlayerId:
            state.selection.selectedPlayerId && playerIds.has(state.selection.selectedPlayerId)
              ? state.selection.selectedPlayerId
              : null,
          selectedEventId:
            state.selection.selectedEventId && eventIds.has(state.selection.selectedEventId)
              ? state.selection.selectedEventId
              : null,
          selectedCoachId:
            state.selection.selectedCoachId && coachIds.has(state.selection.selectedCoachId)
              ? state.selection.selectedCoachId
              : null,
          selectedEquipmentId:
            state.selection.selectedEquipmentId && equipmentIds.has(state.selection.selectedEquipmentId)
              ? state.selection.selectedEquipmentId
              : null,
          passFromPlayerId: null,
        },
        pendingAction: { kind: 'none' },
      };
    }

    case 'LOAD_DRILL': {
      return {
        ...state,
        drill: action.drill,
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
        playback: resetPlaybackState(state, action.drill.settings?.finishPolicy === 'loop'),
        undoStack: [],
        redoStack: [],
        currentDrillId: action.drill.id,
      };
    }

    case 'RENAME_DRILL': {
      return {
        ...state,
        drill: { ...state.drill, name: action.name, updatedAt: Date.now() },
      };
    }

    case 'DELETE_DRILL': {
      return {
        ...state,
        drillList: state.drillList.filter(d => d.id !== action.id),
      };
    }

    case 'SET_DRILL_LIST': {
      return { ...state, drillList: action.drills };
    }

    // ========================================================================
    // PLAYER ACTIONS
    // ========================================================================

    case 'ADD_PLAYER': {
      return {
        ...state,
        drill: {
          ...state.drill,
          players: [...state.drill.players, action.player],
          updatedAt: Date.now(),
        },
      };
    }

    case 'REMOVE_PLAYER': {
      const players = state.drill.players.filter(p => p.id !== action.id);
      const skatePaths = state.drill.skatePaths.filter(sp => sp.ownerId !== action.id);
      const events = removePlayerFromEvents(action.id, state.drill.events);

      // Removing the initial carrier would leave the drill with no puck at all,
      // so hand it to whoever is left.
      const hasCarrier = players.some(p => p.hasPuck);
      const withPuck = hasCarrier || players.length === 0 || state.drill.initialPuck
        ? players
        : players.map((p, i) => ({ ...p, hasPuck: i === 0 }));

      return {
        ...state,
        drill: { ...state.drill, players: withPuck, skatePaths, events, updatedAt: Date.now() },
        selection: state.selection.selectedPlayerId === action.id
          ? { ...state.selection, selectedPlayerId: null }
          : state.selection,
      };
    }

    case 'MOVE_PLAYER': {
      return {
        ...state,
        drill: {
          ...state.drill,
          players: state.drill.players.map(p =>
            p.id === action.id ? { ...p, x: action.x, y: action.y } : p
          ),
          updatedAt: Date.now(),
        },
      };
    }

    case 'UPDATE_PLAYER_IDENTITY': {
      if (!state.drill.players.some(player => player.id === action.id)) return state;
      return {
        ...state,
        drill: {
          ...state.drill,
          players: state.drill.players.map(player => player.id === action.id
            ? { ...player, name: action.name.trim().slice(0, 80), number: action.number.trim().slice(0, 8) || player.number, role: action.role }
            : player),
          updatedAt: Date.now(),
        },
      };
    }

    case 'SET_COACHING':
      return {
        ...state,
        drill: {
          ...state.drill,
          settings: { ...(state.drill.settings ?? FALLBACK_SETTINGS), coaching: action.coaching },
          updatedAt: Date.now(),
        },
      };

    case 'SET_JERSEY': {
      const jerseys = {
        home: state.drill.settings?.jerseys?.home ?? DEFAULT_JERSEYS.home,
        away: state.drill.settings?.jerseys?.away ?? DEFAULT_JERSEYS.away,
        [action.team]: action.hex,
      };
      return {
        ...state,
        drill: {
          ...state.drill,
          settings: { ...(state.drill.settings ?? FALLBACK_SETTINGS), jerseys },
          updatedAt: Date.now(),
        },
      };
    }

    case 'SET_FINISH_POLICY': {
      if ((state.drill.settings?.finishPolicy ?? 'none') === action.policy) return state;
      const wasLoop = state.drill.settings?.finishPolicy === 'loop';
      const nextLoop = action.policy === 'loop' ? true : wasLoop ? false : state.playback.loop;
      return {
        ...state,
        playback: nextLoop === state.playback.loop ? state.playback : { ...state.playback, loop: nextLoop },
        drill: {
          ...state.drill,
          settings: {
            ...(state.drill.settings ?? FALLBACK_SETTINGS),
            finishPolicy: action.policy,
          },
          updatedAt: Date.now(),
        },
      };
    }

    case 'SET_PACE': {
      if ((state.drill.settings?.pace ?? null) === action.pace) return state;
      const rest: DrillSettings = { ...(state.drill.settings ?? FALLBACK_SETTINGS) };
      delete rest.pace;
      return {
        ...state,
        drill: {
          ...state.drill,
          settings: action.pace ? { ...rest, pace: action.pace } : rest,
          updatedAt: Date.now(),
        },
      };
    }

    case 'SWAP_JERSEYS': {
      const home = state.drill.settings?.jerseys?.home ?? DEFAULT_JERSEYS.home;
      const away = state.drill.settings?.jerseys?.away ?? DEFAULT_JERSEYS.away;
      return {
        ...state,
        drill: {
          ...state.drill,
          settings: {
            ...(state.drill.settings ?? FALLBACK_SETTINGS),
            jerseys: { home: away, away: home },
          },
          updatedAt: Date.now(),
        },
      };
    }

    case 'ADD_COACH': {
      return {
        ...state,
        drill: {
          ...state.drill,
          coaches: [...(state.drill.coaches ?? []), action.coach],
          updatedAt: Date.now(),
        },
      };
    }

    case 'MOVE_COACH': {
      return {
        ...state,
        drill: {
          ...state.drill,
          coaches: (state.drill.coaches ?? []).map(c =>
            c.id === action.id ? { ...c, x: action.x, y: action.y } : c
          ),
          updatedAt: Date.now(),
        },
      };
    }

    case 'REMOVE_COACH': {
      return {
        ...state,
        drill: {
          ...state.drill,
          coaches: (state.drill.coaches ?? []).filter(c => c.id !== action.id),
          updatedAt: Date.now(),
        },
        selection:
          state.selection.selectedCoachId === action.id
            ? { ...state.selection, selectedCoachId: null }
            : state.selection,
      };
    }

    case 'ADD_EQUIPMENT': {
      return {
        ...state,
        drill: {
          ...state.drill,
          equipment: [...(state.drill.equipment ?? []), action.item],
          updatedAt: Date.now(),
        },
      };
    }

    case 'SET_EQUIPMENT': {
      return {
        ...state,
        drill: {
          ...state.drill,
          equipment: action.items,
          updatedAt: Date.now(),
        },
      };
    }

    case 'MOVE_EQUIPMENT': {
      return {
        ...state,
        drill: {
          ...state.drill,
          equipment: (state.drill.equipment ?? []).map(item =>
            item.id === action.id ? { ...item, position: { x: action.x, y: action.y } } : item
          ),
          updatedAt: Date.now(),
        },
      };
    }

    case 'REMOVE_EQUIPMENT': {
      return {
        ...state,
        drill: {
          ...state.drill,
          equipment: (state.drill.equipment ?? []).filter(item => item.id !== action.id),
          updatedAt: Date.now(),
        },
        selection:
          state.selection.selectedEquipmentId === action.id
            ? { ...state.selection, selectedEquipmentId: null }
            : state.selection,
      };
    }

    case 'CLEAR_EQUIPMENT': {
      return {
        ...state,
        drill: {
          ...state.drill,
          equipment: [],
          updatedAt: Date.now(),
        },
        selection: {
          ...state.selection,
          selectedEquipmentId: null,
        },
      };
    }

    case 'CLEAR_OPPONENTS': {
      const awayIds = new Set(state.drill.players.filter(p => p.team === 'away').map(p => p.id));
      const remaining = state.drill.players.filter(p => p.team !== 'away');
      const hasCarrierOrLoose = remaining.some(p => p.hasPuck) || Boolean(state.drill.initialPuck);
      const players = !hasCarrierOrLoose && remaining.length > 0
        ? remaining.map((p, index) => (index === 0 ? { ...p, hasPuck: true } : p))
        : remaining;
      return {
        ...state,
        drill: {
          ...state.drill,
          players,
          skatePaths: state.drill.skatePaths.filter(p => p.team !== 'away' && !awayIds.has(p.ownerId)),
          events: state.drill.events.filter(
            e => !awayIds.has(e.fromPlayerId) && !(e.type === 'pass' && awayIds.has(e.toPlayerId))
          ),
          updatedAt: Date.now(),
        },
        selection: awayIds.has(state.selection.selectedPlayerId ?? '')
          ? { ...state.selection, selectedPlayerId: null }
          : state.selection,
      };
    }

    case 'UPDATE_SKATE_POINTS': {
      return {
        ...state,
        drill: {
          ...state.drill,
          skatePaths: state.drill.skatePaths.map(sp =>
            sp.id === action.id ? { ...sp, points: action.points } : sp
          ),
          updatedAt: Date.now(),
        },
      };
    }

    case 'UPDATE_EVENT_GEOMETRY': {
      return {
        ...state,
        drill: {
          ...state.drill,
          events: state.drill.events.map(ev => {
            if (ev.id !== action.id) return ev;
            const next = { ...ev };
            if (action.fromPoint) next.fromPoint = action.fromPoint;
            if (action.toPoint) next.toPoint = action.toPoint;
            if (action.waypoints) next.waypoints = action.waypoints;
            if (action.shape) next.shape = action.shape;
            if (action.at !== undefined) next.at = action.at;
            // The command layer re-times the flight from the new arc length,
            // so a bent pass genuinely takes longer to arrive.
            if (action.arrivalAt !== undefined) next.arrivalAt = action.arrivalAt;
            return next;
          }),
          updatedAt: Date.now(),
        },
      };
    }

    case 'UPDATE_PLAYER_VISUAL': {
      return {
        ...state,
        drill: {
          ...state.drill,
          players: state.drill.players.map(player => player.id === action.id
            ? { ...player, visual: { handedness: 'right', visor: true, ...player.visual, ...action.visual } }
            : player),
          updatedAt: Date.now(),
        },
      };
    }

    case 'SET_PUCK_CARRIER': {
      // The initial carrier only makes sense before any events exist; after
      // that possession is derived from the event chain.
      if (state.drill.events.length > 0) return state;

      return {
        ...state,
        drill: {
          ...state.drill,
          initialPuck: undefined,
          players: state.drill.players.map(p => ({ ...p, hasPuck: p.id === action.id })),
          updatedAt: Date.now(),
        },
      };
    }

    // ========================================================================
    // PATH ACTIONS
    // ========================================================================

    case 'ADD_SKATE_PATH': {
      // One path per player - a second drag replaces the first.
      const skatePaths = [
        ...state.drill.skatePaths.filter(sp => sp.ownerId !== action.path.ownerId),
        action.path,
      ];
      return {
        ...state,
        drill: { ...state.drill, skatePaths, updatedAt: Date.now() },
      };
    }

    case 'REMOVE_SKATE_PATH': {
      return {
        ...state,
        drill: {
          ...state.drill,
          skatePaths: state.drill.skatePaths.filter(sp => sp.id !== action.id),
          updatedAt: Date.now(),
        },
      };
    }

    case 'UPDATE_SKATE_PATH': {
      return {
        ...state,
        drill: {
          ...state.drill,
          skatePaths: state.drill.skatePaths.map(path => path.id === action.id ? { ...path, ...action.updates } : path),
          updatedAt: Date.now(),
        },
      };
    }

    // ========================================================================
    // EVENT ACTIONS
    // ========================================================================

    case 'ADD_PASS':
    case 'ADD_SHOT':
    case 'ADD_DUMP':
    case 'ADD_PICKUP': {
      return {
        ...state,
        drill: {
          ...state.drill,
          events: [...state.drill.events, action.event],
          updatedAt: Date.now(),
        },
      };
    }

    case 'REMOVE_EVENT': {
      return {
        ...state,
        drill: {
          ...state.drill,
          events: state.drill.events.filter(e => e.id !== action.id),
          updatedAt: Date.now(),
        },
      };
    }

    case 'UPDATE_PASS_RESULT': {
      const eventIndex = state.drill.events.findIndex(event => event.id === action.id);
      const updatedEvents = state.drill.events.map(event =>
        event.id === action.id && event.type === 'pass'
          ? { ...event, catchResult: action.result }
          : event
      );
      return {
        ...state,
        drill: {
          ...state.drill,
          // A miss breaks possession. Later authored actions are no longer
          // physically valid and must be rebuilt after a recovery.
          events: action.result === 'missed' && eventIndex >= 0
            ? updatedEvents.slice(0, eventIndex + 1)
            : updatedEvents,
          updatedAt: Date.now(),
        },
      };
    }

    case 'UPDATE_SHOT_RESULT': {
      const eventIndex = state.drill.events.findIndex(event => event.id === action.id);
      const updatedEvents = state.drill.events.map(event =>
        event.id === action.id && event.type === 'shot'
          ? { ...event, result: action.result }
          : event
      );
      return {
        ...state,
        drill: {
          ...state.drill,
          events: action.result !== undefined && action.result !== 'rebound' && eventIndex >= 0
            ? updatedEvents.slice(0, eventIndex + 1)
            : updatedEvents,
          updatedAt: Date.now(),
        },
      };
    }

    case 'CONVERT_DUMP_TO_PASS':
    case 'RETARGET_PASS': {
      return {
        ...state,
        drill: {
          ...state.drill,
          events: state.drill.events.map(existing =>
            existing.id === action.event.id ? action.event : existing
          ),
          updatedAt: Date.now(),
        },
      };
    }

    // ========================================================================
    // DESTRUCTIVE CLEARS
    //
    // Three commands, three exact meanings. Each one says in its name what it
    // removes, and each leaves everything else alone. The single
    // "Clear all events" this replaced removed routes too.
    // ========================================================================

    case 'CLEAR_PUCK_ACTIONS': {
      return {
        ...state,
        drill: {
          ...state.drill,
          initialPuck: undefined,
          events: [],
          players: ensureSingleCarrier(state.drill.players),
          updatedAt: Date.now(),
        },
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
        playback: resetPlaybackState(state),
      };
    }

    case 'CLEAR_MOVEMENT_ROUTES': {
      return {
        ...state,
        drill: { ...state.drill, skatePaths: [], updatedAt: Date.now() },
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
        playback: resetPlaybackState(state),
      };
    }

    case 'RESET_BOARD': {
      return {
        ...state,
        drill: {
          ...state.drill,
          players: createDefaultPlayers(),
          initialPuck: undefined,
          skatePaths: [],
          events: [],
          coaches: [],
          updatedAt: Date.now(),
        },
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
        playback: resetPlaybackState(state),
      };
    }

    case 'SET_FORMATION': {
      return {
        ...state,
        ui: { ...state.ui, currentTool: 'move', inspector: { kind: 'none' } },
        drill: {
          ...state.drill,
          players: action.players,
          initialPuck: action.initialPuck,
          skatePaths: action.skatePaths ?? [],
          events: action.events ?? [],
          settings: action.settings ?? state.drill.settings,
          updatedAt: Date.now(),
        },
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
        playback: resetPlaybackState(state),
      };
    }

    // ========================================================================
    // SELECTION
    //
    // Selecting highlights and shows a compact chip. It never opens a full
    // inspector - that takes a second, explicit gesture.
    // ========================================================================

    case 'SELECT_PLAYER': {
      return {
        ...state,
        selection: { ...state.selection, selectedPlayerId: action.id, selectedEventId: null, selectedCoachId: null, selectedEquipmentId: null },
        ui: {
          ...state.ui,
          inspector:
            state.ui.inspector.kind === 'event' ||
            (state.ui.inspector.kind === 'player' && state.ui.inspector.playerId !== action.id)
              ? { kind: 'none' }
              : state.ui.inspector,
        },
      };
    }

    case 'SET_PASS_FROM': {
      return {
        ...state,
        selection: { ...state.selection, passFromPlayerId: action.id },
      };
    }

    case 'SELECT_COACH': {
      return {
        ...state,
        selection: {
          ...state.selection,
          selectedCoachId: action.id,
          selectedPlayerId: null,
          selectedEventId: null,
          selectedEquipmentId: null,
        },
      };
    }

    case 'SELECT_EQUIPMENT': {
      return {
        ...state,
        selection: {
          ...state.selection,
          selectedEquipmentId: action.id,
          selectedPlayerId: null,
          selectedEventId: null,
          selectedCoachId: null,
        },
      };
    }

    case 'SELECT_EVENT': {
      return {
        ...state,
        selection: { ...state.selection, selectedEventId: action.id, selectedPlayerId: null, selectedCoachId: null, selectedEquipmentId: null },
        ui: {
          ...state.ui,
          inspector:
            state.ui.inspector.kind === 'player' ||
            (state.ui.inspector.kind === 'event' && state.ui.inspector.eventId !== action.id)
              ? { kind: 'none' }
              : state.ui.inspector,
        },
      };
    }

    // ========================================================================
    // PLAYBACK LIFECYCLE
    //
    // Only the coarse lifecycle lives here. Progress, sampled positions, the
    // puck and ghost trails are owned by src/playback/PlaybackStore, which the
    // canvas subscribes to directly.
    // ========================================================================

    case 'START_PLAYBACK': {
      return { ...state, playback: { ...state.playback, isPlaying: true, lifecycle: 'active' } };
    }

    case 'STOP_PLAYBACK': {
      if (!state.playback.isPlaying) return state;
      return { ...state, playback: { ...state.playback, isPlaying: false } };
    }

    case 'SET_PLAYBACK_SPEED': {
      return { ...state, playback: { ...state.playback, speed: action.speed } };
    }

    case 'SET_PLAYBACK_LOOP': {
      if (state.playback.loop === action.loop) return state;
      return { ...state, playback: { ...state.playback, loop: action.loop } };
    }

    case 'SET_PLAYBACK_LOOP_PAUSE': {
      const pauseMs = Math.max(0, Math.min(3000, Math.round(action.pauseMs)));
      if (state.playback.loopPauseMs === pauseMs) return state;
      return { ...state, playback: { ...state.playback, loopPauseMs: pauseMs } };
    }

    case 'RESET_PLAYBACK': {
      return {
        ...state,
        playback: {
          ...DEFAULT_PLAYBACK,
          speed: state.playback.speed,
          loop: state.playback.loop,
          loopPauseMs: state.playback.loopPauseMs,
        },
      };
    }

    case 'SET_PLAYBACK_LIFECYCLE': {
      if (state.playback.lifecycle === action.lifecycle) return state;
      return { ...state, playback: { ...state.playback, lifecycle: action.lifecycle } };
    }

    case 'MARK_REVIEWED': {
      return { ...state, reviewedRevision: state.documentRevision };
    }

    // ========================================================================
    // PENDING ACTION
    // ========================================================================

    case 'SET_PENDING_ACTION': {
      if (pendingActionEquals(state.pendingAction, action.action)) {
        return state;
      }
      return { ...state, pendingAction: action.action };
    }

    case 'CANCEL_PENDING_ACTION': {
      if (state.pendingAction.kind === 'none' && state.selection.passFromPlayerId === null) {
        return state;
      }
      return {
        ...state,
        pendingAction: { kind: 'none' },
        selection: { ...state.selection, passFromPlayerId: null },
        ui: { ...state.ui, modeBanner: null },
      };
    }

    // ========================================================================
    // UI
    // ========================================================================

    case 'SET_MODE': {
      if (action.mode === state.ui.mode) return state;
      return {
        ...state,
        pendingAction: { kind: 'none' },
        ui: {
          ...state.ui, mode: action.mode,
          openSheet: 'none', showMenu: false,
          inspector: { kind: 'none' }, modeBanner: null,
        },
      };
    }

    case 'SET_TOOL': {
      // Passing is a pending action rather than a mode now, so changing tool
      // always abandons a half-built one.
      return {
        ...state,
        ui: { ...state.ui, currentTool: action.tool },
        selection: { ...state.selection, passFromPlayerId: null },
      };
    }

    case 'SET_EDITOR_STEP': {
      return {
        ...state,
        ui: { ...state.ui, editorStep: action.step },
        selection: { ...state.selection, passFromPlayerId: null },
      };
    }

    case 'TOGGLE_MENU': {
      return { ...state, ui: { ...state.ui, showMenu: !state.ui.showMenu } };
    }

    case 'CLOSE_MENU': {
      if (!state.ui.showMenu) return state;
      return { ...state, ui: { ...state.ui, showMenu: false } };
    }

    case 'SHOW_RENAME_MODAL': {
      // A blocking dialog cancels any half-finished hockey action.
      return {
        ...state,
        ui: { ...state.ui, showRenameModal: true },
        pendingAction: { kind: 'none' },
      };
    }

    case 'HIDE_RENAME_MODAL': {
      return { ...state, ui: { ...state.ui, showRenameModal: false } };
    }

    case 'OPEN_INSPECTOR': {
      return { ...state, ui: { ...state.ui, inspector: action.target } };
    }

    case 'CLOSE_INSPECTOR': {
      if (state.ui.inspector.kind === 'none') return state;
      return { ...state, ui: { ...state.ui, inspector: { kind: 'none' } } };
    }

    case 'OPEN_SHEET': {
      // A sheet covering the rink cancels a pending hockey action, which can
      // no longer be completed by tapping the ice.
      return {
        ...state,
        ui: { ...state.ui, openSheet: action.sheet },
        pendingAction: action.sheet === 'none' ? state.pendingAction : { kind: 'none' },
      };
    }

    case 'CLOSE_SHEET': {
      if (state.ui.openSheet === 'none') return state;
      return { ...state, ui: { ...state.ui, openSheet: 'none' } };
    }

    // ========================================================================
    // TOASTS
    //
    // A deliberate queue. The toast on screen stays until it is dismissed or
    // times out; the next one follows. A higher-priority message (a failure)
    // may take over from a routine one, but never the other way round.
    // ========================================================================

    case 'ENQUEUE_TOAST': {
      const { activeToast, toastQueue } = state.ui;
      const incoming = action.toast;

      const duplicate =
        activeToast?.dedupeKey === incoming.dedupeKey ||
        toastQueue.some(queued => queued.dedupeKey === incoming.dedupeKey);
      if (duplicate) return state;

      if (!activeToast) {
        return { ...state, ui: { ...state.ui, activeToast: incoming } };
      }

      if (incoming.priority > activeToast.priority) {
        return { ...state, ui: { ...state.ui, activeToast: incoming } };
      }

      return { ...state, ui: { ...state.ui, toastQueue: [...toastQueue, incoming] } };
    }

    case 'DISMISS_TOAST': {
      const { activeToast, toastQueue } = state.ui;

      if (activeToast?.id === action.id) {
        const [next, ...rest] = toastQueue;
        return { ...state, ui: { ...state.ui, activeToast: next ?? null, toastQueue: rest } };
      }

      const filtered = toastQueue.filter(toast => toast.id !== action.id);
      if (filtered.length === toastQueue.length) return state;
      return { ...state, ui: { ...state.ui, toastQueue: filtered } };
    }

    case 'CLEAR_TOASTS': {
      if (!state.ui.activeToast && state.ui.toastQueue.length === 0) return state;
      return { ...state, ui: { ...state.ui, activeToast: null, toastQueue: [] } };
    }

    case 'SET_MODE_BANNER': {
      return { ...state, ui: { ...state.ui, modeBanner: action.message, playBanner: null } };
    }

    case 'SET_PLAY_BANNER': {
      return { ...state, ui: { ...state.ui, playBanner: action.message, modeBanner: null } };
    }

    case 'CLEAR_BANNERS': {
      if (!state.ui.modeBanner && !state.ui.playBanner) return state;
      return { ...state, ui: { ...state.ui, modeBanner: null, playBanner: null } };
    }

    case 'TOGGLE_DIAGNOSTICS': {
      return { ...state, ui: { ...state.ui, showDiagnostics: !state.ui.showDiagnostics } };
    }

    // ========================================================================
    // UNDO / REDO
    // ========================================================================

    case 'PUSH_UNDO': {
      // The stack entry itself is added by appReducer; this just marks the point.
      return { ...state };
    }

    case 'POP_UNDO': {
      if (state.undoStack.length === 0) return state;

      const snapshot = state.undoStack[state.undoStack.length - 1];
      return {
        ...state,
        drill: applySnapshot(state, snapshot),
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, createUndoSnapshot(state.drill)],
        playback: resetPlaybackState(state),
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
      };
    }

    case 'REDO': {
      if (state.redoStack.length === 0) return state;

      const snapshot = state.redoStack[state.redoStack.length - 1];
      return {
        ...state,
        drill: applySnapshot(state, snapshot),
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, createUndoSnapshot(state.drill)],
        playback: resetPlaybackState(state),
        selection: { ...DEFAULT_SELECTION },
        pendingAction: { kind: 'none' },
      };
    }

    case 'CLEAR_UNDO': {
      return { ...state, undoStack: [], redoStack: [] };
    }

    default:
      return state;
  }
}
