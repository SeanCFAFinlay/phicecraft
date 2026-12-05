// ============================================================================
// DYNAMIC GAME LAYER
//
// Players, puck, routes, events, handles, previews, trails, effects and
// diagnostics. Redrawn for an authoring change or a playback frame; the rink
// underneath is untouched.
// ============================================================================

import type {
  AnimatedPuck,
  Camera,
  CoachMarker,
  Drill,
  DrillEvent,
  ID,
  PlaybackPlayerFrame,
  Player,
  Point,
} from '@/core/types';
import { jerseyColor } from '@/core/types';
import type { GhostTrailsSource } from '@/playback/playbackFrame';
import { RINK } from '@/core/constants';
import { drawPlayers } from '@/canvas/PlayerRenderer';
import { drawCoachTopDown } from '@/canvas/CoachRenderer';
import { drawEquipment } from '@/canvas/EquipmentRenderer';
import { drawMechanicsDiagnostics } from '@/canvas/DiagnosticsRenderer';
import {
  drawAnimatedPuck,
  drawDragPreview,
  drawEventEditHandles,
  drawEvents,
  drawGhostTrails,
  drawPassFromHighlight,
  drawRawSkate,
  drawRouteEditHandles,
  drawSkatePaths,
} from '@/canvas/PathRenderer';
import { drawDimmedPlayers, drawPassCandidates, type PassCandidateView } from '@/canvas/PassOverlay';
import { cameraMatrix } from '@/utils/geometry';
import { compileDrill } from '@/sim/compileDrill';
import { getCompiledEventEndpoints } from '@/sim/sampleFrame';
import type { RenderQuality } from '@/render/quality';
import { puckTrailPath, puckTrailStroke, type PuckTrailPath } from '@/render/puckTrailPath';

export interface DragPreview {
  kind: 'pass' | 'shoot';
  from: Point;
  to: Point;
  receiver: Player | null;
}

export interface DynamicLayerInput {
  camera: Camera;
  width: number;
  height: number;
  dpr: number;
  drill: Drill;
  /** Interpolated positions while playing or scrubbing; empty when at rest. */
  positions: Record<ID, Point>;
  playerFrames: Record<ID, PlaybackPlayerFrame>;
  puck: AnimatedPuck | null;
  ghostTrails: GhostTrailsSource;
  isPlaying: boolean;
  /**
   * True while a play is running, or outside Build. Route and event edit
   * handles are hidden either way - Preview and Present are read-only, and a
   * selection carried over from Build must not go on offering handles nobody
   * can use. Ghost trails are deliberately NOT gated by this: they stay tied
   * to `isPlaying` alone, because they explain the drill while Preview plays
   * it back.
   */
  suppressEditAffordances: boolean;
  progress: number;
  selectedPlayerId: ID | null;
  selectedEventId: ID | null;
  selectedCoachId?: ID | null;
  selectedEquipmentId?: ID | null;
  passFromPlayerId: ID | null;
  movingPlayerId: ID | null;
  /** The route being drawn right now, straight from the gesture machine. */
  transientRoute: { ownerId: ID; points: Point[] } | null;
  /**
   * Where a player being dragged currently is.
   *
   * This is TRANSIENT: it is not in the document and never reaches the
   * reducer. Moving a player used to dispatch `MOVE_PLAYER` on every pointer
   * frame, which rewrote `updatedAt`, allocated a new drill, bumped the
   * document revision, invalidated the review and woke the save coordinator -
   * sixty times a second, for a gesture that should be one edit.
   */
  draggedPlayer: { id: ID; point: Point } | null;
  draggedCoach?: { id: ID; point: Point } | null;
  draggedEquipment?: { id: ID; point: Point } | null;
  draggedRouteHandle?: { pathId: ID; index: number; point: Point } | null;
  draggedEventHandle?: { eventId: ID; part: 'waypoint' | 'end' | 'start'; index: number; point: Point } | null;
  dragPreview: DragPreview | null;
  /**
   * While a pass is armed: who can receive it, and how well. Computed once
   * when the pass is armed rather than per frame, because scoring a receiver
   * means solving an interception against a compiled drill.
   */
  passCandidates: { passerId: ID; candidates: PassCandidateView[] } | null;
  showDiagnostics: boolean;
  reducedEffects: boolean;
  /**
   * The auto-degrade tier from `useCanvasLayers` (perf-driven, orthogonal to
   * the document's own `reducedEffects` setting above). Canvas2D ignores it -
   * it never shed per-frame cost this way. The WebGL game scene
   * (`render/webgl/gameScene.ts`) uses it to shed glow/shadow effects under
   * sustained load: `'low'` drops them entirely, `'high'` alone enables the
   * BlurFilter passes.
   */
  quality: RenderQuality;
}

/**
 * A compiled-drill cache keyed by document identity. Compiling on every frame
 * was one of the biggest per-frame costs; the drill object only changes when
 * the document does.
 */
function drawPuckTrail(ctx: CanvasRenderingContext2D, trail: PuckTrailPath | null): void {
  if (!trail) return;
  const hex = `#${trail.color.toString(16).padStart(6, '0')}`;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = hex;
  for (const segment of trail.segments) {
    const { alpha, width } = puckTrailStroke(segment.fade);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(segment.from.x, segment.from.y);
    ctx.lineTo(segment.to.x, segment.to.y);
    ctx.stroke();
  }
  ctx.restore();
}

let compiledCacheKey: Drill | null = null;
let compiledCacheValue: ReturnType<typeof compileDrill> | null = null;

function compiledFor(drill: Drill): ReturnType<typeof compileDrill> {
  if (compiledCacheKey === drill && compiledCacheValue) return compiledCacheValue;
  compiledCacheKey = drill;
  compiledCacheValue = compileDrill(drill);
  return compiledCacheValue;
}

export function drawDynamicLayer(ctx: CanvasRenderingContext2D, input: DynamicLayerInput): void {
  const { camera, width, height, dpr, drill } = input;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const matrix = cameraMatrix(camera);
  const coaches: CoachMarker[] = drill.coaches ?? [];

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);

  const draggedCoach = input.draggedCoach;
  const activeCoaches = draggedCoach
    ? coaches.map(c => (c.id === draggedCoach.id ? { ...c, x: draggedCoach.point.x, y: draggedCoach.point.y } : c))
    : coaches;
  for (const coach of activeCoaches) drawCoachTopDown(ctx, coach, coach.id === input.selectedCoachId);
  const equipment = drill.equipment ?? [];
  const draggedEquip = input.draggedEquipment;
  const activeEquipment = draggedEquip
    ? equipment.map(e => (e.id === draggedEquip.id ? { ...e, position: draggedEquip.point } : e))
    : equipment;
  if (activeEquipment.length > 0) {
    drawEquipment(ctx, activeEquipment);
    if (input.selectedEquipmentId) {
      const selectedItem = activeEquipment.find(e => e.id === input.selectedEquipmentId);
      if (selectedItem) {
        ctx.save();
        ctx.translate(selectedItem.position.x, selectedItem.position.y);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const radius = selectedItem.kind === 'barrier' ? 24 : selectedItem.kind === 'mini-net' ? 22 : 18;
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // While playing or scrubbing, players render at their interpolated
  // positions. The drill itself is never touched.
  const scrubbing = Object.keys(input.positions).length > 0;
  const scrubbed = scrubbing
    ? drill.players.map(player => {
        const position = input.positions[player.id];
        return position ? { ...player, x: position.x, y: position.y } : player;
      })
    : drill.players;

  const dragged = input.draggedPlayer;
  const players = dragged
    ? scrubbed.map(player =>
        player.id === dragged.id ? { ...player, x: dragged.point.x, y: dragged.point.y } : player
      )
    : scrubbed;

  if (input.isPlaying) {
    drawGhostTrails(ctx, input.ghostTrails, players);
  }

  const jerseys = {
    home: jerseyColor('home', drill.settings),
    away: jerseyColor('away', drill.settings),
  };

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
  drawSkatePaths(ctx, renderedPaths, jerseys);

  if (input.transientRoute && input.transientRoute.points.length >= 2) {
    const owner = drill.players.find(player => player.id === input.transientRoute!.ownerId);
    drawRawSkate(ctx, input.transientRoute.points, owner?.team ?? 'home');
  }

  const compiled = compiledFor(drill);
  const renderedEvents: DrillEvent[] = compiled.events.map(compiledEvent => {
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
  drawEvents(ctx, renderedEvents, input.selectedEventId, {
    isPlaybackActive: playbackActive,
    activeEventId,
    completedEventIds,
  });

  if (input.dragPreview) {
    drawDragPreview(
      ctx,
      input.dragPreview.kind,
      input.dragPreview.from,
      input.dragPreview.receiver
        ? { x: input.dragPreview.receiver.x, y: input.dragPreview.receiver.y }
        : input.dragPreview.to,
      input.dragPreview.receiver,
      RINK.height
    );
  }

  if (input.passFromPlayerId) {
    const passFrom = players.find(player => player.id === input.passFromPlayerId);
    if (passFrom) drawPassFromHighlight(ctx, passFrom);
  }

  const playerOptions = {
    selectedPlayerId: input.selectedPlayerId,
    passFromPlayerId: input.passFromPlayerId,
    dragFromPlayer: null,
    movingPlayer: input.movingPlayerId
      ? players.find(player => player.id === input.movingPlayerId) ?? null
      : null,
    nodeActiveOwnerId: null,
    // Whenever the animated puck is on screen it is the single source of truth
    // for where the puck is - don't draw a second one on a player.
    showPuckIndicator: !input.puck,
    skatePaths: drill.skatePaths,
    playbackProgress: scrubbing || input.isPlaying ? input.progress : undefined,
    receivingPlayerId: input.puck?.state === 'in_flight' ? input.puck.intendedReceiverId : undefined,
    playerFrames: scrubbing || input.isPlaying ? input.playerFrames : undefined,
    reducedEffects: input.reducedEffects,
    trackedPuck: input.puck,
    jerseys: {
      home: jerseyColor('home', drill.settings),
      away: jerseyColor('away', drill.settings),
    },
    // The board turns to fit an upright phone; the numbers must not turn with it.
    screenRotation: camera.rotation ?? 0,
  };

  // Dim before the players are drawn, light after, so the ring sits on top of
  // the token rather than under the fade.
  const passCandidates = input.passCandidates;
  if (passCandidates) {
    drawDimmedPlayers(
      ctx,
      players,
      new Set(passCandidates.candidates.map(candidate => candidate.actorId)),
      passCandidates.passerId
    );
  }

  drawPlayers(ctx, players, drill.events, playerOptions);

  if (passCandidates) {
    drawPassCandidates(
      ctx,
      passCandidates.candidates,
      id => players.find(player => player.id === id) ?? { x: 0, y: 0 },
      drill.skatePaths
    );
  }

  // Edit handles: reshape the selected player's route or bend/re-aim the
  // selected puck line. Hidden during playback, and outside Build.
  if (!input.isPlaying && !input.suppressEditAffordances) {
    if (input.selectedPlayerId) {
      const route = drill.skatePaths.find(path => path.ownerId === input.selectedPlayerId);
      if (route && route.points.length >= 2) {
        let pts = route.points;
        if (input.draggedRouteHandle && (input.draggedRouteHandle.pathId === route.id || input.selectedPlayerId === route.ownerId)) {
          pts = pts.map((p, idx) => (idx === input.draggedRouteHandle!.index ? input.draggedRouteHandle!.point : p));
        }
        drawRouteEditHandles(ctx, pts);
      }
    }
    if (input.selectedEventId) {
      const event = drill.events.find(item => item.id === input.selectedEventId);
      if (event) {
        let ev = event;
        if (input.draggedEventHandle && input.draggedEventHandle.eventId === event.id) {
          if (input.draggedEventHandle.part === 'end') {
            ev = { ...ev, toPoint: input.draggedEventHandle.point };
          } else if (input.draggedEventHandle.part === 'start') {
            ev = { ...ev, fromPoint: input.draggedEventHandle.point };
          } else if (input.draggedEventHandle.part === 'waypoint' && ev.waypoints) {
            ev = {
              ...ev,
              waypoints: ev.waypoints.map((w, idx) => (idx === input.draggedEventHandle!.index ? input.draggedEventHandle!.point : w)),
            };
          }
        }
        drawEventEditHandles(ctx, ev);
      }
    }
  }

  // The same streak behind a passed or shot puck the WebGL board draws.
  if (input.quality !== 'low') drawPuckTrail(ctx, puckTrailPath(input.puck, renderedEvents));

  if (input.puck?.visible) {
    drawAnimatedPuck(ctx, input.puck.x, input.puck.y, input.puck.state);
  }

  if (input.showDiagnostics) {
    drawMechanicsDiagnostics(ctx, players, input.playerFrames, input.puck);
  }

  ctx.restore();

  void width;
  void height;
}

/** Drop the compiled-drill cache, e.g. when a test wants a clean slate. */
export function resetCompiledCache(): void {
  compiledCacheKey = null;
  compiledCacheValue = null;
}
