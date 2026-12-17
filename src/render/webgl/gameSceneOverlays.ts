// ============================================================================
// GAME SCENE — overlay groups
//
// One `update*` function per port-order group (ghost trails, skate paths +
// transient route, events + flight lines, drag preview, pass-from highlight,
// dimmed players + pass candidates, edit handles, animated puck, diagnostics,
// glow), split out of `gameScene.ts` to keep that file a thin orchestrator
// (assembly + per-frame call order) rather than a ~700-line monolith.
//
// Every function here is drawn from the SAME `DynamicLayerInput` fields the
// Canvas2D path reads, reusing its pure geometry functions (`expandCurve`,
// `eventFlightLine`, `CONTROL_HANDLE_RADIUS`/`ADD_HANDLE_RADIUS`) rather than
// re-deriving them - see gameScene.ts's file header for the fuller rationale.
// ============================================================================

import { Container, FillGradient, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { redraw } from './redraw';
import type { AnimatedPuck, CoachMarker, DrillAnnotation, DrillEvent, EquipmentItem, ID, Player, PlaybackPlayerFrame, Point, SkatePath } from '@/core/types';
import type { DragPreview, DynamicLayerInput } from '@/components/canvas/renderDynamic';
import type { PassCandidateView } from '@/canvas/PassOverlay';
import type { CatchQuality } from '@/editor/passing/passTargetService';
import { PLAYER_RADIUS, RINK, SIMULATION } from '@/core/constants';
import { expandCurve, controlMidpoints } from '@/utils/curves';
import { pointAtParameter } from '@/utils/geometry';
import { flightControls } from '@/sim/flightPath';
import { getCurrentPuckHolder } from '@/engine/puck';
import { CONTROL_HANDLE_RADIUS, eventFlightLine } from '@/canvas/PathRenderer';
import type { RenderQuality } from '@/render/quality';
import { puckTrailPath, puckTrailStroke } from '@/render/puckTrailPath';
import { polylineOf, type DashPattern } from './dashedLine';
import type { GraphicsKeyedPool, TokenPool } from './gameScenePool';

// ----------------------------------------------------------------------------
// Small drawing helpers shared across groups
// ----------------------------------------------------------------------------

function rgb(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

function strokeSolidLine(g: Graphics, points: Point[], color: number, alpha: number, width: number): void {
  if (points.length < 2) return;
  g.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
  g.stroke({ color, alpha, width, cap: 'round', join: 'round' });
}

function strokeDashedLine(g: Graphics, points: Point[], pattern: DashPattern, color: number, alpha: number, width: number): void {
  for (const segment of polylineOf(points, pattern)) {
    strokeSolidLine(g, segment, color, alpha, width);
  }
}

function drawArrowHead(g: Graphics, from: Point, to: Point, color: number, alpha: number, size = 12): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const p1 = { x: to.x - size * Math.cos(angle - 0.36), y: to.y - size * Math.sin(angle - 0.36) };
  const notch = { x: to.x - size * 0.72 * Math.cos(angle), y: to.y - size * 0.72 * Math.sin(angle) };
  const p2 = { x: to.x - size * Math.cos(angle + 0.36), y: to.y - size * Math.sin(angle + 0.36) };
  g.moveTo(to.x, to.y)
    .lineTo(p1.x, p1.y)
    .lineTo(notch.x, notch.y)
    .lineTo(p2.x, p2.y)
    .closePath()
    .fill({ color, alpha })
    .stroke({ color: 0x07101c, alpha: 0.35 * alpha, width: 1 });
}

const BADGE_STYLE: TextStyleOptions = {
  fontSize: 10.5,
  fontWeight: '800',
  fontFamily: '"Plus Jakarta Sans", system-ui, -apple-system, Arial, sans-serif',
  fill: '#f8fafc',
};

function drawBadge(g: Graphics, label: Text, x: number, y: number, text: string, color: number): void {
  // Broadcast obsidian-glass medallion with luminous colored ring
  g.circle(x, y + 1.4, 11.2).fill({ color: 0x030812, alpha: 0.34 });
  g.circle(x, y, 10.5).fill({ color: 0x07101c, alpha: 0.96 }).stroke({ color, width: 2.2 });
  g.circle(x, y, 8.6).stroke({ color: 0xffffff, alpha: 0.14, width: 0.8 });
  label.text = text;
  label.position.set(x, y + 0.4);
  label.style.fill = '#f8fafc';
}

/** `'low'` sheds glow/shadow effects entirely (the audit's effect-shedding tier). */
function effectsEnabled(quality: RenderQuality): boolean {
  return quality !== 'low';
}

// ----------------------------------------------------------------------------
// Coaches — the FIRST flat-board group, matching Canvas's paint position
// (renderDynamic.ts draws `drawCoachTopDown` before ghost trails/skate
// paths/everything else, so the play always draws over a coach marker, not
// under it). Only the pure `PLAYER_RADIUS` constant `CoachRenderer.ts` itself
// builds on is reused - `drawCoachTopDown` has no other pure helper to share
// (it is a self-contained Canvas 2D painter, same as `drawArenaCoaches`'s
// tabletop counterpart, which stays covered by the Canvas2D pass-through).
//
// SIMPLIFICATION (documented, same spirit as the player vector fallback):
// a jacket disc, a toque band, a face, a beard blob and a clipboard tab -
// not a hand-port of `CoachRenderer.ts`'s exact bezier beard/moustache/eye
// shapes or its drop-shadow (no BlurFilter outside the dedicated glow
// container, per the brief's rule). The flat view never marks a coach
// selected (`renderDynamic.ts` always passes `isSelected: false`), so no
// selection ring is ported either - there is nothing to port, not a gap.
// ----------------------------------------------------------------------------

const COACH_RADIUS = PLAYER_RADIUS * 1.28;

export interface CoachToken {
  container: Container;
  body: Graphics;
  selectionRing: Graphics;
  label: Text;
}

const COACH_LABEL_STYLE: TextStyleOptions = {
  fontSize: Math.max(6, COACH_RADIUS * 0.42),
  fontWeight: '700',
  fontFamily: 'Arial, sans-serif',
  fill: 'rgba(230, 240, 248, 0.9)',
};

export function createCoachToken(): CoachToken {
  const container = new Container({ label: 'coach' });
  const selectionRing = new Graphics();
  const body = new Graphics();
  const label = new Text({ text: 'COACH', resolution: 3, style: COACH_LABEL_STYLE });
  label.anchor.set(0.5, 0);
  label.position.set(0, COACH_RADIUS + 2);
  container.addChild(selectionRing, body, label);
  return { container, body, selectionRing, label };
}

function drawCoachBody(g: Graphics): void {
  const r = COACH_RADIUS;
  g.clear();

  // Ice contact shadow
  g.ellipse(1.5, 3, r * 1.04, r * 0.96).fill({ color: 0x030c18, alpha: 0.3 });

  const jacket = new FillGradient({
    end: { x: 0, y: 1 },
    colorStops: [
      { offset: 0, color: '#273a52' },
      { offset: 1, color: '#0e1726' },
    ],
  });
  // Broadcast white keyline around coach jacket
  g.circle(0, 0, r).fill(jacket).stroke({ color: 0xffffff, alpha: 0.9, width: 1.8 });
  // Subtle shoulder collar seam
  g.arc(0, 0, r * 0.84, Math.PI * 1.15, Math.PI * 1.85).stroke({ color: 0x38bdf8, alpha: 0.45, width: 1.4 });

  // Toque band across the top of the head.
  g.roundRect(-r * 0.58, -r * 0.62, r * 1.16, r * 0.46, r * 0.22)
    .fill('#c81e3a')
    .stroke({ color: 0x0f172a, alpha: 0.45, width: 0.9 });
  // Face.
  g.ellipse(0, r * 0.06, r * 0.48, r * 0.46).fill('#e7b48c');
  // Beard covering the lower face.
  g.ellipse(0, r * 0.28, r * 0.46, r * 0.28).fill('#5e3d24');
  // Clipboard tucked to the side with miniature rink markings.
  g.roundRect(r * 0.48, -r * 0.24, r * 0.54, r * 0.72, 2.2)
    .fill('#f1f5f9')
    .stroke({ color: '#0f172a', width: 1.2 });
  g.rect(r * 0.62, -r * 0.28, r * 0.26, r * 0.14).fill('#475569');
  g.moveTo(r * 0.56, r * 0.12).lineTo(r * 0.94, r * 0.12).stroke({ color: '#dc2626', width: 0.9 });
}

export function updateCoaches(
  pool: TokenPool<CoachToken>,
  coaches: CoachMarker[],
  selectedCoachId?: ID | null
): void {
  pool.begin();
  for (const coach of coaches) {
    const token = pool.get(coach.id);
    token.container.position.set(coach.x, coach.y);
    // Drawn once: the jacket gradient is a texture, and making one per coach
    // per frame was a steady stream of GPU uploads during playback.
    redraw(token.body, 'coach', drawCoachBody);
    const selected = coach.id === selectedCoachId;
    redraw(token.selectionRing, selected ? 'on' : 'off', g => {
      if (selected) g.circle(0, 0, COACH_RADIUS + 4).stroke({ color: 0x38bdf8, alpha: 0.9, width: 2.2 });
    });
  }
  pool.end();
}

// ----------------------------------------------------------------------------
// Training Equipment (cones, tires, mini-nets, barriers, gates, puck piles)
// ----------------------------------------------------------------------------

export interface EquipmentToken {
  container: Container;
  body: Graphics;
  selectionRing: Graphics;
}

export function createEquipmentToken(): EquipmentToken {
  const container = new Container({ label: 'equipment' });
  const selectionRing = new Graphics();
  const body = new Graphics();
  container.addChild(selectionRing, body);
  return { container, body, selectionRing };
}

function drawConeGraphic(g: Graphics): void {
  // Shadow
  g.ellipse(1.5, 3.5, 12, 7.5).fill({ color: 0x000f1e, alpha: 0.28 });
  // Base
  g.roundRect(-9, -9, 18, 18, 3.5).fill(0x9a3412).stroke({ color: 0x7c2d12, width: 1.2 });
  // Conical body
  g.circle(0, 0, 7.8).fill(0xea580c);
  // Reflective collar
  g.circle(0, 0, 4.8).fill(0xffffff).stroke({ color: 0xc2410c, alpha: 0.55, width: 0.8 });
  // Tip
  g.circle(0, 0, 1.8).fill(0x431407);
}

function drawTireGraphic(g: Graphics): void {
  const outerR = 13.5;
  const innerR = 5.5;
  g.circle(2, 3, outerR + 1).fill({ color: 0x000c18, alpha: 0.35 });
  g.circle(0, 0, outerR).fill(0x1e293b);
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const x1 = Math.cos(angle) * (outerR - 2.8);
    const y1 = Math.sin(angle) * (outerR - 2.8);
    const x2 = Math.cos(angle) * outerR;
    const y2 = Math.sin(angle) * outerR;
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x090d16, width: 1.6 });
  }
  g.circle(0, 0, outerR - 3.5).stroke({ color: 0x475569, width: 1.4 });
  g.circle(0, 0, innerR + 1.2).stroke({ color: 0x64748b, width: 1.2 });
  g.circle(0, 0, innerR).fill(0x050811);
}

function drawMiniNetGraphic(g: Graphics): void {
  const halfW = 16;
  const d = 19;
  g.poly([-halfW - 2, 2, -halfW * 0.72 - 1, d + 3, halfW * 0.72 + 3, d + 3, halfW + 2, 2]).fill({ color: 0x000f1e, alpha: 0.28 });
  g.poly([-halfW, 0, -halfW * 0.72, d, halfW * 0.72, d, halfW, 0]).fill({ color: 0xf0f8ff, alpha: 0.52 });
  g.moveTo(-halfW * 0.7, 0).lineTo(halfW * 0.45, d);
  g.moveTo(-halfW * 0.2, 0).lineTo(halfW * 0.7, d * 0.7);
  g.moveTo(-halfW * 0.9, d * 0.35).lineTo(0, d);
  g.moveTo(halfW * 0.7, 0).lineTo(-halfW * 0.45, d);
  g.moveTo(halfW * 0.2, 0).lineTo(-halfW * 0.7, d * 0.7);
  g.moveTo(halfW * 0.9, d * 0.35).lineTo(0, d);
  g.stroke({ color: 0x647d91, alpha: 0.5, width: 0.85 });
  g.moveTo(-halfW * 0.72, d).lineTo(halfW * 0.72, d).stroke({ color: 0xffffff, alpha: 0.85, width: 2.2 });
  g.moveTo(-halfW, d).lineTo(-halfW, 0).lineTo(halfW, 0).lineTo(halfW, d).stroke({ color: 0xdc2626, width: 3, cap: 'round', join: 'round' });
  g.moveTo(-halfW + 3, -0.6).lineTo(halfW - 3, -0.6).stroke({ color: 0xffffff, alpha: 0.65, width: 1 });
  g.circle(-halfW, 0, 2.5).fill(0xb91c1c);
  g.circle(halfW, 0, 2.5).fill(0xb91c1c);
}

function drawBarrierGraphic(g: Graphics, size?: { width: number; height: number }): void {
  const w = size?.width ?? 68;
  const h = size?.height ?? 17;
  const r = h / 2;
  g.roundRect(-w / 2 + 1.5, -h / 2 + 3.5, w, h, r).fill({ color: 0x000f1e, alpha: 0.32 });
  g.roundRect(-w / 2, -h / 2, w, h, r).fill(0x0284c7);
  g.roundRect(-w / 2, -h / 2, w, h, r).stroke({ color: 0x38bdf8, width: 1.8 });
  g.moveTo(-w / 2 + r, 0).lineTo(w / 2 - r, 0).stroke({ color: 0xffffff, alpha: 0.45, width: 1 });
  g.rect(-w / 2 + 2, -3, 3, 6).fill(0x0f172a);
  g.rect(w / 2 - 5, -3, 3, 6).fill(0x0f172a);
}

function drawGateGraphic(g: Graphics, size?: { width: number; height: number }): void {
  const span = size?.width ?? 52;
  const halfSpan = span / 2;
  g.roundRect(-halfSpan - 4, 3, span + 8, 5, 2.5).fill({ color: 0x000f1e, alpha: 0.25 });
  g.roundRect(-halfSpan, -2.5, span, 5, 2.5).fill(0xf8fafc).stroke({ color: 0x0284c7, width: 1.2 });
  for (let x = -halfSpan + 6; x < halfSpan - 6; x += 10) {
    g.moveTo(x - 2, -2).lineTo(x + 2, 2).stroke({ color: 0xe11d48, width: 2.2 });
  }
  g.circle(-halfSpan, 0, 5).fill(0xea580c).stroke({ color: 0x7c2d12, width: 1 });
  g.circle(halfSpan, 0, 5).fill(0xea580c).stroke({ color: 0x7c2d12, width: 1 });
}

function drawPuckPileGraphic(g: Graphics, count = 5): void {
  const offsets = [
    { x: -5, y: -3 },
    { x: 4, y: -4 },
    { x: -3, y: 4 },
    { x: 5, y: 3 },
    { x: 0, y: 0 },
  ];
  const n = Math.min(count, offsets.length);
  g.ellipse(1, 2, 14, 10).fill({ color: 0x000f1e, alpha: 0.26 });
  for (let i = 0; i < n; i++) {
    const { x, y } = offsets[i];
    g.circle(x, y, 6).fill(0x171717).stroke({ color: 0xffffff, alpha: 0.35, width: 1 });
  }
}

function drawEquipmentBody(g: Graphics, item: EquipmentItem): void {
  g.clear();
  switch (item.kind) {
    case 'cone':
      drawConeGraphic(g);
      break;
    case 'tire':
      drawTireGraphic(g);
      break;
    case 'mini-net':
      drawMiniNetGraphic(g);
      break;
    case 'barrier':
      drawBarrierGraphic(g, item.size);
      break;
    case 'gate':
      drawGateGraphic(g, item.size);
      break;
    case 'puck-pile':
      drawPuckPileGraphic(g, item.count ?? 5);
      break;
    default:
      drawConeGraphic(g);
      break;
  }
}

function updateEquipmentSelectionRing(g: Graphics, item: EquipmentItem, isSelected: boolean): void {
  g.clear();
  if (!isSelected) return;
  const radius = item.kind === 'barrier' ? 24 : item.kind === 'mini-net' ? 22 : 18;
  g.circle(0, 0, radius).stroke({ color: 0x38bdf8, alpha: 0.9, width: 2.2 });
}

export function updateEquipment(
  pool: TokenPool<EquipmentToken>,
  equipment: EquipmentItem[],
  selectedEquipmentId?: ID | null
): void {
  pool.begin();
  for (const item of equipment) {
    const token = pool.get(item.id);
    token.container.position.set(item.position.x, item.position.y);
    token.container.rotation = item.rotation ?? 0;
    redraw(token.body, `${item.kind}|${item.size?.width ?? ''}|${item.size?.height ?? ''}|${item.count ?? ''}`, g => drawEquipmentBody(g, item));
    const selected = item.id === selectedEquipmentId;
    redraw(token.selectionRing, `${item.kind}|${selected}`, g => updateEquipmentSelectionRing(g, item, selected));
  }
  pool.end();
}

// ----------------------------------------------------------------------------
// Whiteboard Annotations (shaded danger/coverage zones & broadcast callouts)
// ----------------------------------------------------------------------------

export interface AnnotationToken {
  container: Container;
  shape: Graphics;
  label: Text;
}

const ANNOTATION_STYLE: TextStyleOptions = {
  fontSize: 10.5,
  fontWeight: '800',
  fontFamily: '"Plus Jakarta Sans", system-ui, -apple-system, Arial, sans-serif',
  fill: '#f8fafc',
};

export function createAnnotationToken(): AnnotationToken {
  const container = new Container({ label: 'annotation' });
  const shape = new Graphics();
  const label = new Text({ text: '', resolution: 3, style: ANNOTATION_STYLE });
  label.anchor.set(0.5);
  container.addChild(shape, label);
  return { container, shape, label };
}

export function updateAnnotations(
  pool: TokenPool<AnnotationToken>,
  annotations: DrillAnnotation[]
): void {
  pool.begin();
  for (const item of annotations) {
    const token = pool.get(item.id);
    const accent = parseHexColor(item.color ?? '#38bdf8', 0x38bdf8);
    const key = `${item.kind}|${item.x}|${item.y}|${item.width ?? ''}|${item.height ?? ''}|${item.label}|${accent}`;
    token.container.position.set(item.x, item.y);
    token.label.text = item.label;
    redraw(token.shape, key, g => {
      if (item.kind === 'zone') {
        const w = item.width ?? 140;
        const h = item.height ?? 96;
        g.roundRect(-w / 2, -h / 2, w, h, 14)
          .fill({ color: accent, alpha: 0.14 })
          .stroke({ color: accent, alpha: 0.72, width: 2 });
        const pillW = Math.min(w - 12, Math.max(64, item.label.length * 6.8 + 16));
        g.roundRect(-pillW / 2, -h / 2 - 10, pillW, 18, 9)
          .fill({ color: 0x07101c, alpha: 0.94 })
          .stroke({ color: accent, alpha: 0.8, width: 1.3 });
        token.label.position.set(0, -h / 2 - 1);
      } else {
        const pillW = Math.max(62, item.label.length * 7 + 20);
        const pillH = 22;
        g.roundRect(-pillW / 2, -pillH / 2 + 1.5, pillW, pillH, 11).fill({ color: 0x030812, alpha: 0.35 });
        g.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 11)
          .fill({ color: 0x07101c, alpha: 0.95 })
          .stroke({ color: accent, alpha: 0.85, width: 1.6 });
        token.label.position.set(0, 0.5);
      }
    });
  }
  pool.end();
}

// ----------------------------------------------------------------------------
// Ghost trails — one polyline per player, no per-segment allocation.
// ----------------------------------------------------------------------------

export function updateGhostTrails(pool: GraphicsKeyedPool, input: DynamicLayerInput, players: Player[]): void {
  pool.begin();
  if (input.isPlaying) {
    input.ghostTrails.forEach((playerId, points) => {
      const len = points.length;
      if (len < 2) return;
      const g = pool.get(String(playerId));
      const player = players.find(p => p.id === playerId);
      const color = player ? (player.team === 'home' ? rgb(220, 57, 70) : rgb(58, 134, 255)) : rgb(180, 180, 180);
      // Batch trail points into 4 tapered bands instead of 25+ individual stroke calls per player.
      const bands = Math.min(4, len - 1);
      for (let b = 0; b < bands; b++) {
        const start = Math.floor((b * (len - 1)) / bands);
        const end = Math.floor(((b + 1) * (len - 1)) / bands);
        if (end <= start) continue;
        const frac = (b + 1) / bands;
        const alpha = frac * 0.25;
        const width = Math.max(1.2, frac * 4.8);
        g.moveTo(points[start].x, points[start].y);
        for (let i = start + 1; i <= end; i++) {
          g.lineTo(points[i].x, points[i].y);
        }
        g.stroke({ color, alpha, width, cap: 'round', join: 'round' });
      }
    });
  }
  pool.end();
}

// ----------------------------------------------------------------------------
// Skate paths + transient route — standard hockey diagram conventions:
//   - forward skate: solid line + directional chevrons + arrowhead
//   - backward skate: dashed line + directional chevrons
//   - glide: fine dotted/short-dash line
//   - finish === 'stop': crisp perpendicular hockey-stop T-bar
// ----------------------------------------------------------------------------

const SKATE_BACKWARD_DASH: DashPattern = { dash: 10, gap: 6 };
const SKATE_GLIDE_DASH: DashPattern = { dash: 4, gap: 5 };
const PASS_DASH: DashPattern = { dash: 9, gap: 6 };
const DUMP_DASH: DashPattern = { dash: 8, gap: 5 };

function parseHexColor(hex: string, fallback: number): number {
  const clean = hex.replace('#', '').trim();
  const parsed = Number.parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function drawDirectionalChevron(g: Graphics, pt: Point, angle: number, color: number, alpha: number, size = 7): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x0 = pt.x + (-size * 0.7) * cos - (-size * 0.6) * sin;
  const y0 = pt.y + (-size * 0.7) * sin + (-size * 0.6) * cos;
  const x1 = pt.x + (size * 0.35) * cos;
  const y1 = pt.y + (size * 0.35) * sin;
  const x2 = pt.x + (-size * 0.7) * cos - (size * 0.6) * sin;
  const y2 = pt.y + (-size * 0.7) * sin + (size * 0.6) * cos;
  g.moveTo(x0, y0)
    .lineTo(x1, y1)
    .lineTo(x2, y2)
    .stroke({ color, alpha, width: 2.1, cap: 'round', join: 'round' });
}

function drawStopBar(g: Graphics, prev: Point, end: Point, color: number, alpha: number, halfWidth = 8.5): void {
  const angle = Math.atan2(end.y - prev.y, end.x - prev.x) + Math.PI / 2;
  const dx = Math.cos(angle) * halfWidth;
  const dy = Math.sin(angle) * halfWidth;
  g.moveTo(end.x - dx, end.y - dy)
    .lineTo(end.x + dx, end.y + dy)
    .stroke({ color, alpha, width: 3, cap: 'round' });
}

function drawSkateSegment(
  g: Graphics,
  line: Point[],
  color: number,
  mode: SkatePath['mode'],
  finish: SkatePath['finish'],
  quality: RenderQuality,
  drawEndArrow: boolean
): void {
  if (line.length < 2) return;
  if (effectsEnabled(quality)) {
    strokeSolidLine(g, line, color, 0.07, 13);
    // Soft white separation halo so routes stay razor-sharp when crossing red/blue rink lines
    strokeSolidLine(g, line, 0xf8fbff, 0.55, 5.6);
    // Subtle dark ice drop-shadow for depth on white ice
    const shadow = line.map(p => ({ x: p.x, y: p.y + 1.8 }));
    strokeSolidLine(g, shadow, 0x001830, 0.14, 3.2);
  }
  if (mode === 'backward') {
    strokeDashedLine(g, line, SKATE_BACKWARD_DASH, color, 0.88, 2.8);
  } else if (mode === 'glide') {
    strokeDashedLine(g, line, SKATE_GLIDE_DASH, color, 0.8, 2.3);
  } else {
    strokeSolidLine(g, line, color, 0.88, 2.8);
  }

  for (const t of [0.25, 0.5, 0.75]) {
    const p0 = pointAtParameter(line, Math.max(0, t - 0.02));
    const p1 = pointAtParameter(line, Math.min(1, t + 0.02));
    const pt = pointAtParameter(line, t);
    const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    drawDirectionalChevron(g, pt, angle, color, 0.82, 7.2);
  }

  const prev = line[line.length - 2];
  const end = line[line.length - 1];
  if (drawEndArrow) {
    drawArrowHead(g, prev, end, color, 0.9, 12);
  }
  if (finish === 'stop') {
    drawStopBar(g, prev, end, color, 0.9);
  }
}

function drawSkateLine(g: Graphics, path: SkatePath, color: number, quality: RenderQuality): void {
  const shape = path.shape ?? 'spline';
  if (path.legs && path.legs.length > 0) {
    path.legs.forEach((leg, idx) => {
      if (!leg.points || leg.points.length < 2) return;
      const line = expandCurve(leg.points, shape);
      const isLast = idx === path.legs!.length - 1;
      drawSkateSegment(g, line, color, leg.mode ?? path.mode, leg.finish ?? path.finish, quality, isLast);
    });
    return;
  }
  const line = expandCurve(path.points, shape);
  drawSkateSegment(g, line, color, path.mode, path.finish, quality, true);
}

interface SkatePathCacheEntry {
  points: SkatePath['points'];
  legs: SkatePath['legs'];
  shape: SkatePath['shape'];
  mode: SkatePath['mode'];
  finish: SkatePath['finish'];
  quality: RenderQuality;
  color: number;
}

export interface SkatePathCache {
  readonly entries: Map<string, SkatePathCacheEntry>;
}

export function createSkatePathCache(): SkatePathCache {
  return { entries: new Map() };
}

export function updateSkatePaths(
  pool: GraphicsKeyedPool,
  cache: SkatePathCache,
  paths: SkatePath[],
  quality: RenderQuality,
  jerseys?: { home: string; away: string }
): void {
  pool.begin();
  const present = new Set<string>();
  const homeColor = jerseys ? parseHexColor(jerseys.home, rgb(215, 48, 58)) : rgb(215, 48, 58);
  const awayColor = jerseys ? parseHexColor(jerseys.away, rgb(48, 128, 255)) : rgb(48, 128, 255);

  for (const path of paths) {
    present.add(path.id);
    const color = path.team === 'home' ? homeColor : awayColor;
    const shape = path.shape ?? 'spline';
    const cached = cache.entries.get(path.id);
    const unchanged =
      !!cached &&
      cached.points === path.points &&
      cached.legs === path.legs &&
      cached.shape === shape &&
      cached.mode === path.mode &&
      cached.finish === path.finish &&
      cached.quality === quality &&
      cached.color === color;

    if (unchanged && pool.touch(path.id)) continue;

    const g = pool.get(path.id);
    drawSkateLine(g, path, color, quality);
    cache.entries.set(path.id, {
      points: path.points,
      legs: path.legs,
      shape,
      mode: path.mode,
      finish: path.finish,
      quality,
      color,
    });
  }

  for (const key of cache.entries.keys()) {
    if (!present.has(key)) cache.entries.delete(key);
  }

  pool.end();
}

export function updateTransientRoute(g: Graphics, route: { ownerId: ID; points: Point[] } | null, players: Player[]): void {
  g.clear();
  if (!route || route.points.length < 2) return;
  const owner = players.find(p => p.id === route.ownerId);
  const color = (owner?.team ?? 'home') === 'home' ? rgb(215, 48, 58) : rgb(48, 128, 255);
  strokeDashedLine(g, route.points, SKATE_BACKWARD_DASH, color, 0.45, 2.4);
  drawArrowHead(g, route.points[route.points.length - 2], route.points[route.points.length - 1], color, 0.5, 12);
}

// ----------------------------------------------------------------------------
// Events + flight lines
// ----------------------------------------------------------------------------

export interface EventToken {
  container: Container;
  line: Graphics;
  badge: Text;
}

export interface EventPlaybackHighlight {
  isPlaybackActive: boolean;
  activeEventId: ID | null;
  completedEventIds: ReadonlySet<ID>;
}

export function createEventToken(): EventToken {
  const container = new Container();
  const line = new Graphics();
  const badge = new Text({ text: '', resolution: 3, style: BADGE_STYLE });
  badge.anchor.set(0.5);
  container.addChild(line, badge);
  return { container, line, badge };
}

function drawPassOrShotLine(
  g: Graphics,
  badge: Text,
  event: DrillEvent,
  eventNumber: number,
  color: number,
  width: number,
  dashed: DashPattern | null,
  alpha: number,
  isActive: boolean
): void {
  const line = eventFlightLine(event);
  if (line.length < 2) return;

  // Contrast dark shadow so bright yellow/orange lines pop against white ice
  const shadow = line.map(p => ({ x: p.x, y: p.y + 1.6 }));
  if (dashed) {
    strokeDashedLine(g, shadow, dashed, 0x051828, 0.24 * alpha, width + 1.4);
  } else {
    strokeSolidLine(g, shadow, 0x051828, 0.22 * alpha, width + 1.6);
  }

  if (isActive) {
    strokeSolidLine(g, line, color, 0.3, width + 7);
  } else if (event.type === 'shot') {
    strokeSolidLine(g, line, color, 0.14 * alpha, width + 6);
  }

  if (dashed) {
    strokeDashedLine(g, line, dashed, color, alpha, isActive ? width + 0.8 : width);
  } else {
    strokeSolidLine(g, line, color, alpha, isActive ? width + 0.8 : width);
  }
  drawArrowHead(g, line[line.length - 2], line[line.length - 1], color, alpha, isActive ? 14 : 12);

  const mid = line[Math.floor(line.length / 2)];
  const dx = event.toPoint.x - event.fromPoint.x;
  const dy = event.toPoint.y - event.fromPoint.y;
  const len = Math.hypot(dx, dy) || 1;
  const bx = mid.x - (dy / len) * 15;
  const by = mid.y + (dx / len) * 15;
  if (isActive) {
    g.circle(bx, by, 14).fill({ color: 0xffffff, alpha: 0.22 }).stroke({ color, width: 2.2 });
  }
  drawBadge(g, badge, bx, by, String(eventNumber), color);
  badge.alpha = Math.max(0.55, alpha);
}

function drawEventBody(
  token: EventToken,
  event: DrillEvent,
  eventNumber: number,
  alpha: number,
  isActive: boolean
): void {
  const g = token.line.clear();
  if (event.type === 'pass') {
    const color =
      event.passStyle === 'saucer'
        ? rgb(56, 189, 248)
        : event.passStyle === 'rim'
          ? rgb(251, 146, 60)
          : event.team === 'home'
            ? rgb(245, 196, 10)
            : rgb(56, 189, 248);
    const dashPattern = event.passStyle === 'saucer' ? { dash: 4, gap: 6 } : PASS_DASH;
    drawPassOrShotLine(g, token.badge, event, eventNumber, color, 2.8, dashPattern, alpha, isActive);
    g.circle(event.fromPoint.x, event.fromPoint.y, 4.8)
      .fill({ color, alpha })
      .stroke({ color: 0xffffff, alpha: 0.9 * alpha, width: 1.4 });
    g.circle(event.toPoint.x, event.toPoint.y, 4.8)
      .fill({ color, alpha })
      .stroke({ color: 0xffffff, alpha: 0.9 * alpha, width: 1.4 });
  } else if (event.type === 'shot') {
    const color = event.shotStyle === 'one-timer' ? rgb(249, 115, 22) : rgb(255, 107, 15);
    const width = event.shotStyle === 'one-timer' ? 4.2 : 3.4;
    drawPassOrShotLine(g, token.badge, event, eventNumber, color, width, null, alpha, isActive);
    // Concentric shot bullseye target (matches Canvas2D PathRenderer)
    g.circle(event.toPoint.x, event.toPoint.y, 20).stroke({ color, alpha: 0.35 * alpha, width: 1.8 });
    g.circle(event.toPoint.x, event.toPoint.y, 9).stroke({ color, alpha: 0.65 * alpha, width: 1.8 });
    g.circle(event.toPoint.x, event.toPoint.y, 2.8).fill({ color, alpha });
    if (event.shotStyle === 'one-timer') {
      g.circle(event.fromPoint.x, event.fromPoint.y, 11).stroke({ color: 0xfbbf24, alpha: 0.85 * alpha, width: 2 });
    } else if (event.shotStyle === 'screen-tip') {
      const mx = (event.fromPoint.x + event.toPoint.x) * 0.62;
      const my = (event.fromPoint.y + event.toPoint.y) * 0.62;
      g.poly([mx, my - 7, mx + 7, my, mx, my + 7, mx - 7, my])
        .fill({ color: 0x38bdf8, alpha: 0.85 * alpha })
        .stroke({ color: 0xffffff, alpha: 0.9 * alpha, width: 1.2 });
    }
  } else if (event.type === 'dump') {
    const color = rgb(245, 158, 11);
    drawPassOrShotLine(g, token.badge, event, eventNumber, color, 2.8, DUMP_DASH, alpha, isActive);
    // Loose-puck landing zone ring (distinct from shot bullseye)
    g.circle(event.toPoint.x, event.toPoint.y, 14)
      .fill({ color, alpha: 0.1 * alpha })
      .stroke({ color, alpha: 0.55 * alpha, width: 1.8 });
  } else if (event.type === 'pickup') {
    if (isActive) {
      g.circle(event.toPoint.x, event.toPoint.y, 20).stroke({ color: 0x00e676, alpha: 0.45, width: 3 });
    }
    g.circle(event.toPoint.x, event.toPoint.y, 15)
      .fill({ color: 0x00e676, alpha: 0.16 * alpha })
      .stroke({ color: 0x00e676, alpha, width: 2.5 });
    drawBadge(g, token.badge, event.toPoint.x, event.toPoint.y - 23, String(eventNumber), 0x00e676);
    token.badge.alpha = Math.max(0.55, alpha);
  }
}

function eventVisualKey(event: DrillEvent): string {
  let wp = '';
  if (event.waypoints && event.waypoints.length > 0) {
    for (let i = 0; i < event.waypoints.length; i++) {
      wp += `|${Math.round(event.waypoints[i].x * 4)},${Math.round(event.waypoints[i].y * 4)}`;
    }
  }
  const style =
    event.type === 'pass'
      ? event.passStyle ?? ''
      : event.type === 'shot'
        ? event.shotStyle ?? ''
        : '';
  return `${event.type}|${event.team}|${style}|${event.shape ?? ''}|${Math.round(event.fromPoint.x * 4)},${Math.round(event.fromPoint.y * 4)}>${Math.round(event.toPoint.x * 4)},${Math.round(event.toPoint.y * 4)}${wp}`;
}

export function updateEvents(
  pool: TokenPool<EventToken>,
  events: DrillEvent[],
  selectedEventId: ID | null,
  highlight?: EventPlaybackHighlight
): void {
  pool.begin();
  const playbackActive = Boolean(highlight?.isPlaybackActive);
  events.forEach((event, index) => {
    const token = pool.get(event.id);
    const selected = event.id === selectedEventId;
    const isActive = playbackActive && highlight?.activeEventId === event.id;
    const isCompleted = playbackActive && Boolean(highlight?.completedEventIds.has(event.id));
    const alpha = !playbackActive ? 0.96 : isActive ? 1 : isCompleted ? 0.42 : 0.68;
    const stateTag = isActive ? 'act' : isCompleted ? 'done' : playbackActive ? 'fut' : 'rest';
    redraw(token.line, `${index}|${selected}|${stateTag}|${eventVisualKey(event)}`, () => {
      drawEventBody(token, event, index + 1, alpha, isActive);
      if (selected) {
        for (const point of [event.fromPoint, event.toPoint]) {
          token.line.circle(point.x, point.y, 11).stroke({ color: 0xffffff, width: 2 });
        }
      }
    });
  });
  pool.end();
}

// ----------------------------------------------------------------------------
// Drag preview + pass-from highlight
// ----------------------------------------------------------------------------

const DRAG_DASH: DashPattern = { dash: 8, gap: 5 };

export function updateDragPreview(g: Graphics, label: Text, dragPreview: DragPreview | null): void {
  g.clear();
  label.visible = false;
  if (!dragPreview) return;

  const color = dragPreview.kind === 'pass' ? rgb(255, 210, 10) : rgb(255, 107, 15);
  const to = dragPreview.receiver ? { x: dragPreview.receiver.x, y: dragPreview.receiver.y } : dragPreview.to;
  strokeDashedLine(g, [dragPreview.from, to], DRAG_DASH, color, 0.7, 2.5);
  drawArrowHead(g, dragPreview.from, to, color, 0.7, 13);

  if (dragPreview.kind === 'pass' && dragPreview.receiver) {
    g.circle(dragPreview.receiver.x, dragPreview.receiver.y, RINK.height * 0.055).stroke({ color, alpha: 0.7, width: 2.5 });
    label.visible = true;
    label.text = `PASS -> #${dragPreview.receiver.number}`;
    label.style.fill = color;
    label.position.set(dragPreview.receiver.x, dragPreview.receiver.y - RINK.height * 0.058 - 12);
  }

  if (dragPreview.kind === 'shoot') {
    const netL = { x: RINK.netLeftX, y: RINK.netLeftY };
    const netR = { x: RINK.netRightX, y: RINK.netRightY };
    const nearer = Math.hypot(to.x - netL.x, to.y - netL.y) < Math.hypot(to.x - netR.x, to.y - netR.y) ? netL : netR;
    const shotColor = rgb(255, 107, 15);
    for (const net of [netL, netR]) {
      const isNear = net === nearer;
      g.circle(net.x, net.y, 26).stroke({ color: shotColor, alpha: isNear ? 0.7 : 0.25, width: isNear ? 2.5 : 1.5 });
    }
    label.visible = true;
    label.text = 'SHOOT';
    label.style.fill = shotColor;
    label.position.set(nearer.x, nearer.y);
  }
}

export function updatePassFromHighlight(g: Graphics, player: Player | undefined): void {
  g.clear();
  if (!player) return;
  g.circle(player.x, player.y, RINK.height * 0.044 + 4).stroke({ color: rgb(255, 210, 10), alpha: 0.85, width: 2.5 });
}

// ----------------------------------------------------------------------------
// Dimmed players + pass candidates
// ----------------------------------------------------------------------------

const CATCH_COLOR: Record<CatchQuality, number> = {
  clean: 0x22c55e,
  assisted: 0xf59e0b,
  late: 0xf59e0b,
  unreachable: 0xef4444,
};

export function updateDimmedPlayers(g: Graphics, players: Player[], eligible: Set<ID>, passerId: ID | null): void {
  g.clear();
  for (const player of players) {
    if (player.id === passerId || eligible.has(player.id)) continue;
    g.circle(player.x, player.y, PLAYER_RADIUS + 9).fill({ color: rgb(6, 20, 31), alpha: 0.55 });
  }
}

export function updatePassCandidates(
  pool: GraphicsKeyedPool,
  candidates: { passerId: ID; candidates: PassCandidateView[] } | null,
  players: Player[],
  skatePaths: SkatePath[]
): void {
  pool.begin();
  if (candidates) {
    for (const candidate of candidates.candidates) {
      const g = pool.get(String(candidate.actorId));
      const color = CATCH_COLOR[candidate.predictedCatchQuality];
      const at = players.find(p => p.id === candidate.actorId) ?? { x: 0, y: 0 };
      g.circle(at.x, at.y, PLAYER_RADIUS + 9).stroke({ color, alpha: 1, width: 2.6 });

      const route = skatePaths.find(path => path.ownerId === candidate.actorId);
      if (route && (route.points?.length ?? 0) >= 2) {
        strokeSolidLine(g, expandCurve(route.points, route.shape ?? 'spline'), color, 0.3, 12);
      }

      const lead = Math.hypot(candidate.targetPoint.x - at.x, candidate.targetPoint.y - at.y);
      if (lead > PLAYER_RADIUS) {
        g.circle(candidate.targetPoint.x, candidate.targetPoint.y, PLAYER_RADIUS * 0.7).stroke({ color, alpha: 0.85, width: 1.8 });
      }
    }
  }
  pool.end();
}

// ----------------------------------------------------------------------------
// Edit handles — route + event, reusing CONTROL_HANDLE_RADIUS/ADD_HANDLE_RADIUS
// so hit-testing alignment holds by construction.
// ----------------------------------------------------------------------------

function drawControlHandle(g: Graphics, point: Point, accent: number): void {
  g.circle(point.x, point.y, CONTROL_HANDLE_RADIUS)
    .fill({ color: accent, alpha: 0.35 })
    .stroke({ color: accent, width: 2.2 });
  g.circle(point.x, point.y, 2.8).fill(0xffffff);
}

function drawAddHandle(g: Graphics, point: Point, accent: number): void {
  g.circle(point.x, point.y, 4.5)
    .fill({ color: 0x051b2c, alpha: 0.85 })
    .stroke({ color: accent, alpha: 0.9, width: 1.5 });
  g.moveTo(point.x - 2, point.y).lineTo(point.x + 2, point.y).stroke({ color: 0xffffff, width: 1.2 });
  g.moveTo(point.x, point.y - 2).lineTo(point.x, point.y + 2).stroke({ color: 0xffffff, width: 1.2 });
}

export function updateEditHandles(pool: GraphicsKeyedPool, input: DynamicLayerInput): void {
  pool.begin();
  const active = !input.isPlaying && !input.suppressEditAffordances;

  if (active && input.selectedPlayerId) {
    const route = input.drill.skatePaths.find(path => path.ownerId === input.selectedPlayerId);
    if (route && route.points.length >= 2) {
      const pts =
        input.draggedRouteHandle && (input.draggedRouteHandle.pathId === route.id || input.selectedPlayerId === route.ownerId)
          ? route.points.map((p, idx) => (idx === input.draggedRouteHandle!.index ? input.draggedRouteHandle!.point : p))
          : route.points;
      for (const { index, point } of controlMidpoints(pts)) {
        drawAddHandle(pool.get(`route-add-${index}`), point, 0x00c8f0);
      }
      for (let i = 1; i < pts.length; i++) {
        drawControlHandle(pool.get(`route-ctl-${i}`), pts[i], 0x00c8f0);
      }
    }
  }

  if (active && input.selectedEventId) {
    const event = input.drill.events.find(item => item.id === input.selectedEventId);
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
      const controls = flightControls(ev, ev.fromPoint, ev.toPoint);
      for (const { index, point } of controlMidpoints(controls)) {
        drawAddHandle(pool.get(`event-add-${index}`), point, 0xffd60a);
      }
      (ev.waypoints ?? []).forEach((waypoint, index) => {
        const g = pool.get(`event-wp-${index}`);
        const d = 9;
        g.moveTo(waypoint.x, waypoint.y - d)
          .lineTo(waypoint.x + d, waypoint.y)
          .lineTo(waypoint.x, waypoint.y + d)
          .lineTo(waypoint.x - d, waypoint.y)
          .closePath()
          .fill({ color: 0xffd60a, alpha: 0.22 })
          .stroke({ color: 0xffd60a, width: 2.4 });
        g.circle(waypoint.x, waypoint.y, 2.4).fill(0xfff7d6);
      });
      if (ev.type === 'shot' || ev.type === 'dump') {
        pool
          .get('event-start')
          .circle(ev.fromPoint.x, ev.fromPoint.y, 8)
          .fill({ color: 0x061823, alpha: 0.9 })
          .stroke({ color: 0x00e676, width: 2.2 });

        pool
          .get('event-end')
          .circle(ev.toPoint.x, ev.toPoint.y, 8)
          .fill({ color: 0x061823, alpha: 0.9 })
          .stroke({ color: 0xff6b0f, width: 2 });
      }
    }
  }

  pool.end();
}

// ----------------------------------------------------------------------------
// Animated puck + diagnostics
// ----------------------------------------------------------------------------

export function updateAnimatedPuck(g: Graphics, puck: AnimatedPuck | null): void {
  g.visible = Boolean(puck?.visible);
  if (!puck?.visible) return;
  const loose = puck.state === 'loose';
  // Shaped once per look and moved by its transform, not rebuilt every frame.
  // The shadow is offset down and right, like the players' contact shadows.
  redraw(g, loose ? 'loose' : 'held', shape =>
    shape
      .ellipse(1.6, 2.2, 7.4, 5.4)
      .fill({ color: 0x071520, alpha: 0.28 })
      .ellipse(0, 0, 7, 5)
      .fill(0x0b0f14)
      .stroke({ color: 0xffffff, alpha: loose ? 1 : 0.7, width: loose ? 2.2 : 1.5 })
      .ellipse(-1.8, -1.4, 2.2, 1.1)
      .fill({ color: 0xffffff, alpha: 0.34 })
  );
  g.position.set(puck.x, puck.y);
}

/** The streak behind a passed or shot puck - see puckTrailPath.ts. Shed at low quality. */
export function updatePuckTrail(g: Graphics, puck: AnimatedPuck | null, events: DrillEvent[], quality: RenderQuality): void {
  g.clear();
  if (quality === 'low') return;
  const trail = puckTrailPath(puck, events);
  if (!trail) return;
  for (const segment of trail.segments) {
    const { alpha, width } = puckTrailStroke(segment.fade);
    g.moveTo(segment.from.x, segment.from.y)
      .lineTo(segment.to.x, segment.to.y)
      .stroke({ color: trail.color, alpha, width, cap: 'round' });
  }
}

export function updateDiagnostics(
  g: Graphics,
  players: Player[],
  frames: Record<ID, PlaybackPlayerFrame>,
  puck: AnimatedPuck | null,
  show: boolean
): void {
  g.clear();
  if (!show) return;
  for (const player of players) {
    const frame = frames[player.id];
    if (!frame) continue;
    const { position, velocity, bladePosition, heading } = frame;
    g.moveTo(position.x, position.y)
      .lineTo(position.x + Math.cos(heading) * 34, position.y + Math.sin(heading) * 34)
      .stroke({ color: 0x00d2ff, alpha: 0.9, width: 1.5, cap: 'round' });
    g.moveTo(position.x, position.y)
      .lineTo(position.x + velocity.x * 0.22, position.y + velocity.y * 0.22)
      .stroke({ color: 0x00e676, alpha: 0.75, width: 1.5, cap: 'round' });
    g.circle(bladePosition.x, bladePosition.y, 2.8).fill(0xffd60a);
  }
  if (puck?.state === 'in_flight' && puck.intendedReceiverId) {
    const receiver = frames[puck.intendedReceiverId];
    if (receiver) {
      g.circle(receiver.bladePosition.x, receiver.bladePosition.y, SIMULATION.catchRadius).stroke({
        color: 0xffd60a,
        alpha: 0.55,
        width: 1.3,
      });
    }
  }
}

// ----------------------------------------------------------------------------
// Glow layer — zero-FBO multi-ring luminous broadcast halos rendered directly
// into the dynamic pass at `quality === 'high'`. Replaces the full-screen
// BlurFilter offscreen FBO pass so every playback frame stays locked at 60fps
// while keeping crisp, vibrant puck & carrier beacons.
// ----------------------------------------------------------------------------

function drawSoftHaloRing(g: Graphics, x: number, y: number, radius: number, color: number, peakAlpha: number): void {
  g.circle(x, y, radius + 3).stroke({ color, alpha: peakAlpha * 0.28, width: 8 });
  g.circle(x, y, radius + 1).stroke({ color, alpha: peakAlpha * 0.52, width: 4.5 });
  g.circle(x, y, radius).stroke({ color, alpha: peakAlpha * 0.85, width: 2.2 });
}

export function updateGlow(
  g: Graphics,
  input: DynamicLayerInput,
  players: Player[],
  passCandidates: { passerId: ID; candidates: PassCandidateView[] } | null
): void {
  g.clear();
  if (input.puck?.visible && (input.puck.state === 'in_flight' || input.puck.state === 'shot' || input.puck.state === 'loose')) {
    const color = input.puck.state === 'shot' ? rgb(255, 107, 15) : rgb(255, 214, 10);
    g.circle(input.puck.x, input.puck.y, 15).fill({ color, alpha: 0.14 });
    g.circle(input.puck.x, input.puck.y, 10).fill({ color, alpha: 0.28 });
  }

  const liveCarrierId = input.puck?.carrierId;
  if (liveCarrierId) {
    const carrier = players.find(p => p.id === liveCarrierId);
    if (carrier) drawSoftHaloRing(g, carrier.x, carrier.y, PLAYER_RADIUS + 6, 0x00e5ff, 0.55);
  } else {
    const holder = getCurrentPuckHolder(input.drill.players, input.drill.events);
    if (!input.puck && holder) {
      const carrier = players.find(p => p.id === holder.id);
      if (carrier) drawSoftHaloRing(g, carrier.x, carrier.y, PLAYER_RADIUS + 5, 0xffd60a, 0.5);
    }
  }

  if (passCandidates) {
    for (const candidate of passCandidates.candidates) {
      const at = players.find(p => p.id === candidate.actorId);
      if (!at) continue;
      drawSoftHaloRing(g, at.x, at.y, PLAYER_RADIUS + 9, CATCH_COLOR[candidate.predictedCatchQuality], 0.42);
    }
  }
}
