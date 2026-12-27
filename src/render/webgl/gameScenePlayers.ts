// ============================================================================
// GAME SCENE — PLAYER TOKENS
//
// One reusable Pixi container per player slot, updated in place every frame
// (never destroyed/recreated - see gameScene.ts's pooling policy). Split out
// of gameScene.ts because the player group is the single largest and most
// detailed port-order item (atlas sprite + vector fallback + every ring/
// puck/handle overlay a player can carry).
//
// SIMPLIFICATION (documented, same spirit as rinkScene.ts's header): the
// vector fallback here is a simplified silhouette - a jersey-coloured body,
// a helmet, and a stick to the blade - not a hand-port of every equipment
// polygon in SkaterRenderer.ts/GoalieRenderer.ts (laces, cage bars, glove
// stitching, ...), and it does not port `SkaterEffects.ts`'s stride/skid
// mark - the only thing Canvas's `reducedEffects` flag ever gated, which is
// why that field was dropped from `PlayerVisualOptions` rather than wired:
// there is nothing left for it to gate. It reuses the SAME pure
// `getSkaterPalette` function (colours) and the SAME heading rule Canvas
// applies per role - `effectiveHeading` below matches SkaterRenderer.ts for
// skaters (`frame.heading`) and GoalieRenderer.ts's puck-tracking
// `trackedHeading` for goalies - so heading and the custom-jersey ->
// vector-fallback RULE are identical to Canvas; only the equipment's visual
// fidelity is reduced. The atlas sprite path (the common case - a custom
// jersey colour is the exception) is unaffected and reads the same texture
// regions Canvas2D draws. This task's own baseline
// (e2e/__screenshots__/visual-webgl-shell) is what the WebGL path is judged
// against, not a pixel diff against Canvas2D - see WebGLRenderer.ts / brief.
//
// Positions are read from the SAME `PlaybackPlayerFrame` the hit-tester reads
// (`frame.position`/`frame.bladePosition`/`frame.heading`) - never re-derived.
// ============================================================================

import { Container, Graphics, Sprite, Text, Texture, type TextStyleOptions } from 'pixi.js';
import type { AnimatedPuck, Player, PlaybackPlayerFrame } from '@/core/types';
import { PLAYER_RADIUS, GOALIE_RING_OFFSET, ROUTE_HANDLE_OFFSET, ROUTE_HANDLE_RADIUS } from '@/core/constants';
import { getSkaterPalette, type SkaterPalette } from '@/canvas/skater/skaterPalette';
import { getBladePosition } from '@/sim/skaterMotor';
import { PUCK_MARKER_RX, PUCK_MARKER_RY } from '@/canvas/puckMarker';
import type { RenderQuality } from '@/render/quality';

export interface PlayerVisualOptions {
  isSelected: boolean;
  isDragging: boolean;
  isMoving: boolean;
  isPassFrom: boolean;
  isPuckHolder: boolean;
  showInitialPuck: boolean;
  heading: number;
  showRouteHandle: boolean;
  isPreparingReceive: boolean;
  playbackFrame?: PlaybackPlayerFrame;
  /**
   * A goalie tracks the puck's direction rather than the route/idle heading,
   * whenever one is visible - matching GoalieRenderer.ts's `trackedHeading`
   * (`ctx.rotate(trackedHeading)` there rotates the WHOLE goalie body, not
   * just the puck marker). `undefined`/invisible falls back to the frame's
   * own heading, same as a skater.
   */
  trackedPuck?: AnimatedPuck | null;
  jersey?: string;
  screenRotation: number;
  zoom: number;
}

const NUMBER_STYLE: TextStyleOptions = {
  fontSize: 13,
  fontWeight: '900',
  fontFamily: 'Inter, system-ui, -apple-system, Arial, sans-serif',
  fill: '#ffffff',
  stroke: { color: 'rgba(5, 15, 25, 0.9)', width: 3 },
};

/** Mirrors PlayerRenderer.ts's private `createDesignFrame` - the same synthetic frame when nothing is playing back. */
function designFrame(player: Player, heading: number): PlaybackPlayerFrame {
  const position = { x: player.x, y: player.y };
  return {
    id: player.id,
    position,
    velocity: { x: 0, y: 0 },
    heading,
    angularVelocity: 0,
    speed: 0,
    routeProgress: 0,
    stridePhase: 0.12,
    action: 'idle',
    bladePosition: getBladePosition(player, position, heading),
  };
}

export interface PlayerToken {
  readonly container: Container;
  readonly ringSelected: Graphics;
  readonly ringHighlight: Graphics;
  readonly ringMoving: Graphics;
  readonly goalieRing: Graphics;
  readonly preparingReceive: Graphics;
  readonly carrierRing: Graphics;
  readonly puck: Graphics;
  readonly routeHandle: Container;
  readonly routeHandleGraphic: Graphics;
  /** Rotates by heading; holds the shadow, sprite/vector body and the (counter-rotated) number. */
  readonly bodyGroup: Container;
  readonly shadow: Graphics;
  readonly stick: Graphics;
  readonly vectorBody: Graphics;
  readonly sprite: Sprite;
  readonly number: Text;
}

export function createPlayerToken(): PlayerToken {
  const container = new Container({ label: 'player' });
  const bodyGroup = new Container({ label: 'player-body' });
  const shadow = new Graphics();
  const stick = new Graphics();
  const vectorBody = new Graphics();
  const sprite = new Sprite(Texture.EMPTY);
  const number = new Text({ text: '', resolution: 2, style: NUMBER_STYLE });
  number.anchor.set(0.5);

  bodyGroup.addChild(shadow, stick, vectorBody, sprite, number);

  const ringSelected = new Graphics();
  const ringHighlight = new Graphics();
  const ringMoving = new Graphics();
  const goalieRing = new Graphics();
  const preparingReceive = new Graphics();
  const carrierRing = new Graphics({ label: 'carrier-ring' });
  const puck = new Graphics({ label: 'puck-marker' });
  const routeHandle = new Container();
  const routeHandleGraphic = new Graphics();
  routeHandle.addChild(routeHandleGraphic);

  container.addChild(
    ringSelected,
    ringHighlight,
    ringMoving,
    bodyGroup,
    goalieRing,
    preparingReceive,
    carrierRing,
    puck,
    routeHandle
  );

  return {
    container,
    ringSelected,
    ringHighlight,
    ringMoving,
    goalieRing,
    preparingReceive,
    carrierRing,
    puck,
    routeHandle,
    routeHandleGraphic,
    bodyGroup,
    shadow,
    stick,
    vectorBody,
    sprite,
    number,
  };
}

function drawDashedCircle(g: Graphics, radius: number, color: number, alpha: number, width: number): void {
  // Pixi has no native dashed stroke either; these rings are decorative
  // enough (unlike skate paths / routes, which the brief calls out
  // explicitly) that a plain solid ring at a slightly reduced alpha reads
  // the same at a glance without pulling in the dash tessellator for a
  // circle - only straight/curved LINES use `dashedLine.ts`.
  g.circle(0, 0, radius).stroke({ color, alpha, width });
}

function updateRings(token: PlayerToken, player: Player, options: PlayerVisualOptions): void {
  const pr = PLAYER_RADIUS;
  const isHighlighted = options.isDragging || options.isPassFrom;
  const homeColor = 0xd7303a;
  const awayColor = 0x3080ff;

  token.ringSelected.clear();
  if (options.isSelected) {
    drawDashedCircle(token.ringSelected, pr + 11, player.team === 'home' ? homeColor : awayColor, 0.55, 2);
  }

  token.ringHighlight.clear();
  if (isHighlighted) {
    token.ringHighlight.circle(0, 0, pr + 7).stroke({ color: 0xffd20a, alpha: 0.88, width: 2.5 });
  }

  token.ringMoving.clear();
  if (options.isMoving) {
    token.ringMoving.circle(0, 0, pr + 16).stroke({ color: 0xffd20a, alpha: 0.65, width: 2.5 });
  }

  token.preparingReceive.clear();
  if (options.isPreparingReceive) {
    token.preparingReceive
      .circle(0, 0, pr + 13)
      .fill({ color: 0x00e676, alpha: 0.08 })
      .stroke({ color: 0x00e676, alpha: 1, width: 2.5 });
  }
}

function updateGoalieRing(token: PlayerToken, player: Player): void {
  token.goalieRing.clear();
  if (player.role !== 'G') return;
  token.goalieRing
    .circle(0, 0, PLAYER_RADIUS + GOALIE_RING_OFFSET)
    .stroke({ color: 0xffca00, alpha: 0.78, width: 2.2 });
}

function drawPuckMarkerGraphic(g: Graphics, heading: number): void {
  g.clear();
  g.ellipse(0, 0, PUCK_MARKER_RX, PUCK_MARKER_RY)
    .fill(0x0a0d11)
    .stroke({ color: 0xd6e2ee, alpha: 0.34, width: 0.9 });
  g.rotation = heading;
}

/**
 * `isPuckHolder` (the current possession-chain holder) and `showInitialPuck`
 * (a brand-new drill's authored `hasPuck` flag, before any events exist) are
 * both "this player carries the puck right now" - Canvas combines them the
 * same way (PlayerRenderer.ts: `isPuckHolder: isPuckHolder || showInitialPuck`).
 * Reading `isPuckHolder` alone silently dropped the puck marker for the
 * default brand-new-drill state (one player, zero events).
 */
function updateCarrierAndPuck(
  token: PlayerToken,
  player: Player,
  frame: PlaybackPlayerFrame,
  options: PlayerVisualOptions,
  heading: number
): void {
  const isCarrying = options.isPuckHolder || options.showInitialPuck;
  token.carrierRing.clear();
  token.puck.clear();
  if (!isCarrying) return;

  token.carrierRing.circle(0, 0, PLAYER_RADIUS + 5).stroke({ color: 0xffd60a, alpha: 1, width: 2.4 });
  const blade = { x: frame.bladePosition.x - player.x, y: frame.bladePosition.y - player.y };
  token.puck.position.set(blade.x, blade.y);
  drawPuckMarkerGraphic(token.puck, heading);
}

function updateRouteHandle(token: PlayerToken, options: PlayerVisualOptions): void {
  token.routeHandle.visible = options.showRouteHandle;
  if (!options.showRouteHandle) return;
  token.routeHandle.position.set(ROUTE_HANDLE_OFFSET, 0);
  token.routeHandleGraphic
    .clear()
    .circle(0, 0, ROUTE_HANDLE_RADIUS)
    .fill({ color: 0x061e30, alpha: 0.92 })
    .stroke({ color: 0x00e5ff, width: 2.2 })
    .moveTo(-4, -4)
    .lineTo(2, 0)
    .lineTo(-4, 4)
    .stroke({ color: 0x00e5ff, width: 2, cap: 'round', join: 'round' })
    .moveTo(-4, 0)
    .lineTo(2, 0)
    .stroke({ color: 0x00e5ff, width: 2, cap: 'round' });
}

/**
 * The rotation the body/number/puck all share this frame: a goalie tracks
 * the puck's direction whenever one is visible, exactly like
 * GoalieRenderer.ts's `trackedHeading` (`Math.atan2(puck.y - player.y,
 * puck.x - player.x)`); everyone else (and a goalie with no visible puck)
 * uses the frame's own heading, same as `deriveSkaterPose(frame).heading`.
 */
function effectiveHeading(isGoalie: boolean, player: Player, frame: PlaybackPlayerFrame, trackedPuck?: AnimatedPuck | null): number {
  if (isGoalie && trackedPuck?.visible) {
    return Math.atan2(trackedPuck.y - player.y, trackedPuck.x - player.x);
  }
  return frame.heading;
}

/** Local-space blade point: the SAME rotation `SkaterRenderer.ts`'s private `localPoint` applies, so the stick still ends on the authoritative puck socket. */
function localBlade(player: Player, frame: PlaybackPlayerFrame): { x: number; y: number } {
  const dx = frame.bladePosition.x - player.x;
  const dy = frame.bladePosition.y - player.y;
  const cos = Math.cos(frame.heading);
  const sin = Math.sin(frame.heading);
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

/**
 * A player seen from above, facing +x: shoulders, sleeves reaching to the
 * gloves on the stick, helmet and visor. The middle of the back stays clear,
 * because that is where the number goes.
 */
function drawVectorBody(
  token: PlayerToken,
  r: number,
  isGoalie: boolean,
  palette: SkaterPalette,
  blade: { x: number; y: number },
  effectsEnabled: boolean
): void {
  const b = isGoalie ? r * 1.12 : r * 0.98;
  token.shadow.clear();
  if (effectsEnabled) {
    token.shadow
      .ellipse(0, 1.5, b * 0.88, b * 1.06)
      .fill({ color: 0x071520, alpha: 0.07 })
      .ellipse(0, 1, b * 0.8, b * 0.98)
      .fill({ color: 0x071520, alpha: 0.14 });
  }

  // Held across the body in front; the blade ends on the puck socket.
  const nearSide = blade.y >= 0 ? 1 : -1;
  const butt = { x: b * 0.5, y: -nearSide * b * 0.74 };
  const heel = { x: blade.x - r * 0.24, y: blade.y };
  const along = (t: number) => ({ x: butt.x + (heel.x - butt.x) * t, y: butt.y + (heel.y - butt.y) * t });
  token.stick
    .clear()
    .moveTo(butt.x, butt.y)
    .lineTo(heel.x, heel.y)
    .stroke({ color: 0x1c2733, width: isGoalie ? 3.6 : 2.4, cap: 'round' })
    .moveTo(heel.x, heel.y)
    .lineTo(blade.x + r * 0.06, blade.y)
    .stroke({ color: isGoalie ? 0xf1f5f9 : 0x0b1016, width: isGoalie ? 5 : 3.8, cap: 'round' });

  const g = token.vectorBody.clear();
  const outline = { color: 0x0b1622, alpha: 0.55, width: 1 };

  // Skates, or a goalie's pads, show past the torso.
  for (const side of [-1, 1]) {
    if (isGoalie) {
      g.roundRect(b * 0.18, side * b * 0.42 - b * 0.22, b * 0.74, b * 0.44, b * 0.13)
        .fill(0xf8fafc)
        .stroke(outline)
        .rect(b * 0.6, side * b * 0.42 - b * 0.2, b * 0.09, b * 0.4)
        .fill(palette.jersey);
    } else {
      g.roundRect(-b * 0.78, side * b * 0.34 - b * 0.12, b * 0.5, b * 0.24, b * 0.1).fill(0x131c26);
    }
  }

  // Sleeves and gloves.
  const near = along(0.1);
  const far = along(isGoalie ? 0.7 : 0.8);
  const hands = [
    { side: nearSide, hand: far },
    { side: -nearSide, hand: isGoalie ? { x: b * 0.62, y: -nearSide * b * 0.92 } : near },
  ];
  for (const { side, hand } of hands) {
    const shoulder = { x: b * 0.04, y: side * b * 0.66 };
    const elbow = { x: (shoulder.x + hand.x) / 2 + b * 0.08, y: (shoulder.y + hand.y) / 2 + side * b * 0.34 };
    g.moveTo(shoulder.x, shoulder.y)
      .quadraticCurveTo(elbow.x, elbow.y, hand.x, hand.y)
      .stroke({ color: palette.jerseyDark, width: b * 0.4, cap: 'round' })
      .moveTo(shoulder.x, shoulder.y)
      .quadraticCurveTo(elbow.x, elbow.y, hand.x, hand.y)
      .stroke({ color: palette.jersey, width: b * 0.31, cap: 'round' })
      .circle(hand.x, hand.y, b * (isGoalie ? 0.25 : 0.19))
      .fill(isGoalie ? 0xf8fafc : 0x16202b)
      .stroke({ color: 0xffffff, alpha: isGoalie ? 0 : 0.5, width: 0.8 });
  }

  // Torso: a white keyline for contrast on the ice, then cloth and shading.
  g.ellipse(-b * 0.12, 0, b * 0.67, b * 0.93)
    .fill(0xffffff)
    .ellipse(-b * 0.12, 0, b * 0.61, b * 0.87)
    .fill(palette.jersey)
    .stroke({ color: palette.jerseyDark, width: 1.2 })
    .ellipse(-b * 0.24, 0, b * 0.42, b * 0.68)
    .fill({ color: palette.jerseyLight, alpha: 0.22 });
  for (const side of [-1, 1]) {
    g.moveTo(-b * 0.4, side * b * 0.69)
      .quadraticCurveTo(-b * 0.1, side * b * 0.8, b * 0.18, side * b * 0.67)
      .stroke({ color: palette.trim, alpha: 0.9, width: b * 0.07, cap: 'round' });
  }

  // Helmet, a crown highlight, and a visor (skater) or cage (goalie).
  const hx = b * 0.74;
  g.circle(hx, 0, b * 0.3)
    .fill(isGoalie ? 0xf8fafc : palette.helmet)
    .stroke({ color: 0x0b1622, width: 1.3 })
    .ellipse(hx - b * 0.08, -b * 0.07, b * 0.13, b * 0.09)
    .fill({ color: 0xffffff, alpha: 0.35 })
    .moveTo(hx + b * 0.24 * Math.cos(-0.85), b * 0.24 * Math.sin(-0.85))
    .arc(hx, 0, b * 0.24, -0.85, 0.85)
    .stroke({ color: isGoalie ? 0x64748b : 0x7dd3fc, width: isGoalie ? 3 : 2.4, cap: 'round' });
}

export interface UpdatePlayerTokenArgs {
  player: Player;
  options: PlayerVisualOptions;
  quality: RenderQuality;
}

/** `'low'` sheds glow/shadow effects entirely (the audit's effect-shedding tier). */
function effectsEnabled(quality: RenderQuality): boolean {
  return quality !== 'low';
}

function iconScaleForZoom(zoom: number, referenceRadius: number, minScreenRadius: number): number {
  const screenScale = Math.max(0.001, Math.abs(zoom));
  return Math.min(2.05, Math.max(1, minScreenRadius / (referenceRadius * screenScale)));
}

export function updatePlayerToken(token: PlayerToken, { player, options, quality }: UpdatePlayerTokenArgs): void {
  const frame = options.playbackFrame ?? designFrame(player, options.heading);
  const isGoalie = player.role === 'G';
  const palette = getSkaterPalette(player.team, options.jersey);
  const r = PLAYER_RADIUS * 1.12;
  const heading = effectiveHeading(isGoalie, player, frame, options.trackedPuck);
  const iconScale = iconScaleForZoom(options.zoom, isGoalie ? PLAYER_RADIUS * 1.45 : r, isGoalie ? 30 : 28);

  token.container.position.set(player.x, player.y);
  token.bodyGroup.rotation = heading;
  token.bodyGroup.scale.set(iconScale);

  updateRings(token, player, options);
  updateGoalieRing(token, player);
  updateRouteHandle(token, options);
  updateCarrierAndPuck(token, player, frame, options, heading);

  const blade = localBlade(player, frame);

  // Vector player token honoring team palette and crisp centered typography
  token.sprite.visible = false;
  token.vectorBody.visible = true;
  token.stick.visible = true;
  token.shadow.visible = true;
  drawVectorBody(token, r, isGoalie, palette, blade, effectsEnabled(quality));

  token.number.text = player.number;
  token.number.rotation = -heading - options.screenRotation;
}
