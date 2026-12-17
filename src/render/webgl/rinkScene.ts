// ============================================================================
// RINK SCENE — WebGL static scene graph
//
// Builds the flat rink ONCE as a Pixi scene graph, mirroring `drawRink`
// (`src/canvas/RinkRenderer.ts`) feature-group by feature-group: ice surface,
// zone tints, the centre-ice crest, line markings, board fixtures, the boards
// themselves, and the goals. `WebGLRenderer` re-renders this SAME graph every
// frame under a camera transform (`container.setFromMatrix`); nothing here is
// rebuilt per frame.
//
// The old pseudo-3D tabletop arena (raised boards, glass and floor slab,
// spun around by hand) is gone entirely (Phase 4 Task 6) - this scene runs
// unconditionally now, for every `camera.tilt`. The true-3D tabletop
// presentation (`src/render3d/`) is a separate mount, swapped in by AppShell
// in place of this renderer once tilted; it never touches this scene graph.
//
// Deliberately trimmed from the Canvas2D original, since neither is in the
// brief's enumerated feature groups and both are canvas-only effects with no
// direct Pixi Graphics equivalent short of a new dependency:
//   - the decorative ice-sheen detail (resurfacing lanes, skate scratches, the
//     radial light bloom over the crest), and
//   - the canvas `shadowBlur` drop-shadow under the boards (approximated below
//     with a plain dark underlay, no blur), and the goal net's clipped
//     diagonal mesh texture (kept: net bag silhouette, red frame, crossbar,
//     post caps; dropped: the mesh lines inside it).
// These are visual simplifications, not functional gaps — this task's Pixi
// baseline is its own (`e2e/__screenshots__/visual-webgl-shell`), not a diff
// against the Canvas2D baseline, so pixel parity was never the bar.
//
// Corner rounding: the rink's rounded corners matter for anything that spans
// the full ice height at an x near a corner (the goal/blue/centre lines) —
// left untrimmed, they would poke past the rounded boards into the
// transparent area beyond. The ice surface itself uses `roundRect` directly
// (exact, no clip needed); the full-height line markings are trimmed
// analytically instead of masked (see the "Line markings" section below for
// why: a Container mask needs a stencil buffer a WebGL context is not
// guaranteed to have, and this task's own Playwright baseline is generated
// under exactly the software/headless GL a mask can silently fail against).
// Zone tints are the one exception left un-clipped (square outer corners on a
// faint, low-alpha gradient) — small enough not to be worth trimming.
// ============================================================================

import { Container, Graphics, Sprite, Text, Texture, FillGradient, type TextStyleOptions } from 'pixi.js';
import { fitInCircle } from '@/render/teamLogo';
import { RINK, RINK_MARKS as M, COLORS, FT } from '@/core/constants';

/** Text is baked into the static scene at high resolution so labels and the centre crest stay razor-sharp when zoomed. */
const TEXT_RESOLUTION = 3;

// ----------------------------------------------------------------------------
// Ice surface
// ----------------------------------------------------------------------------

function buildIceSurface(): Graphics {
  const { x, y, width, height, cornerRadius, centerX, centerY } = RINK;
  const gradient = new FillGradient({
    colorStops: [
      { offset: 0, color: '#f4f9fd' },
      { offset: 0.48, color: '#ebf4fb' },
      { offset: 1, color: '#e1eef8' },
    ],
  });
  const g = new Graphics({ label: 'ice-surface' }).roundRect(x, y, width, height, cornerRadius).fill(gradient);

  // Subtle Zamboni resurfacing bands (kept cleanly inset inside the corner curves)
  const bandHeight = height / 9;
  for (let i = 1; i < 8; i += 2) {
    const by = y + i * bandHeight;
    const inset = i === 1 || i === 7 ? cornerRadius * 0.35 : 4;
    g.rect(x + inset, by, width - inset * 2, bandHeight).fill({ color: 0xffffff, alpha: 0.24 });
  }

  // Soft overhead broadcast arena light pools baked once into the static sheet (0ms per frame)
  for (const lx of [x + width * 0.22, centerX, x + width * 0.78]) {
    g.ellipse(lx, centerY, width * 0.14, height * 0.32).fill({ color: 0xffffff, alpha: 0.16 });
    g.ellipse(lx, centerY, width * 0.08, height * 0.18).fill({ color: 0xffffff, alpha: 0.12 });
  }

  // Subtle recessed inner-board shadow for realistic ice depth
  g.roundRect(x + 2, y + 2, width - 4, height - 4, Math.max(0, cornerRadius - 2)).stroke({
    color: 'rgba(15, 35, 58, 0.15)',
    width: 6,
  });

  return g;
}

// ----------------------------------------------------------------------------
// Zone tints — very faint end-zone tints, home red and away blue.
// ----------------------------------------------------------------------------

function buildZoneTint(rectX: number, rectWidth: number, nearOffset: 0 | 1, nearColor: string): Graphics {
  const { y, height, cornerRadius } = RINK;
  const farOffset = nearOffset === 0 ? 1 : 0;
  const gradient = new FillGradient({
    end: { x: 1, y: 0 },
    colorStops: [
      { offset: nearOffset, color: nearColor },
      { offset: farOffset, color: 'rgba(0, 0, 0, 0)' },
    ],
  });
  const r = Math.min(cornerRadius, rectWidth, height / 2);
  const g = new Graphics();
  if (nearOffset === 0) {
    // Left zone: rounded outer left corners, straight right edge at blue line
    g.moveTo(rectX + r, y)
      .lineTo(rectX + rectWidth, y)
      .lineTo(rectX + rectWidth, y + height)
      .lineTo(rectX + r, y + height)
      .arcTo(rectX, y + height, rectX, y + height - r, r)
      .lineTo(rectX, y + r)
      .arcTo(rectX, y, rectX + r, y, r)
      .closePath();
  } else {
    // Right zone: straight left edge at blue line, rounded outer right corners
    g.moveTo(rectX, y)
      .lineTo(rectX + rectWidth - r, y)
      .arcTo(rectX + rectWidth, y, rectX + rectWidth, y + r, r)
      .lineTo(rectX + rectWidth, y + height - r)
      .arcTo(rectX + rectWidth, y + height, rectX + rectWidth - r, y + height, r)
      .lineTo(rectX, y + height)
      .closePath();
  }
  return g.fill(gradient);
}

function buildZoneTints(): Container {
  const { x, width, blueLineLeftX, blueLineRightX } = RINK;
  const container = new Container({ label: 'zone-tints' });
  container.addChild(buildZoneTint(x, blueLineLeftX - x, 0, 'rgba(200, 40, 55, 0.05)'));
  container.addChild(
    buildZoneTint(blueLineRightX, x + width - blueLineRightX, 1, 'rgba(48, 128, 237, 0.05)')
  );
  return container;
}

// ----------------------------------------------------------------------------
// Centre-ice crest
// ----------------------------------------------------------------------------

/** A string of characters spread along the top arc of a circle, one Text per glyph. */
function buildArcText(text: string, radius: number, anglePer: number, style: TextStyleOptions): Container {
  const container = new Container({ label: 'arc-text' });
  const start = -Math.PI / 2 - ((text.length - 1) * anglePer) / 2;
  for (let i = 0; i < text.length; i++) {
    const a = start + i * anglePer;
    const glyph = new Text({ text: text[i], style, resolution: TEXT_RESOLUTION });
    glyph.anchor.set(0.5);
    glyph.position.set(radius * Math.cos(a), radius * Math.sin(a));
    glyph.rotation = a + Math.PI / 2;
    container.addChild(glyph);
  }
  return container;
}

function buildCenterLogo(): Container {
  const { centerX: cx, centerY: cy } = RINK;
  const R = 19 * FT;
  const logo = new Container({ label: 'center-logo' });
  logo.position.set(cx, cy);
  logo.alpha = 0.62;
  // Centre ice is plain, like a real rink, until the team adds its own logo.
  logo.visible = false;

  const rings = new Graphics()
    .circle(0, 0, R)
    .stroke({ color: 'rgba(47, 128, 237, 0.55)', width: 1.6 })
    .circle(0, 0, R * 0.9)
    .stroke({ color: 'rgba(22, 163, 74, 0.55)', width: 1.6 });
  logo.addChild(rings);

  // The PHormation crest is kept for the brand pages but not painted on the
  // ice: a coach's diagram should look like their rink, not an advert.
  const crest = new Container({ label: 'ph-crest', visible: false });
  logo.addChild(crest);
  const teamLogo = new Sprite({ label: 'team-logo', anchor: 0.5, visible: false });
  logo.addChild(teamLogo);

  crest.addChild(
    buildArcText('TRAIN · PLAY · IMPROVE', R * 0.72, 0.115, {
      fontSize: R * 0.14,
      fontWeight: '800',
      fontFamily: 'Arial, sans-serif',
      fill: 'rgba(22, 163, 74, 0.8)',
    })
  );

  const monogram = new Text({
    text: 'PH',
    resolution: TEXT_RESOLUTION,
    style: {
      fontSize: R * 0.9,
      fontWeight: '900',
      fontFamily: '"Arial Black", Arial, sans-serif',
      fill: new FillGradient({
        end: { x: 1, y: 0 },
        colorStops: [
          { offset: 0, color: '#16a34a' },
          { offset: 1, color: '#2f80ed' },
        ],
      }),
      stroke: { color: 'rgba(255, 255, 255, 0.7)', width: R * 0.035 },
    },
  });
  monogram.anchor.set(0.5);
  monogram.position.set(0, -R * 0.04);
  crest.addChild(monogram);

  const wordmark = new Text({
    text: 'HOCKEY PRACTICE',
    resolution: TEXT_RESOLUTION,
    style: {
      fontSize: R * 0.15,
      fontWeight: '800',
      fontFamily: 'Arial, sans-serif',
      fill: 'rgba(30, 41, 59, 0.82)',
    },
  });
  wordmark.anchor.set(0.5);
  wordmark.position.set(0, R * 0.52);
  crest.addChild(wordmark);

  return logo;
}

/**
 * Show the team's logo at centre ice, or nothing (a plain rink) when there
 * is none. The previous logo's texture is released when it is replaced.
 */
export function applyCentreIceLogo(root: Container, image: HTMLImageElement | null): void {
  const logo = root.getChildByLabel('center-logo', true);
  const crest = logo?.getChildByLabel('ph-crest');
  const sprite = logo?.getChildByLabel('team-logo') as Sprite | null | undefined;
  if (!logo || !crest || !sprite) return;
  const previous = sprite.texture;
  if (!image || image.naturalWidth === 0) {
    sprite.visible = false;
    crest.visible = false;
    logo.visible = false;
    sprite.texture = Texture.EMPTY;
  } else {
    const size = fitInCircle(image.naturalWidth, image.naturalHeight, 19 * FT * 0.84);
    sprite.texture = Texture.from(image);
    sprite.width = size.width;
    sprite.height = size.height;
    sprite.visible = true;
    crest.visible = false;
    logo.visible = true;
  }
  if (previous && previous !== Texture.EMPTY && previous !== sprite.texture) previous.destroy(true);
}

// ----------------------------------------------------------------------------
// Line markings — goal lines, blue lines, centre line, creases, trapezoids,
// faceoff circles and spots, the referee's crease.
//
// The goal, blue and centre lines run the full ice height, which at an x near
// either end brings them into the rink's rounded corners. The canvas original
// gets this for free from `ctx.clip()`; a Pixi Container mask is the natural
// equivalent but needs a stencil buffer the WebGL context is not guaranteed
// to have (a software/headless context may not - Pixi warns and silently
// stops clipping when it doesn't, which is exactly the failure this file's
// own Playwright baseline surfaced). `iceYRangeAt` computes the same trim
// analytically instead, so it works regardless of GPU/driver support.
// ----------------------------------------------------------------------------

/**
 * The world-y span of the ice surface at world-x `x`, following the rink's
 * rounded corners. Full height away from the corner columns; narrower inside
 * them, per the corner arc.
 */
function iceYRangeAt(x: number): [number, number] {
  const { x: rx, y: ry, width: rw, height: rh, cornerRadius: cr } = RINK;
  const nearLeft = x < rx + cr;
  const nearRight = x > rx + rw - cr;
  if (!nearLeft && !nearRight) return [ry, ry + rh];

  const cornerCenterX = nearLeft ? rx + cr : rx + rw - cr;
  const dx = x - cornerCenterX;
  if (Math.abs(dx) >= cr) return [ry + cr, ry + rh - cr];

  const dy = Math.sqrt(cr * cr - dx * dx);
  return [ry + cr - dy, ry + rh - cr + dy];
}

function buildGoalLines(): Graphics {
  const { goalLineLeftX, goalLineRightX } = RINK;
  const g = new Graphics({ label: 'goal-lines' });
  for (const gx of [goalLineLeftX, goalLineRightX]) {
    const [top, bottom] = iceYRangeAt(gx);
    g.moveTo(gx, top).lineTo(gx, bottom);
  }
  return g.stroke({ color: COLORS.redLine, width: M.lineWidthMinor });
}

function buildBlueLines(): Graphics {
  const { blueLineLeftX, blueLineRightX } = RINK;
  const g = new Graphics({ label: 'blue-lines' });
  for (const bx of [blueLineLeftX, blueLineRightX]) {
    const [top, bottom] = iceYRangeAt(bx);
    g.moveTo(bx, top).lineTo(bx, bottom);
  }
  return g.stroke({ color: COLORS.blueLine, width: M.lineWidthMajor });
}

/** Alternating red/ice dashes, matching the canvas version's dash pattern and phase offset. */
function buildCenterLine(): Graphics {
  const { centerX } = RINK;
  const dashLen = 2 * FT;
  const gapLen = 1.15 * FT;
  const cycle = dashLen + gapLen;
  const offset = 0.4 * FT;
  const [top, bottom] = iceYRangeAt(centerX);

  const g = new Graphics({ label: 'center-line' });
  let cursor = top - offset;
  while (cursor < bottom) {
    const segStart = Math.max(top, cursor);
    const segEnd = Math.min(bottom, cursor + dashLen);
    if (segEnd > segStart) {
      g.moveTo(centerX, segStart).lineTo(centerX, segEnd);
    }
    cursor += cycle;
  }
  return g.stroke({ color: COLORS.redLine, width: M.lineWidthMajor });
}

/** Goal crease: a 6 ft arc off the goal line, 8 ft wide where it meets it. */
function addCreasePath(g: Graphics, goalLineX: number, direction: 1 | -1): void {
  const cy = RINK.centerY;
  const { creaseRadius: r, creaseHalfWidth: hw } = M;
  const a = Math.asin(hw / r);

  g.moveTo(goalLineX, cy - hw);
  if (direction === 1) {
    g.lineTo(goalLineX + Math.cos(a) * r, cy - hw).arc(goalLineX, cy, r, -a, a);
  } else {
    g.lineTo(goalLineX - Math.cos(a) * r, cy - hw).arc(goalLineX, cy, r, Math.PI + a, Math.PI - a, true);
  }
  g.lineTo(goalLineX, cy + hw).closePath();
}

function buildCreases(): Graphics {
  const g = new Graphics({ label: 'creases' });
  addCreasePath(g, RINK.goalLineLeftX, 1);
  g.fill(COLORS.crease.fill).stroke({ color: COLORS.crease.stroke, width: M.lineWidthMinor * 1.5 });
  addCreasePath(g, RINK.goalLineRightX, -1);
  g.fill(COLORS.crease.fill).stroke({ color: COLORS.crease.stroke, width: M.lineWidthMinor * 1.5 });
  return g;
}

/** The restricted area behind each net: 22 ft at the goal line, widening to 28 ft at the boards. */
function buildTrapezoids(): Graphics {
  const { x: rx, width: rw, centerY: cy } = RINK;
  const g = new Graphics({ label: 'trapezoids' });
  for (const [goalLineX, boardsX] of [
    [RINK.goalLineLeftX, rx],
    [RINK.goalLineRightX, rx + rw],
  ] as const) {
    for (const sy of [-1, 1] as const) {
      g.moveTo(goalLineX, cy + sy * M.trapezoidGoalLineHalfWidth).lineTo(
        boardsX,
        cy + sy * M.trapezoidBoardsHalfWidth
      );
    }
  }
  return g.stroke({ color: COLORS.redLine, width: M.lineWidthMinor * 1.5 });
}

/** An end zone faceoff circle: ring, the four L-shaped alignment marks, hash marks and its spot. */
function buildEndZoneCircle(cx: number, cy: number): Graphics {
  const radius = M.faceoffCircleRadius;
  const halfSep = M.hashSeparation / 2;
  const g = new Graphics();

  g.circle(cx, cy, radius);
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      const yy = cy + sy * halfSep;
      const innerX = cx + sx * M.markGapX;
      const outerX = innerX + sx * M.markLongArm;
      g.moveTo(innerX, yy)
        .lineTo(outerX, yy)
        .lineTo(outerX, yy + sy * M.markShortArm);
    }
  }
  for (const sy of [-1, 1] as const) {
    for (const sx of [-1, 1] as const) {
      const xx = cx + sx * halfSep;
      const yStart = cy + sy * radius;
      g.moveTo(xx, yStart).lineTo(xx, yStart + sy * M.hashLength);
    }
  }
  g.stroke({ color: COLORS.redLine, width: M.lineWidthMinor * 1.5 });

  g.circle(cx, cy, M.faceoffSpotRadius).fill(COLORS.redLine);
  return g;
}

/** Centre ice: the circle and spot here are blue, unlike the red end zone ones. */
function buildCenterCircle(): Graphics {
  const { centerX: cx, centerY: cy } = RINK;
  return new Graphics()
    .circle(cx, cy, M.faceoffCircleRadius)
    .stroke({ color: COLORS.blueLine, width: M.lineWidthMinor * 1.5 })
    .circle(cx, cy, M.centerSpotRadius)
    .fill(COLORS.blueLine);
}

function buildFaceoffCircles(): Container {
  const container = new Container({ label: 'faceoff-circles' });
  const spotY = [RINK.centerY - M.spotOffsetFromCenterY, RINK.centerY + M.spotOffsetFromCenterY];
  const endZoneX = [
    RINK.goalLineLeftX + M.endZoneSpotFromGoalLine,
    RINK.goalLineRightX - M.endZoneSpotFromGoalLine,
  ];
  for (const cx of endZoneX) {
    for (const cy of spotY) {
      container.addChild(buildEndZoneCircle(cx, cy));
    }
  }
  container.addChild(buildCenterCircle());
  return container;
}

/** Neutral zone spots: no circles, just the dots either side of each blue line. */
function buildNeutralSpots(): Graphics {
  const { blueLineLeftX, blueLineRightX, centerY } = RINK;
  const spotY = [centerY - M.spotOffsetFromCenterY, centerY + M.spotOffsetFromCenterY];
  const neutralX = [blueLineLeftX + M.neutralSpotFromBlueLine, blueLineRightX - M.neutralSpotFromBlueLine];
  const g = new Graphics({ label: 'neutral-spots' });
  for (const cx of neutralX) {
    for (const cy of spotY) {
      g.circle(cx, cy, M.faceoffSpotRadius);
    }
  }
  return g.fill(COLORS.redLine);
}

/** The referee's crease: a 10 ft semicircle at centre ice, bulging into the ice off the boards. */
function buildRefereeCrease(): Graphics {
  const { centerX, y, height } = RINK;
  return new Graphics({ label: 'referee-crease' })
    .arc(centerX, y + height, M.refereeCreaseRadius, Math.PI, 0, false)
    .stroke({ color: COLORS.redLine, width: M.lineWidthMinor * 1.5 });
}

/**
 * Everything that spans the full ice height respects the rink's rounded
 * corners via `iceYRangeAt` (see this section's header) - the goal, blue and
 * centre lines are trimmed at build time rather than clipped by a mask.
 */
function buildMarkings(): Container {
  const container = new Container({ label: 'markings' });

  container.addChild(buildGoalLines());
  container.addChild(buildBlueLines());
  container.addChild(buildCenterLine());
  container.addChild(buildCreases());
  container.addChild(buildTrapezoids());
  container.addChild(buildFaceoffCircles());
  container.addChild(buildNeutralSpots());
  container.addChild(buildRefereeCrease());

  return container;
}

// ----------------------------------------------------------------------------
// Board fixtures — benches, penalty boxes, the scorer's table, glass stanchions.
// ----------------------------------------------------------------------------

const FIXTURE_LABEL_STYLE: TextStyleOptions = {
  fontSize: 5.5,
  fontWeight: '700',
  fontFamily: 'Arial',
  fill: 'rgba(215, 238, 247, .72)',
};

function fixtureLabel(text: string, x: number, y: number): Text {
  const label = new Text({ text, resolution: TEXT_RESOLUTION, style: FIXTURE_LABEL_STYLE });
  label.anchor.set(0.5);
  label.position.set(x, y);
  return label;
}

/** Team benches on the upper side, separated at centre ice, each with a "HOME/AWAY BENCH" label. */
function buildBenches(container: Container): void {
  const { y, centerX } = RINK;
  const benchWidth = 32 * FT;
  const boxDepth = 5 * FT;
  const g = new Graphics();
  const centers = [centerX - benchWidth * 0.58, centerX + benchWidth * 0.58];

  centers.forEach(cx => {
    g.roundRect(cx - benchWidth / 2, y - boxDepth, benchWidth, boxDepth, 4)
      .fill('rgba(10, 18, 29, 0.86)')
      .stroke({ color: 'rgba(148, 163, 184, 0.38)', width: 1.2 });
    for (let sx = cx - benchWidth / 2 + 12; sx < cx + benchWidth / 2; sx += 24) {
      g.moveTo(sx, y - boxDepth + 2).lineTo(sx, y - 2);
    }
    g.stroke({ color: 'rgba(148, 163, 184, 0.2)', width: 1 });
  });

  // The Graphics (rects + dividers) must be added BEFORE the labels, mirroring
  // buildPenaltyBoxes below and the canvas original's paint order
  // (RinkRenderer.ts: rect -> stroke -> dividers -> fillText) - otherwise the
  // box fill washes over "HOME BENCH"/"AWAY BENCH" and the dividers strike
  // through the glyphs.
  container.addChild(g);

  centers.forEach((cx, index) => {
    container.addChild(fixtureLabel(index === 0 ? 'HOME BENCH' : 'AWAY BENCH', cx, y - boxDepth * 0.52));
  });
}

/** Penalty boxes and the scorer's table opposite the benches. */
function buildPenaltyBoxes(container: Container): void {
  const { y, height, centerX } = RINK;
  const boxDepth = 5 * FT;
  const penaltyWidth = 18 * FT;
  const g = new Graphics();

  for (const cx of [centerX - penaltyWidth * 0.68, centerX + penaltyWidth * 0.68]) {
    g.roundRect(cx - penaltyWidth / 2, y + height, penaltyWidth, boxDepth, 4)
      .fill('rgba(10, 18, 29, 0.86)')
      .stroke({ color: 'rgba(148, 163, 184, 0.38)', width: 1.2 });
  }
  g.roundRect(centerX - 10 * FT, y + height, 20 * FT, boxDepth, 4)
    .fill('rgba(6, 13, 22, 0.94)')
    .stroke({ color: 'rgba(56, 189, 248, 0.4)', width: 1.2 });
  container.addChild(g);

  const penaltyHalf = penaltyWidth * 0.68;
  const labelY = y + height + boxDepth * 0.52;
  container.addChild(fixtureLabel('PENALTY', centerX - penaltyHalf, labelY));
  container.addChild(fixtureLabel('SCORER', centerX, labelY));
  container.addChild(fixtureLabel('PENALTY', centerX + penaltyHalf, labelY));
}

/** Glass stanchions at regulation-looking intervals around the straight runs. */
function buildStanchions(): Graphics {
  const { x, y, width, height } = RINK;
  const g = new Graphics();
  for (let sx = x + 30 * FT; sx < x + width - 30 * FT; sx += 10 * FT) {
    g.moveTo(sx, y - 5).lineTo(sx, y + 5);
    g.moveTo(sx, y + height - 5).lineTo(sx, y + height + 5);
  }
  return g.stroke({ color: 'rgba(174, 229, 248, 0.42)', width: 0.9 });
}

function buildBoardFixtures(): Container {
  const container = new Container({ label: 'board-fixtures' });
  buildBenches(container);
  buildPenaltyBoxes(container);
  container.addChild(buildStanchions());
  return container;
}

// ----------------------------------------------------------------------------
// Arena floor — the depth silhouette UNDER the boards. Drawn first, before the
// ice, exactly like the canvas original's paint order: it is only ever seen
// in the margin around the rink, since the (opaque) ice fill and the boards
// stroke stack both sit on top of it everywhere else.
// ----------------------------------------------------------------------------

function buildArenaFloor(): Graphics {
  const { x: rx, y: ry, width: rw, height: rh, cornerRadius: cr } = RINK;
  const g = new Graphics({ label: 'arena-floor' });

  // Soft layered arena floor shadow + subtle cool ice-blue rim light
  g.roundRect(rx - 22, ry - 20, rw + 44, rh + 44, cr + 22).fill({ color: 0x02050a, alpha: 0.45 });
  g.roundRect(rx - 14, ry - 12, rw + 28, rh + 28, cr + 14).fill({ color: 0x040911, alpha: 0.75 });
  g.roundRect(rx - 9, ry - 9, rw + 18, rh + 18, cr + 9)
    .fill('#07101b')
    .stroke({ color: 'rgba(56, 189, 248, 0.14)', width: 3 });

  return g;
}

// ----------------------------------------------------------------------------
// Boards — realistic NHL dasher stack: outer rim, white boards, yellow kick
// plate, crimson cap rail, and frosted glass rim.
// ----------------------------------------------------------------------------

function buildBoards(): Graphics {
  const { x: rx, y: ry, width: rw, height: rh, cornerRadius: cr } = RINK;
  const g = new Graphics({ label: 'boards' });

  // Deep outer structural shadow
  g.roundRect(rx, ry, rw, rh, cr).stroke({ color: 'rgba(0, 0, 0, 0.65)', width: 14 });
  // Crisp white dasher board body
  g.roundRect(rx, ry, rw, rh, cr).stroke({ color: '#f1f5f9', width: 9 });
  // Authentic NHL yellow kickplate hugging the ice edge
  g.roundRect(rx + 3.5, ry + 3.5, rw - 7, rh - 7, Math.max(0, cr - 3.5)).stroke({ color: 'rgba(234, 179, 8, 0.85)', width: 2.2 });
  // Crisp pro blue/slate top cap rail accent
  g.roundRect(rx - 1.5, ry - 1.5, rw + 3, rh + 3, cr + 1.5).stroke({ color: 'rgba(30, 64, 175, 0.55)', width: 2.2 });

  // Glass edge and steel stanchion rail outside the boards.
  g.roundRect(rx - 5.5, ry - 5.5, rw + 11, rh + 11, cr + 5.5).stroke({ color: 'rgba(186, 220, 245, 0.22)', width: 2.8 });
  g.roundRect(rx - 7, ry - 7, rw + 14, rh + 14, cr + 7).stroke({ color: 'rgba(226, 240, 252, 0.32)', width: 0.9 });

  return g;
}

// ----------------------------------------------------------------------------
// Goals — net bag silhouette with crisp netting mesh, red steel frame,
// crossbar and post caps.
// ----------------------------------------------------------------------------

function buildGoal(goalLineX: number, direction: 1 | -1): Graphics {
  const cy = RINK.centerY;
  const { goalHalfWidth: hw, goalDepth: depth } = M;
  const backX = goalLineX - direction * depth;
  const mouthX = goalLineX;
  const backTopY = cy - hw * 0.74;
  const backBottomY = cy + hw * 0.74;

  const g = new Graphics();

  // Subtle net shadow on ice
  g.moveTo(mouthX, cy - hw + 1.5)
    .lineTo(backX, backTopY + 1.5)
    .quadraticCurveTo(backX - direction * FT * 0.45, cy + 1.5, backX, backBottomY + 1.5)
    .lineTo(mouthX, cy + hw + 1.5)
    .closePath()
    .fill({ color: 0x071520, alpha: 0.16 });

  // Translucent white net bag
  g.moveTo(mouthX, cy - hw)
    .lineTo(backX, backTopY)
    .quadraticCurveTo(backX - direction * FT * 0.45, cy, backX, backBottomY)
    .lineTo(mouthX, cy + hw)
    .closePath()
    .fill('rgba(241, 248, 253, 0.85)');

  // Crisp subtle netting mesh ribs inside the goal
  for (const frac of [0.33, 0.66]) {
    const mx = mouthX + (backX - mouthX) * frac;
    const my = hw * (1 - 0.26 * frac);
    g.moveTo(mx, cy - my).lineTo(mx, cy + my);
  }
  for (const yFrac of [-0.45, 0, 0.45]) {
    g.moveTo(mouthX, cy + hw * yFrac).lineTo(backX, cy + hw * 0.72 * yFrac);
  }
  g.stroke({ color: 'rgba(100, 116, 139, 0.28)', width: 0.8 });

  // Outer red steel frame + crossbar
  g.moveTo(mouthX, cy - hw)
    .lineTo(backX, backTopY)
    .quadraticCurveTo(backX - direction * FT * 0.45, cy, backX, backBottomY)
    .lineTo(mouthX, cy + hw)
    .stroke({ color: '#dc2626', width: 2, cap: 'round', join: 'round' });

  g.moveTo(mouthX, cy - hw)
    .lineTo(mouthX, cy + hw)
    .stroke({ color: '#ef4444', width: 2.6 });

  for (const y of [cy - hw, cy + hw]) {
    g.circle(mouthX, y, 2).fill('#dc2626').stroke({ color: 0xffffff, alpha: 0.6, width: 0.7 });
  }

  return g;
}

function buildGoals(): Container {
  const container = new Container({ label: 'goals' });
  container.addChild(buildGoal(RINK.goalLineLeftX, 1));
  container.addChild(buildGoal(RINK.goalLineRightX, -1));
  return container;
}

// ----------------------------------------------------------------------------
// Assembly
// ----------------------------------------------------------------------------

/**
 * Builds the flat rink scene graph ONCE. The caller (`WebGLRenderer`) applies
 * the camera transform to the returned root every frame; nothing here reads
 * the camera or is rebuilt per draw.
 */
export function buildRinkScene(): Container {
  const root = new Container({ label: 'rink-scene' });
  root.addChild(buildArenaFloor());
  root.addChild(buildIceSurface());
  root.addChild(buildZoneTints());
  root.addChild(buildCenterLogo());
  root.addChild(buildMarkings());
  root.addChild(buildBoards());
  root.addChild(buildBoardFixtures());
  root.addChild(buildGoals());
  return root;
}

// Exported individually so tests can assert node counts/types per feature
// group without re-deriving them from the assembled tree. `iceYRangeAt` is
// exported too - it is the actual correctness mechanism the goal/blue/centre
// lines rely on (see the "Line markings" section above), worth its own
// geometry test rather than only an indirect one via Graphics internals.
export {
  buildArenaFloor,
  buildIceSurface,
  buildZoneTints,
  buildCenterLogo,
  buildMarkings,
  buildBoardFixtures,
  buildBoards,
  buildGoals,
  iceYRangeAt,
};
