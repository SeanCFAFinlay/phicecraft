// ============================================================================
// ARENA DETAILS
//
// Everything that makes the shell from `buildArena` read as a real rink:
// printed dasher boards with the rink lines carried up them, a cap rail,
// glass posts, team benches, and a seating bowl that fades into the page.
//
// Each part is one swept or merged geometry, so the whole set costs a handful
// of draw calls. Nothing here moves or reads application state.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RINK } from '@/core/constants';
import type { RenderQuality } from '@/render/quality';
import { RINK_SCALE } from '../worldMap';
import { BOARD_HEIGHT, GLASS_HEIGHT, KICKPLATE_HEIGHT, WALL_THICKNESS } from './buildArena';

export interface ArenaDetails {
  root: THREE.Group;
  dispose(): void;
}

const HALF_WIDTH = (RINK.width * RINK_SCALE) / 2;
const HALF_HEIGHT = (RINK.height * RINK_SCALE) / 2;
const CORNER_RADIUS = RINK.cornerRadius * RINK_SCALE;

interface PathPoint {
  x: number;
  z: number;
  /** Unit vector pointing away from the rink. */
  nx: number;
  nz: number;
  /** Distance along the path. */
  s: number;
}

/** The rink outline, moved outward by `offset` (negative is onto the ice), as a closed path. */
export function rinkPath(offset: number, cornerSegments = 14, maxStep = 4): PathPoint[] {
  const radius = CORNER_RADIUS + offset;
  const cx = HALF_WIDTH - CORNER_RADIUS;
  const cz = HALF_HEIGHT - CORNER_RADIUS;
  const points: PathPoint[] = [];
  const push = (x: number, z: number, nx: number, nz: number) => {
    const last = points[points.length - 1];
    const step = last ? Math.hypot(x - last.x, z - last.z) : 0;
    if (last && step < 1e-6) return;
    points.push({ x, z, nx, nz, s: last ? last.s + step : 0 });
  };
  const corners = [
    { x: cx, z: cz, from: 0 },
    { x: -cx, z: cz, from: Math.PI / 2 },
    { x: -cx, z: -cz, from: Math.PI },
    { x: cx, z: -cz, from: Math.PI * 1.5 },
  ];
  corners.forEach((corner, index) => {
    for (let i = 0; i <= cornerSegments; i++) {
      const angle = corner.from + (Math.PI / 2) * (i / cornerSegments);
      push(corner.x + Math.cos(angle) * radius, corner.z + Math.sin(angle) * radius, Math.cos(angle), Math.sin(angle));
    }
    const next = corners[(index + 1) % 4];
    const end = corner.from + Math.PI / 2;
    const [nx, nz] = [Math.cos(end), Math.sin(end)];
    const [ax, az] = [corner.x + nx * radius, corner.z + nz * radius];
    const [bx, bz] = [next.x + nx * radius, next.z + nz * radius];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / maxStep));
    for (let i = 1; i <= steps; i++) push(ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps, nx, nz);
  });
  return points;
}

interface ProfilePoint {
  out: number;
  y: number;
  v?: number;
  shade?: number;
  alpha?: number;
}

/**
 * Sweeps a cross-section around the rink. Each profile segment gets its own
 * vertices, so edges stay crisp. Faces look toward the rink and upward.
 */
export function sweep(path: PathPoint[], profile: ProfilePoint[], uScale = 1, uOrigin = 0): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  for (let segment = 0; segment < profile.length - 1; segment++) {
    const base = position.length / 3;
    for (const point of path) {
      for (const p of [profile[segment], profile[segment + 1]]) {
        position.push(point.x + point.nx * p.out, p.y, point.z + point.nz * p.out);
        uv.push((point.s - uOrigin) * uScale, p.v ?? p.y);
        const shade = p.shade ?? 1;
        color.push(shade, shade, shade, p.alpha ?? 1);
      }
    }
    for (let i = 0; i < path.length - 1; i++) {
      const a = base + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** First-party board copy only: see docs/licenses/ASSET_REGISTER.md. */
const BOARD_PANELS = [
  { text: 'PHICECRAFT', fill: '#0b2a4a', ink: '#ffffff' },
  { text: 'TRAIN  ·  PLAY  ·  IMPROVE', fill: null, ink: '#0b2a4a' },
  { text: 'PH HOCKEY PRACTICE', fill: '#0e7490', ink: '#ffffff' },
  { text: 'COACH THE DETAILS', fill: null, ink: '#b91c1c' },
];
/** Half the blue-to-red distance, near enough: panel joints then land on the lines. */
const PANEL_METRES = 3.81;

function boardTexture(): THREE.CanvasTexture {
  return canvasTexture(2048, 128, ctx => {
    ctx.fillStyle = '#f6f9fc';
    ctx.fillRect(0, 0, 2048, 128);
    BOARD_PANELS.forEach((panel, index) => {
      const x = index * 512;
      if (panel.fill) {
        ctx.fillStyle = panel.fill;
        ctx.fillRect(x + 46, 14, 420, 100);
      }
      ctx.fillStyle = panel.ink;
      ctx.font = '800 44px system-ui, "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(panel.text, x + 256, 67, 380);
      // Panel joints, and puck marks low on the boards.
      ctx.fillStyle = 'rgba(30, 50, 70, 0.28)';
      ctx.fillRect(x, 0, 2, 128);
      ctx.fillRect(x + 256, 0, 1, 12);
      ctx.fillStyle = 'rgba(20, 25, 32, 0.10)';
      for (let i = 0; i < 9; i++) ctx.fillRect(x + ((i * 97) % 500), 92 + ((i * 31) % 30), 10 + ((i * 7) % 16), 2);
    });
  });
}

function seatTexture(): THREE.CanvasTexture {
  // One repeat is 8 m of one row: the lower half is the seat backs, the upper
  // half the concrete tread behind them, with an aisle at the end.
  return canvasTexture(1024, 128, ctx => {
    ctx.fillStyle = '#1a2430';
    ctx.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 14; i++) {
      const x = 8 + i * 66;
      ctx.fillStyle = i % 7 === 3 ? '#2b5f8c' : '#234b70';
      ctx.beginPath();
      ctx.roundRect(x, 66, 56, 52, 9);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fillRect(x + 6, 69, 44, 4);
      ctx.fillStyle = '#1c3d5c';
      ctx.fillRect(x + 3, 36, 50, 22);
    }
    ctx.fillStyle = '#3a4756';
    ctx.fillRect(944, 0, 72, 128);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(944, 60, 72, 4);
  });
}

function coloredBox(width: number, height: number, depth: number, x: number, y: number, z: number, color: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  geometry.translate(x, y, z);
  const c = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
  return geometry;
}

const rinkX = (x: number) => (x - RINK.centerX) * RINK_SCALE;

/** The red, blue and goal lines continue up the boards, as they do in a real rink. */
function boardLines(): THREE.BufferGeometry {
  const height = BOARD_HEIGHT - KICKPLATE_HEIGHT - 0.04;
  const y = KICKPLATE_HEIGHT + 0.02 + height / 2;
  const z = HALF_HEIGHT - WALL_THICKNESS - 0.012;
  const boxes: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // A white gap either side keeps the line clear of the printing.
    for (const x of [RINK.centerX, RINK.blueLineLeftX, RINK.blueLineRightX]) {
      boxes.push(coloredBox(0.52, height, 0.012, rinkX(x), y, side * z, 0xf6f9fc));
    }
    for (const [x, width, color] of [
      [RINK.centerX, 0.3, 0xc8102e],
      [RINK.blueLineLeftX, 0.3, 0x0033a0],
      [RINK.blueLineRightX, 0.3, 0x0033a0],
    ] as const) {
      boxes.push(coloredBox(width, height, 0.02, rinkX(x), y, side * z, color));
    }
  }
  return mergeGeometries(boxes);
}

/** Team benches on the far side; penalty boxes and the scorer opposite. */
function benches(): THREE.BufferGeometry {
  const boxes: THREE.BufferGeometry[] = [];
  const bay = (from: number, to: number, side: 1 | -1, seat: number) => {
    const width = to - from;
    const x = (from + to) / 2;
    const at = (out: number) => side * (HALF_HEIGHT + out);
    boxes.push(
      coloredBox(width, 0.12, 1.5, x, 0.06, at(0.8), 0x273442),
      coloredBox(width - 0.3, 0.07, 0.36, x, 0.62, at(1.05), seat),
      coloredBox(width - 0.3, 0.38, 0.08, x, 0.32, at(1.05), 0x1a2430),
      coloredBox(width, 1.25, 0.08, x, 0.62, at(1.55), 0x34475b),
      coloredBox(0.08, 1.25, 1.5, from, 0.62, at(0.8), 0x34475b),
      coloredBox(0.08, 1.25, 1.5, to, 0.62, at(0.8), 0x34475b)
    );
  };
  bay(-9.6, -0.8, -1, 0xd8dee6);
  bay(0.8, 9.6, -1, 0xd8dee6);
  bay(-6.4, -1.6, 1, 0xd8dee6);
  bay(1.6, 6.4, 1, 0xd8dee6);
  bay(-1.4, 1.4, 1, 0x38bdf8);
  return mergeGeometries(boxes);
}

const SEAT_ROWS: Record<RenderQuality, number> = { high: 10, medium: 8, low: 5 };

/**
 * The seating bowl. Rows face the rink and are single-sided, so from outside
 * the building the near stand is culled and never hides the play. Its slope
 * stays below the lowest orbit angle for the same reason.
 */
function seatingProfile(rows: number): ProfilePoint[] {
  const profile: ProfilePoint[] = [
    { out: 0, y: 0, v: 0.45, shade: 0.5 },
    { out: 0, y: 0.7, v: 0.45, shade: 0.8 },
  ];
  for (let row = 0; row < rows; row++) {
    const out = row * 0.86;
    const y = 0.7 + row * 0.34;
    const fade = row / rows;
    const next = (row + 1) / rows;
    const light = (t: number) => ({ shade: 1 - t * 0.55, alpha: 1 - Math.max(0, t - 0.35) / 0.65 });
    profile.push(
      { out: out + 0.42, y, v: 0.75, ...light(fade) },
      { out: out + 0.46, y: y + 0.34, v: 0.02, ...light(fade) },
      { out: out + 0.86, y: y + 0.34, v: 0.5, ...light(next) }
    );
  }
  return profile;
}

/** Where glass posts stand: every ~2.4 m, a real pane's width. */
export function postPositions(path: PathPoint[], spacing = 2.4): PathPoint[] {
  const total = path[path.length - 1].s;
  const count = Math.round(total / spacing);
  const posts: PathPoint[] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const s = (i / count) * total;
    while (path[cursor + 1].s < s) cursor++;
    const [a, b] = [path[cursor], path[cursor + 1]];
    const t = (s - a.s) / (b.s - a.s);
    const mix = (p: number, q: number) => p + (q - p) * t;
    posts.push({ x: mix(a.x, b.x), z: mix(a.z, b.z), nx: mix(a.nx, b.nx), nz: mix(a.nz, b.nz), s });
  }
  return posts;
}

export function createArenaDetails(quality: RenderQuality = 'high'): ArenaDetails {
  const root = new THREE.Group();
  root.name = 'arena-details';
  const disposables: { dispose(): void }[] = [];
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    disposables.push(geometry, material);
    root.add(mesh);
    return mesh;
  };

  // Printed boards, just proud of the wall's inner face.
  const inner = rinkPath(-WALL_THICKNESS - 0.008);
  const perimeter = inner[inner.length - 1].s;
  // A joint sits at centre ice on both long sides, so each half of the
  // perimeter has to hold a whole number of panels.
  const panelMetres = perimeter / 2 / Math.round(perimeter / 2 / PANEL_METRES);
  const centreIce = (CORNER_RADIUS - WALL_THICKNESS) * (Math.PI / 2) + HALF_WIDTH - CORNER_RADIUS;
  const boards = boardTexture();
  disposables.push(boards);
  const panels = add(
    'board-panels',
    sweep(inner, [{ out: 0, y: KICKPLATE_HEIGHT, v: 0 }, { out: 0, y: BOARD_HEIGHT, v: 1 }], 1 / (panelMetres * BOARD_PANELS.length), centreIce),
    new THREE.MeshStandardMaterial({ map: boards, roughness: 0.38, side: THREE.DoubleSide })
  );
  panels.receiveShadow = true;
  add('board-lines', boardLines(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));

  const wall = rinkPath(0);
  add(
    'cap-rail',
    sweep(wall, [
      { out: -WALL_THICKNESS - 0.03, y: BOARD_HEIGHT - 0.045 },
      { out: -WALL_THICKNESS - 0.03, y: BOARD_HEIGHT + 0.03 },
      { out: 0.03, y: BOARD_HEIGHT + 0.03 },
      { out: 0.03, y: BOARD_HEIGHT - 0.045 },
    ]),
    new THREE.MeshStandardMaterial({ color: 0x0b3a66, roughness: 0.35, side: THREE.DoubleSide })
  );

  // Glass posts, and the bright cut edge along the top of the panes.
  const glassPath = rinkPath(-WALL_THICKNESS / 2);
  const posts = postPositions(glassPath, quality === 'low' ? 4.8 : 2.4);
  const postGeometry = new THREE.BoxGeometry(0.045, GLASS_HEIGHT, 0.07);
  const postMaterial = new THREE.MeshStandardMaterial({ color: 0xc3ced9, roughness: 0.35, metalness: 0.6 });
  const postMesh = new THREE.InstancedMesh(postGeometry, postMaterial, posts.length);
  postMesh.name = 'glass-posts';
  const matrix = new THREE.Matrix4();
  posts.forEach((post, i) => {
    matrix.makeRotationY(Math.atan2(post.nx, post.nz));
    matrix.setPosition(post.x, BOARD_HEIGHT + GLASS_HEIGHT / 2, post.z);
    postMesh.setMatrixAt(i, matrix);
  });
  disposables.push(postGeometry, postMaterial, postMesh);
  root.add(postMesh);
  add(
    'glass-edge',
    sweep(glassPath, [
      { out: -0.02, y: BOARD_HEIGHT + GLASS_HEIGHT },
      { out: 0.02, y: BOARD_HEIGHT + GLASS_HEIGHT + 0.02 },
    ]),
    new THREE.MeshBasicMaterial({ color: 0xd9f1ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );

  add('benches', benches(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));

  const bowl = rinkPath(2);
  const seats = seatTexture();
  disposables.push(seats);
  const bowlLength = bowl[bowl.length - 1].s;
  const stands = add(
    'seating-bowl',
    sweep(bowl, seatingProfile(SEAT_ROWS[quality]), Math.round(bowlLength / 8) / bowlLength),
    new THREE.MeshStandardMaterial({ map: seats, vertexColors: true, transparent: true, roughness: 0.9 })
  );
  // Behind the glass, whatever the camera angle: both are transparent.
  stands.renderOrder = -1;

  return {
    root,
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}

/**
 * Overhead strip lights, baked once into a small reflection map. This is what
 * puts a sheen on the ice, visors and helmets.
 */
export function createArenaEnvironment(renderer: THREE.WebGLRenderer): { texture: THREE.Texture; dispose(): void } {
  const scene = new THREE.Scene();
  const shellGeometry = new THREE.SphereGeometry(40, 24, 12);
  const shellMaterial = new THREE.MeshBasicMaterial({ color: 0x5d7288, side: THREE.BackSide });
  scene.add(new THREE.Mesh(shellGeometry, shellMaterial));
  const stripGeometry = new THREE.PlaneGeometry(3, 26);
  stripGeometry.rotateX(Math.PI / 2);
  const stripMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  stripMaterial.color.setRGB(9, 9.6, 10.5);
  for (let i = -3; i <= 3; i++) {
    const strip = new THREE.Mesh(stripGeometry, stripMaterial);
    strip.position.set(i * 9, 20, 0);
    scene.add(strip);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  for (const item of [shellGeometry, shellMaterial, stripGeometry, stripMaterial]) item.dispose();
  return { texture: target.texture, dispose: () => target.dispose() };
}
