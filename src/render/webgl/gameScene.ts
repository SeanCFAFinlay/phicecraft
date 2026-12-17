// ============================================================================
// GAME SCENE — WebGL dynamic layer
//
// Builds a Pixi scene graph ONCE (`buildGameScene`) and updates it in place
// every frame (`updateGameScene`), mirroring `Canvas2D`'s `drawDynamicLayer`
// (`src/components/canvas/renderDynamic.ts`) group by group and in the SAME
// paint order, so a coach sees the same z-stacking either pipeline draws.
// This file is the thin orchestrator - assembly (`buildGameScene`) and the
// per-frame call order (`updateGameScene`); each group's own drawing logic
// lives in `gameSceneOverlays.ts` (kept out of this file so it does not
// become a ~700-line monolith), the pooling primitives in `gameScenePool.ts`,
// and the player-specific atlas/vector-fallback rendering in
// `gameScenePlayers.ts`.
//
// Every group is drawn from the SAME `DynamicLayerInput` the Canvas2D path
// reads - no new state, and positions/handle geometry are read from (or
// reuse the pure functions of) the exact same source Canvas2D does:
// `expandCurve`, `eventFlightLine`, `deriveSkaterPose`/`getSkaterPalette`
// (via gameScenePlayers.ts), `CONTROL_HANDLE_RADIUS`/`ADD_HANDLE_RADIUS`.
//
// Per-frame allocation discipline: every repeating group (skate paths,
// events, pass candidates, players, edit handles, ghost trails, coaches) is
// backed by a keyed pool that reuses its Graphics/Container across frames -
// `.clear()` and redraw, never destroy/recreate (Task 3's ghost-trail fix,
// extended here to the rest of the dynamic layer). Skate paths additionally
// carry their own dirty-key cache (`gameSceneOverlays.ts`'s
// `SkatePathCache`), since content only changes on an author edit but this
// group used to fully re-tessellate every frame regardless.
//
// Coaches: drawn as the FIRST group (`coachesContainer`), matching
// `renderDynamic.ts`'s paint order (`drawCoachTopDown` runs before ghost
// trails/skate paths/everything else) - the flat board is never missing a
// coach marker under `?renderer=webgl`. This scene runs unconditionally now
// (Phase 4 Task 6 deleted the tabletop pseudo-3D pass this used to bypass via
// `WebGLRenderer`'s `canvasFallback` branch) - `camera.tilt` never routes
// anywhere else; the true-3D tabletop presentation (`src/render3d/`) is a
// separate mount entirely, swapped in by AppShell instead of this renderer.
// ============================================================================

import { Container, Graphics, Text } from 'pixi.js';
import type { DrillEvent, ID, Player } from '@/core/types';
import { jerseyColor } from '@/core/types';
import type { DynamicLayerInput } from '@/components/canvas/renderDynamic';
import { RINK } from '@/core/constants';
import { compileDrill } from '@/sim/compileDrill';
import { getCompiledEventEndpoints } from '@/sim/sampleFrame';
import { getCurrentPuckHolder } from '@/engine/puck';
import { getPlayerHeadingAtProgress } from '@/engine/playback';
import { createPlayerToken, updatePlayerToken, type PlayerToken, type PlayerVisualOptions } from './gameScenePlayers';
import { GraphicsKeyedPool, TokenPool } from './gameScenePool';
import {
  createAnnotationToken,
  createCoachToken,
  createEventToken,
  createSkatePathCache,
  updateAnimatedPuck,
  updateAnnotations,
  updatePuckTrail,
  createEquipmentToken,
  updateCoaches,
  updateDiagnostics,
  updateDimmedPlayers,
  updateDragPreview,
  updateEditHandles,
  updateEquipment,
  updateEvents,
  updateGhostTrails,
  updateGlow,
  updatePassCandidates,
  updatePassFromHighlight,
  updateSkatePaths,
  updateTransientRoute,
  type AnnotationToken,
  type CoachToken,
  type EquipmentToken,
  type EventToken,
  type SkatePathCache,
} from './gameSceneOverlays';

// ----------------------------------------------------------------------------
// Assembly
// ----------------------------------------------------------------------------

export interface GameScene {
  readonly root: Container;
}

interface InternalGameScene extends GameScene {
  coachesContainer: Container;
  coachesPool: TokenPool<CoachToken>;
  equipmentContainer: Container;
  equipmentPool: TokenPool<EquipmentToken>;
  annotationsPool: TokenPool<AnnotationToken>;
  ghostTrailsContainer: Container;
  ghostTrailsPool: GraphicsKeyedPool;
  skatePathsContainer: Container;
  skatePathsPool: GraphicsKeyedPool;
  skatePathCache: SkatePathCache;
  transientRoute: Graphics;
  eventsContainer: Container;
  eventsPool: TokenPool<EventToken>;
  dragPreview: Graphics;
  dragPreviewLabel: Text;
  passFromHighlight: Graphics;
  dimmedPlayers: Graphics;
  playersContainer: Container;
  playersPool: TokenPool<PlayerToken>;
  passCandidatesContainer: Container;
  passCandidatesPool: GraphicsKeyedPool;
  editHandlesContainer: Container;
  editHandlesPool: GraphicsKeyedPool;
  puckTrail: Graphics;
  animatedPuck: Graphics;
  diagnostics: Graphics;
  glowContainer: Container;
  glow: Graphics;
  compiledCacheKey: unknown;
  compiledCacheValue: ReturnType<typeof compileDrill> | null;
  renderedEventsCacheKey: unknown;
  renderedEventsCacheValue: DrillEvent[] | null;
}

/** Builds the dynamic scene graph ONCE. `updateGameScene` mutates it every frame. */
export function buildGameScene(): GameScene {
  const root = new Container({ label: 'game-scene' });

  const coachesContainer = new Container({ label: 'coaches' });
  const equipmentContainer = new Container({ label: 'equipment' });
  const ghostTrailsContainer = new Container({ label: 'ghost-trails' });
  const skatePathsContainer = new Container({ label: 'skate-paths' });
  const transientRoute = new Graphics({ label: 'transient-route' });
  const eventsContainer = new Container({ label: 'events' });
  const dragPreview = new Graphics({ label: 'drag-preview' });
  const dragPreviewLabel = new Text({ text: '', resolution: 2, style: { fontSize: 11, fontWeight: '700', fontFamily: 'Arial' } });
  dragPreviewLabel.anchor.set(0.5);
  dragPreviewLabel.visible = false;
  const passFromHighlight = new Graphics({ label: 'pass-from-highlight' });
  const dimmedPlayers = new Graphics({ label: 'dimmed-players' });
  const playersContainer = new Container({ label: 'players' });
  const passCandidatesContainer = new Container({ label: 'pass-candidates' });
  const editHandlesContainer = new Container({ label: 'edit-handles' });
  const puckTrail = new Graphics({ label: 'puck-trail' });
  const animatedPuck = new Graphics({ label: 'animated-puck' });
  const diagnostics = new Graphics({ label: 'diagnostics' });
  const glowContainer = new Container({ label: 'glow' });
  const glow = new Graphics();
  glowContainer.addChild(glow);

  root.addChild(
    coachesContainer,
    equipmentContainer,
    ghostTrailsContainer,
    skatePathsContainer,
    transientRoute,
    eventsContainer,
    dragPreview,
    dragPreviewLabel,
    passFromHighlight,
    dimmedPlayers,
    playersContainer,
    passCandidatesContainer,
    editHandlesContainer,
    puckTrail,
    animatedPuck,
    diagnostics,
    glowContainer
  );

  const scene: InternalGameScene = {
    root,
    coachesContainer,
    coachesPool: new TokenPool(coachesContainer, createCoachToken),
    equipmentContainer,
    equipmentPool: new TokenPool(equipmentContainer, createEquipmentToken),
    annotationsPool: new TokenPool(equipmentContainer, createAnnotationToken),
    ghostTrailsContainer,
    ghostTrailsPool: new GraphicsKeyedPool(ghostTrailsContainer),
    skatePathsContainer,
    skatePathsPool: new GraphicsKeyedPool(skatePathsContainer),
    skatePathCache: createSkatePathCache(),
    transientRoute,
    eventsContainer,
    eventsPool: new TokenPool(eventsContainer, createEventToken),
    dragPreview,
    dragPreviewLabel,
    passFromHighlight,
    dimmedPlayers,
    playersContainer,
    playersPool: new TokenPool(playersContainer, createPlayerToken),
    passCandidatesContainer,
    passCandidatesPool: new GraphicsKeyedPool(passCandidatesContainer),
    editHandlesContainer,
    editHandlesPool: new GraphicsKeyedPool(editHandlesContainer),
    puckTrail,
    animatedPuck,
    diagnostics,
    glowContainer,
    glow,
    compiledCacheKey: null,
    compiledCacheValue: null,
    renderedEventsCacheKey: null,
    renderedEventsCacheValue: null,
  };
  return scene;
}

function compiledFor(scene: InternalGameScene, drill: DynamicLayerInput['drill']): ReturnType<typeof compileDrill> {
  if (scene.compiledCacheKey === drill && scene.compiledCacheValue) return scene.compiledCacheValue;
  scene.compiledCacheKey = drill;
  scene.compiledCacheValue = compileDrill(drill);
  scene.renderedEventsCacheKey = null;
  scene.renderedEventsCacheValue = null;
  return scene.compiledCacheValue;
}

/** The same scrub/drag position overlay `renderDynamic.ts`'s Canvas2D path applies - never re-derived differently. */
function resolvePlayers(input: DynamicLayerInput): Player[] {
  const scrubbing = Object.keys(input.positions).length > 0;
  const scrubbed = scrubbing
    ? input.drill.players.map(player => {
        const position = input.positions[player.id];
        return position ? { ...player, x: position.x, y: position.y } : player;
      })
    : input.drill.players;

  const dragged = input.draggedPlayer;
  return dragged
    ? scrubbed.map(player => (player.id === dragged.id ? { ...player, x: dragged.point.x, y: dragged.point.y } : player))
    : scrubbed;
}

/** Updates every group from the SAME `DynamicLayerInput` the Canvas2D path reads. Call once per frame. */
export function updateGameScene(scene: GameScene, input: DynamicLayerInput): void {
  const s = scene as InternalGameScene;
  const { drill } = input;
  const players = resolvePlayers(input);
  const scrubbing = Object.keys(input.positions).length > 0;

  const coaches = drill.coaches ?? [];
  const activeCoaches = input.draggedCoach
    ? coaches.map(c => (c.id === input.draggedCoach!.id ? { ...c, x: input.draggedCoach!.point.x, y: input.draggedCoach!.point.y } : c))
    : coaches;
  updateCoaches(s.coachesPool, activeCoaches, input.selectedCoachId);

  const equipment = drill.equipment ?? [];
  const activeEquipment = input.draggedEquipment
    ? equipment.map(e => (e.id === input.draggedEquipment!.id ? { ...e, position: input.draggedEquipment!.point } : e))
    : equipment;
  updateEquipment(s.equipmentPool, activeEquipment, input.selectedEquipmentId);
  updateAnnotations(s.annotationsPool, drill.annotations ?? []);
  updateGhostTrails(s.ghostTrailsPool, input, players);
  const jerseys = { home: jerseyColor('home', drill.settings), away: jerseyColor('away', drill.settings) };
  const renderedPaths = input.draggedRouteHandle
    ? drill.skatePaths.map(path =>
        path.id === input.draggedRouteHandle!.pathId || input.selectedPlayerId === path.ownerId
          ? {
              ...path,
              points: path.points.map((p, idx) =>
                idx === input.draggedRouteHandle!.index ? input.draggedRouteHandle!.point : p
              ),
              legs: undefined,
            }
          : path
      )
    : drill.skatePaths;
  updateSkatePaths(s.skatePathsPool, s.skatePathCache, renderedPaths, input.quality, jerseys);
  updateTransientRoute(s.transientRoute, input.transientRoute, drill.players);

  const compiled = compiledFor(s, drill);
  let renderedEvents: DrillEvent[];
  if (!input.draggedEventHandle && s.renderedEventsCacheKey === drill && s.renderedEventsCacheValue) {
    renderedEvents = s.renderedEventsCacheValue;
  } else {
    renderedEvents = compiled.events.map(compiledEvent => {
      const endpoints = getCompiledEventEndpoints(compiled, compiledEvent);
      let from = endpoints.from;
      let to = endpoints.to;
      let waypoints = compiledEvent.source.waypoints;
      if (input.draggedEventHandle && input.draggedEventHandle.eventId === compiledEvent.source.id) {
        if (input.draggedEventHandle.part === 'end') to = input.draggedEventHandle.point;
        if (input.draggedEventHandle.part === 'start') from = input.draggedEventHandle.point;
        if (input.draggedEventHandle.part === 'waypoint' && waypoints) {
          waypoints = waypoints.map((w, idx) =>
            idx === input.draggedEventHandle!.index ? input.draggedEventHandle!.point : w
          );
        }
      }
      return { ...compiledEvent.source, fromPoint: from, toPoint: to, waypoints };
    });
    if (!input.draggedEventHandle) {
      s.renderedEventsCacheKey = drill;
      s.renderedEventsCacheValue = renderedEvents;
    }
  }

  // Highlight active & completed events during playback or scrubbing so the drill is effortless to follow.
  const playbackActive = input.isPlaying || scrubbing;
  let activeEventId: ID | null = null;
  const completedEventIds = new Set<ID>();
  if (playbackActive) {
    const tSec = input.progress * compiled.durationSeconds;
    for (const ev of compiled.events) {
      if (tSec >= ev.departureSeconds - 0.15 && tSec <= ev.arrivalSeconds + 0.2) {
        activeEventId = ev.source.id;
      } else if (tSec > ev.arrivalSeconds + 0.2) {
        completedEventIds.add(ev.source.id);
      }
    }
  }
  updateEvents(s.eventsPool, renderedEvents, input.selectedEventId, {
    isPlaybackActive: playbackActive,
    activeEventId,
    completedEventIds,
  });

  updateDragPreview(s.dragPreview, s.dragPreviewLabel, input.dragPreview);

  const passFrom = input.passFromPlayerId ? players.find(p => p.id === input.passFromPlayerId) : undefined;
  updatePassFromHighlight(s.passFromHighlight, passFrom);

  const passCandidates = input.passCandidates;
  s.dimmedPlayers.clear();
  if (passCandidates) {
    updateDimmedPlayers(
      s.dimmedPlayers,
      players,
      new Set(passCandidates.candidates.map(candidate => candidate.actorId)),
      passCandidates.passerId
    );
  }

  const currentHolder = getCurrentPuckHolder(drill.players, drill.events);

  s.playersPool.begin();
  for (const player of players) {
    const token = s.playersPool.get(player.id);
    const hasRoute = drill.skatePaths.some(path => path.ownerId === player.id);
    const playbackProgress = scrubbing || input.isPlaying ? input.progress : 0;
    const routeHeading = hasRoute
      ? getPlayerHeadingAtProgress(player, drill.skatePaths, playbackProgress)
      : player.role === 'G'
        ? player.x < RINK.centerX
          ? 0
          : Math.PI
        : player.team === 'home'
          ? 0
          : Math.PI;
    const isPuckHolder = currentHolder?.id === player.id;

    const options: PlayerVisualOptions = {
      isSelected: player.id === input.selectedPlayerId,
      isDragging: false,
      isMoving: input.movingPlayerId === player.id,
      isPassFrom: player.id === input.passFromPlayerId,
      isPuckHolder: !input.puck && isPuckHolder && drill.events.length > 0,
      showInitialPuck: !input.puck && player.hasPuck && drill.events.length === 0,
      heading: routeHeading,
      showRouteHandle: player.id === input.selectedPlayerId && !scrubbing && !input.isPlaying,
      isPreparingReceive: input.puck?.state === 'in_flight' && input.puck.intendedReceiverId === player.id,
      playbackFrame: scrubbing || input.isPlaying ? input.playerFrames[player.id] : undefined,
      trackedPuck: input.puck,
      jersey: player.team === 'home' ? jerseys.home : jerseys.away,
      screenRotation: input.camera.rotation ?? 0,
      zoom: input.camera.zoom,
    };
    updatePlayerToken(token, { player, options, quality: input.quality });
  }
  s.playersPool.end();

  updatePassCandidates(s.passCandidatesPool, passCandidates, players, drill.skatePaths);
  updateEditHandles(s.editHandlesPool, input);
  updatePuckTrail(s.puckTrail, input.puck, renderedEvents, input.quality);
  updateAnimatedPuck(s.animatedPuck, input.puck);
  updateDiagnostics(s.diagnostics, players, input.playerFrames, input.puck, input.showDiagnostics);

  const high = input.quality === 'high' && !input.reducedEffects;
  s.glowContainer.visible = high;
  if (high) {
    updateGlow(s.glow, input, players, passCandidates);
  }
}

export function destroyGameScene(scene: GameScene): void {
  scene.root.destroy({ children: true });
}
