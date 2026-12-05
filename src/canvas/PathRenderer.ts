// ============================================================================
// PATH RENDERER - Skate paths, passes, shots visualization
// ============================================================================

import type { CurveShape, Point, SkatePath, DrillEvent, Player, ID } from '@/core/types';
import type { GhostTrailsSource } from '@/playback/playbackFrame';
import { COLORS, RINK } from '@/core/constants';
import { pointAtParameter } from '@/utils/geometry';
import { controlMidpoints, expandCurve } from '@/utils/curves';
import { flightControls } from '@/sim/flightPath';

/**
 * Draw an arrow head at the end of a line
 */
function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  size: number = 11
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(angle - 0.38), y2 - size * Math.sin(angle - 0.38));
  ctx.lineTo(x2 - size * Math.cos(angle + 0.38), y2 - size * Math.sin(angle + 0.38));
  ctx.closePath();
  ctx.fill();
}

/**
 * Stroke an already-expanded line, with an arrow head at the end.
 *
 * The points handed in are the final geometry - `expandCurve` has already
 * applied the line's shape. This deliberately does NOT smooth again: a second
 * pass of quadratic smoothing would round the corners a polyline exists to
 * keep sharp, and would put the drawn line somewhere other than where the
 * simulation puts the skater or puck.
 */
function drawExpandedLine(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  dashed: boolean,
  lineWidth: number = 2.5
): void {
  if (!points || points.length < 2) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dashed ? [9, 6] : []);

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrow head
  const n = points.length;
  drawArrowHead(
    ctx,
    points[n - 2].x,
    points[n - 2].y,
    points[n - 1].x,
    points[n - 1].y,
    color,
    12
  );

  ctx.restore();
}

/**
 * Draw a small badge with a number
 */
function drawBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  color: string
): void {
  // Background
  ctx.fillStyle = 'rgba(4, 10, 18, 0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();

  // Border
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();

  // Text
  ctx.fillStyle = color;
  ctx.font = 'bold 10px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 0.5);
}

/**
 * Draw a puck dot indicator
 */
function drawPuckDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string
): void {
  // Shadow
  ctx.fillStyle = 'rgba(0, 20, 40, 0.25)';
  ctx.beginPath();
  ctx.arc(x, y + 1.2, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Draw a directional flow chevron along a path to indicate direction of travel
 */
function drawChevron(
  ctx: CanvasRenderingContext2D,
  pt: Point,
  angle: number,
  color: string,
  size: number = 7.5
): void {
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.7, -size * 0.6);
  ctx.lineTo(size * 0.35, 0);
  ctx.lineTo(-size * 0.7, size * 0.6);
  ctx.stroke();
  ctx.restore();
}

function drawStopBar(ctx: CanvasRenderingContext2D, prev: Point, end: Point, color: string): void {
  const angle = Math.atan2(end.y - prev.y, end.x - prev.x) + Math.PI / 2;
  const half = 8.5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(end.x - Math.cos(angle) * half, end.y - Math.sin(angle) * half);
  ctx.lineTo(end.x + Math.cos(angle) * half, end.y + Math.sin(angle) * half);
  ctx.stroke();
  ctx.restore();
}

function drawSkateSegment(
  ctx: CanvasRenderingContext2D,
  line: Point[],
  color: string,
  glowColor: string,
  chevronColor: string,
  mode: SkatePath['mode'],
  finish: SkatePath['finish'],
  drawEndArrow: boolean
): void {
  if (line.length < 2) return;

  // Ice contact drop shadow
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 24, 48, 0.12)';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.beginPath();
  line.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y + 1.8);
    else ctx.lineTo(p.x, p.y + 1.8);
  });
  ctx.stroke();
  ctx.restore();

  // Glow effect
  ctx.save();
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  ctx.beginPath();
  line.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  // Main line: forward skate is solid, backward is dashed, glide is dotted
  if (mode === 'glide') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    line.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
    if (drawEndArrow) {
      const prev = line[line.length - 2];
      const end = line[line.length - 1];
      drawArrowHead(ctx, prev.x, prev.y, end.x, end.y, color, 12);
    }
  } else {
    const isDashed = mode === 'backward';
    drawExpandedLine(ctx, line, color, isDashed, 2.8);
  }

  // Directional flow chevrons at 25%, 50%, 75% of route
  [0.25, 0.5, 0.75].forEach(t => {
    const t0 = Math.max(0, t - 0.02);
    const t1 = Math.min(1, t + 0.02);
    const p0 = pointAtParameter(line, t0);
    const p1 = pointAtParameter(line, t1);
    const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const pt = pointAtParameter(line, t);
    drawChevron(ctx, pt, angle, chevronColor, 7.5);
  });

  if (finish === 'stop') {
    drawStopBar(ctx, line[line.length - 2], line[line.length - 1], color);
  }
}

/**
 * Draw a skate path
 */
export function drawSkatePath(
  ctx: CanvasRenderingContext2D,
  path: SkatePath,
  jerseys?: { home: string; away: string }
): void {
  const customHex = jerseys ? (path.team === 'home' ? jerseys.home : jerseys.away) : null;
  const color = customHex
    ? customHex
    : path.team === 'home'
      ? 'rgba(215, 48, 58, 0.86)'
      : 'rgba(48, 128, 255, 0.86)';
  const glowColor = path.team === 'home' ? 'rgba(215, 48, 58, 0.08)' : 'rgba(48, 128, 255, 0.08)';
  const chevronColor = customHex ? customHex : color.replace('0.86', '0.82');

  const shape = path.shape ?? 'spline';
  if (path.legs && path.legs.length > 0) {
    path.legs.forEach((leg, idx) => {
      if (!leg.points || leg.points.length < 2) return;
      const line = expandCurve(leg.points, shape);
      const isLast = idx === path.legs!.length - 1;
      drawSkateSegment(ctx, line, color, glowColor, chevronColor, leg.mode ?? path.mode, leg.finish ?? path.finish, isLast);
    });
    return;
  }

  const line = expandCurve(path.points, shape);
  drawSkateSegment(ctx, line, color, glowColor, chevronColor, path.mode, path.finish, true);
}

/**
 * Draw all skate paths
 */
export function drawSkatePaths(
  ctx: CanvasRenderingContext2D,
  paths: SkatePath[],
  jerseys?: { home: string; away: string }
): void {
  paths.forEach(path => drawSkatePath(ctx, path, jerseys));
}

/**
 * Draw a raw skate path being drawn
 */
export function drawRawSkate(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  team: 'home' | 'away'
): void {
  if (points.length < 2) return;

  const color = team === 'home'
    ? 'rgba(215, 48, 58, 0.28)'
    : 'rgba(48, 128, 255, 0.28)';

  drawExpandedLine(ctx, points, color, true, 2);
}

/**
 * The line a puck event travels: release point, authored waypoints,
 * destination, expanded through the event's shape.
 *
 * This is the same expansion the simulation uses, so the drawn line and the
 * flown line are one geometry rather than two that happen to look similar.
 */
export function eventFlightLine(event: DrillEvent): Point[] {
  return expandCurve(
    flightControls(event, event.fromPoint, event.toPoint),
    event.shape ?? 'spline'
  );
}

/**
 * Draw pass event
 */
export function drawPassEvent(
  ctx: CanvasRenderingContext2D,
  event: DrillEvent & { type: 'pass' },
  eventNumber: number
): void {
  const color = event.team === 'home'
    ? COLORS.pass.home
    : COLORS.pass.away;

  const arcPoints = eventFlightLine(event);

  // Subtle ice drop shadow beneath pass flight line
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 24, 48, 0.12)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  arcPoints.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y + 1.6);
    else ctx.lineTo(p.x, p.y + 1.6);
  });
  ctx.stroke();
  ctx.restore();

  drawExpandedLine(ctx, arcPoints, color, true, 2.8);

  // Puck dots at start and end
  drawPuckDot(ctx, event.fromPoint.x, event.fromPoint.y, color);
  drawPuckDot(ctx, event.toPoint.x, event.toPoint.y, color);

  // Badge at midpoint
  const mp = arcPoints[Math.floor(arcPoints.length / 2)];
  const dx = event.toPoint.x - event.fromPoint.x;
  const dy = event.toPoint.y - event.fromPoint.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;

  drawBadge(ctx, mp.x - (dy / len) * 14, mp.y + (dx / len) * 14, String(eventNumber), color);
}

/**
 * Draw shot event
 */
export function drawShotEvent(
  ctx: CanvasRenderingContext2D,
  event: DrillEvent & { type: 'shot' | 'dump' },
  eventNumber: number
): void {
  const color = COLORS.shot;

  const arcPoints = eventFlightLine(event);

  // Velocity glow trail
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 107, 15, 0.22)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  arcPoints.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  // Ice contact drop shadow
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 24, 48, 0.14)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  arcPoints.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y + 1.8);
    else ctx.lineTo(p.x, p.y + 1.8);
  });
  ctx.stroke();
  ctx.restore();

  drawExpandedLine(ctx, arcPoints, color, false, 3.2);

  // Concentric target rings at net
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 107, 15, 0.38)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(event.toPoint.x, event.toPoint.y, 22, 0, Math.PI * 2);
  ctx.stroke();

  // Inner bullseye ring
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 107, 15, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(event.toPoint.x, event.toPoint.y, 9, 0, Math.PI * 2);
  ctx.stroke();

  // Center bullseye pip
  ctx.fillStyle = 'rgba(255, 107, 15, 0.9)';
  ctx.beginPath();
  ctx.arc(event.toPoint.x, event.toPoint.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Badge
  const mp = arcPoints[Math.floor(arcPoints.length / 2)];
  drawBadge(ctx, mp.x, mp.y - 16, String(eventNumber), color);
}

export interface CanvasEventHighlight {
  isPlaybackActive: boolean;
  activeEventId: ID | null;
  completedEventIds: ReadonlySet<ID>;
}

/**
 * Draw a dump / area-pass event (dashed amber arc + loose-puck landing zone, distinct from shot bullseye)
 */
function drawDumpEvent(ctx: CanvasRenderingContext2D, event: DrillEvent, eventNumber: number): void {
  const color = '#f59e0b';
  const arcPoints = eventFlightLine(event);
  if (arcPoints.length < 2) return;

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 24, 48, 0.2)';
  ctx.lineWidth = 4.2;
  ctx.setLineDash([8, 5]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  arcPoints.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y + 1.6);
    else ctx.lineTo(p.x, p.y + 1.6);
  });
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  arcPoints.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  const prev = arcPoints[arcPoints.length - 2];
  const end = arcPoints[arcPoints.length - 1];
  drawArrowHead(ctx, prev.x, prev.y, end.x, end.y, color, 12);

  // Loose-puck landing zone ring
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(event.toPoint.x, event.toPoint.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const mp = arcPoints[Math.floor(arcPoints.length / 2)];
  drawBadge(ctx, mp.x, mp.y - 16, String(eventNumber), color);
}

/**
 * Draw all drill events
 */
export function drawEvents(
  ctx: CanvasRenderingContext2D,
  events: DrillEvent[],
  selectedEventId?: ID | null,
  highlight?: CanvasEventHighlight
): void {
  const playbackActive = Boolean(highlight?.isPlaybackActive);
  events.forEach((event, index) => {
    const eventNumber = index + 1;
    const isActive = playbackActive && highlight?.activeEventId === event.id;
    const isCompleted = playbackActive && Boolean(highlight?.completedEventIds.has(event.id));

    ctx.save();
    if (playbackActive) {
      ctx.globalAlpha = isActive ? 1 : isCompleted ? 0.42 : 0.68;
    }

    if (event.type === 'pass') {
      drawPassEvent(ctx, event, eventNumber);
    } else if (event.type === 'shot') {
      drawShotEvent(ctx, event, eventNumber);
    } else if (event.type === 'dump') {
      drawDumpEvent(ctx, event, eventNumber);
    } else if (event.type === 'pickup') {
      ctx.save();
      ctx.strokeStyle = '#00e676';
      ctx.fillStyle = 'rgba(0,230,118,.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(event.toPoint.x, event.toPoint.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawBadge(ctx, event.toPoint.x, event.toPoint.y - 23, String(eventNumber), '#00e676');
      ctx.restore();
    }

    if (event.id === selectedEventId) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      for (const point of [event.fromPoint, event.toPoint]) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  });
}

/**
 * Draw drag preview (pass or shot being dragged)
 */
export function drawDragPreview(
  ctx: CanvasRenderingContext2D,
  dragType: 'pass' | 'shoot',
  fromPoint: Point,
  toPoint: Point,
  targetPlayer: Player | null,
  rinkHeight: number
): void {
  const color = dragType === 'pass'
    ? 'rgba(255, 210, 10, 0.7)'
    : 'rgba(255, 107, 15, 0.7)';

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 5]);
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(fromPoint.x, fromPoint.y);
  ctx.lineTo(toPoint.x, toPoint.y);
  ctx.stroke();

  ctx.setLineDash([]);
  drawArrowHead(ctx, fromPoint.x, fromPoint.y, toPoint.x, toPoint.y, color, 13);

  // Highlight target player for pass
  if (dragType === 'pass' && targetPlayer) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(targetPlayer.x, targetPlayer.y, rinkHeight * 0.055, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = color;
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`PASS -> #${targetPlayer.number}`, targetPlayer.x, targetPlayer.y - rinkHeight * 0.058 - 12);
  }

  // Highlight nets for shot
  if (dragType === 'shoot') {
    const netL = { x: RINK.netLeftX, y: RINK.netLeftY };
    const netR = { x: RINK.netRightX, y: RINK.netRightY };

    const distL = Math.sqrt((toPoint.x - netL.x) ** 2 + (toPoint.y - netL.y) ** 2);
    const distR = Math.sqrt((toPoint.x - netR.x) ** 2 + (toPoint.y - netR.y) ** 2);
    const nearerNet = distL < distR ? netL : netR;

    [netL, netR].forEach(net => {
      const isNear = net === nearerNet;
      ctx.strokeStyle = isNear ? 'rgba(255, 107, 15, 0.7)' : 'rgba(255, 107, 15, 0.25)';
      ctx.lineWidth = isNear ? 2.5 : 1.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(net.x, net.y, 26, 0, Math.PI * 2);
      ctx.stroke();

      if (isNear) {
        ctx.fillStyle = 'rgba(255, 107, 15, 0.65)';
        ctx.font = 'bold 10px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SHOOT', net.x, net.y);
      }
    });
  }

  ctx.restore();
}

// ============================================================================
// EDIT HANDLES
//
// Every control point of a line is a grabbable handle, and the midpoint of
// each segment is an "add a point here" affordance. Before this, a route
// showed five RESAMPLED proxies and dragging one replaced the whole path with
// a five-point smooth - so adjusting a route destroyed the route.
// ============================================================================

/** Handle radius in world units. Matches the hit radius in useHitTesting. */
export const CONTROL_HANDLE_RADIUS = 7;
export const ADD_HANDLE_RADIUS = 5;

function drawControlHandle(
  ctx: CanvasRenderingContext2D,
  point: Point,
  accent: string,
  fill: string
): void {
  ctx.beginPath();
  ctx.arc(point.x, point.y, CONTROL_HANDLE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(point.x, point.y, CONTROL_HANDLE_RADIUS, 0, Math.PI * 2);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#eaffff';
  ctx.fill();
}

/** A hollow "+" marker: tap it to insert a control point on that segment. */
function drawAddHandle(ctx: CanvasRenderingContext2D, point: Point, accent: string): void {
  ctx.beginPath();
  ctx.arc(point.x, point.y, ADD_HANDLE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4, 14, 24, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(point.x - 2.6, point.y);
  ctx.lineTo(point.x + 2.6, point.y);
  ctx.moveTo(point.x, point.y - 2.6);
  ctx.lineTo(point.x, point.y + 2.6);
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/**
 * Handles for reshaping a skate route.
 *
 * Index 0 is pinned to the player and is not draggable; everything after it
 * is a real control point of the stored polygon.
 */
export function drawRouteEditHandles(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  shape: CurveShape = 'spline'
): void {
  if (points.length < 2) return;

  ctx.save();
  ctx.setLineDash([]);

  // Faint control polygon, so the relationship between handles and the drawn
  // line is legible - especially for a spline, which bows away from it.
  if (shape === 'spline' && points.length > 2) {
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = 'rgba(0, 200, 240, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const { point } of controlMidpoints(points)) {
    drawAddHandle(ctx, point, 'rgba(0, 200, 240, 0.75)');
  }

  for (let index = 1; index < points.length; index++) {
    drawControlHandle(ctx, points[index], COLORS.cyan, 'rgba(0, 200, 240, 0.28)');
  }

  ctx.restore();
}

/**
 * Handles for reshaping a puck line: one per waypoint, an endpoint handle for
 * shots and dumps, and an add-affordance on every segment.
 */
export function drawEventEditHandles(ctx: CanvasRenderingContext2D, event: DrillEvent): void {
  const controls = flightControls(event, event.fromPoint, event.toPoint);

  ctx.save();
  ctx.setLineDash([]);

  if ((event.shape ?? 'spline') === 'spline' && controls.length > 2) {
    ctx.beginPath();
    controls.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = 'rgba(255, 214, 10, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const { point } of controlMidpoints(controls)) {
    drawAddHandle(ctx, point, 'rgba(255, 214, 10, 0.8)');
  }

  // Waypoints: gold diamonds, so they read as puck-line controls rather than
  // route controls.
  for (const waypoint of event.waypoints ?? []) {
    ctx.save();
    ctx.translate(waypoint.x, waypoint.y);
    ctx.fillStyle = 'rgba(255, 214, 10, 0.22)';
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2.4;
    const d = 9;
    ctx.beginPath();
    ctx.moveTo(0, -d);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d);
    ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff7d6';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // A shot or dump ends on open ice or a net, so its source and target are re-aimable.
  if (event.type === 'shot' || event.type === 'dump') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(event.fromPoint.x, event.fromPoint.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 24, 35, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#00e676';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(event.toPoint.x, event.toPoint.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 24, 35, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.orange;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draw ghost trails during playback
 */
export function drawGhostTrails(
  ctx: CanvasRenderingContext2D,
  trails: GhostTrailsSource,
  players: Player[]
): void {
  trails.forEach((playerId, trail) => {
    if (!trail || trail.length < 2) return;

    const player = players.find(p => p.id === playerId);
    const rgb = player
      ? player.team === 'home' ? '220, 57, 70' : '58, 134, 255'
      : '180, 180, 180';

    ctx.save();
    ctx.lineCap = 'round';

    for (let i = 1; i < trail.length; i++) {
      const alpha = (i / trail.length) * 0.26;
      const width = Math.max(1, (i / trail.length) * 5);

      ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }

    ctx.restore();
  });
}

/**
 * Draw animated puck
 */
export function drawAnimatedPuck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: 'possessed' | 'in_flight' | 'loose' | 'shot' | 'dead' = 'possessed'
): void {
  ctx.save();
  if (state === 'in_flight' || state === 'shot') {
    ctx.shadowColor = state === 'shot' ? 'rgba(255,107,15,.9)' : 'rgba(255,214,10,.9)';
    ctx.shadowBlur = 10;
  } else if (state === 'loose') {
    ctx.shadowColor = 'rgba(255,255,255,.85)';
    ctx.shadowBlur = 7;
  }
  ctx.fillStyle = '#111';
  ctx.strokeStyle = state === 'loose' ? '#ffffff' : 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = state === 'loose' ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw pass-from selection highlight
 */
export function drawPassFromHighlight(
  ctx: CanvasRenderingContext2D,
  player: Player
): void {
  ctx.strokeStyle = 'rgba(255, 210, 10, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(player.x, player.y, RINK.height * 0.044 + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}
