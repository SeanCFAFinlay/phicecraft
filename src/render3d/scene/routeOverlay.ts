// ============================================================================
// 3D ROUTE & TRAJECTORY OVERLAYS
//
// Renders authored skate routes, pass lines, shot trajectories, dumps, and
// puck recoveries in the true-3D view with the same hockey-whiteboard grammar
// as 2D:
//   - Forward skate: crisp solid ribbon + directional chevrons + arrowhead
//   - Backward skate / glide: dashed ribbon + chevrons
//   - finish === 'stop': perpendicular hockey-stop T-bar
//   - Pass: dashed team-colored ribbon + numbered step badge (1, 2, 3...)
//   - Shot: bold solid orange ribbon + target bullseye + numbered step badge
//   - Dump: dashed amber ribbon + loose-puck landing ring + step badge
//   - Pickup: green recovery ring + step badge
// ============================================================================

import * as THREE from 'three';
import type { Drill, DrillAnnotation, DrillEvent, Point, SkatePath } from '@/core/types';
import { jerseyColor } from '@/core/types';
import { expandCurve } from '@/utils/curves';
import { RINK_SCALE, rinkToWorld } from '../worldMap';

export interface RouteOverlay3D {
  root: THREE.Group;
  dispose(): void;
}

const LINE_ELEVATION = 0.018;
const HALO_ELEVATION = 0.0155;
const SHADOW_ELEVATION = 0.013;
const NO_REFLECT_LAYER = 1;

interface DisposableBag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

function dedupeWorldPoints(points: Point[], y: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const p of points) {
    const w = rinkToWorld(p);
    const prev = out[out.length - 1];
    if (prev && Math.hypot(w.x - prev.x, w.z - prev.z) < 0.02) continue;
    out.push(new THREE.Vector3(w.x, y, w.z));
  }
  return out;
}

/** Build a flat ground-hugging ribbon along a polyline (preserves sharp polyline corners). */
function buildRibbonGeometry(points: THREE.Vector3[], halfWidth: number): THREE.BufferGeometry | null {
  if (points.length < 2) return null;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) {
      dx = 1;
      dz = 0;
    } else {
      dx /= len;
      dz /= len;
    }
    const px = -dz * halfWidth;
    const pz = dx * halfWidth;
    const p = points[i];
    positions.push(p.x + px, p.y, p.z + pz, p.x - px, p.y, p.z - pz);

    if (i < points.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Sample dash runs along a world polyline so dashed passes & backward routes stay crisp in 3D. */
function splitDashedRuns(points: THREE.Vector3[], dashLen: number, gapLen: number): THREE.Vector3[][] {
  const runs: THREE.Vector3[][] = [];
  let current: THREE.Vector3[] = [];
  let drawing = true;
  let remaining = dashLen;

  for (let i = 1; i < points.length; i++) {
    let a = points[i - 1];
    const b = points[i];
    let segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 1e-6) continue;

    while (segLen > 1e-6) {
      const step = Math.min(segLen, remaining);
      const t = step / segLen;
      const mid = new THREE.Vector3(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t,
        a.z + (b.z - a.z) * t
      );
      if (drawing) {
        if (current.length === 0) current.push(a.clone());
        current.push(mid);
      }
      a = mid;
      segLen -= step;
      remaining -= step;
      if (remaining <= 1e-5) {
        if (drawing && current.length >= 2) runs.push(current);
        current = [];
        drawing = !drawing;
        remaining = drawing ? dashLen : gapLen;
      }
    }
  }
  if (drawing && current.length >= 2) runs.push(current);
  return runs;
}

function pointAndDirAtFraction(points: THREE.Vector3[], t: number): { point: THREE.Vector3; dir: THREE.Vector3 } | null {
  if (points.length < 2) return null;
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  }
  const total = lengths[lengths.length - 1];
  if (total < 1e-4) return null;
  const target = Math.max(0, Math.min(total, total * t));
  let idx = 1;
  while (idx < lengths.length - 1 && lengths[idx] < target) idx++;
  const a = points[idx - 1];
  const b = points[idx];
  const span = Math.max(1e-6, lengths[idx] - lengths[idx - 1]);
  const local = (target - lengths[idx - 1]) / span;
  const point = new THREE.Vector3(a.x + (b.x - a.x) * local, a.y, a.z + (b.z - a.z) * local);
  const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z);
  if (dir.lengthSq() < 1e-8) return null;
  dir.normalize();
  return { point, dir };
}

function createFlatArrow(
  tip: THREE.Vector3,
  dir: THREE.Vector3,
  length: number,
  halfWidth: number,
  material: THREE.Material,
  bag: DisposableBag
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-length, halfWidth);
  shape.lineTo(-length * 0.78, 0);
  shape.lineTo(-length, -halfWidth);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  bag.geometries.add(geo);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(tip.x, tip.y + 0.002, tip.z);
  mesh.rotation.y = Math.atan2(-dir.z, dir.x);
  return mesh;
}

function createStepBadgeSprite(label: string, colorHex: string, position: THREE.Vector3, bag: DisposableBag): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.38;

    // Broadcast obsidian-glass medallion with soft elevation shadow
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 14, 0.62)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    grad.addColorStop(0, 'rgba(13, 22, 36, 0.96)');
    grad.addColorStop(1, 'rgba(6, 11, 20, 0.98)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Subtle top glass sheen clipped inside medallion
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 0.72);
    ctx.restore();

    // Vibrant broadcast accent ring
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 10.5;
    ctx.strokeStyle = colorHex;
    ctx.stroke();

    // Crisp micro outer rim
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.stroke();

    // High-contrast luminous step number
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 62px "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  bag.textures.add(texture);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
  bag.materials.add(material);
  const sprite = new THREE.Sprite(material);
  sprite.name = `step-badge-${label}`;
  sprite.layers.set(NO_REFLECT_LAYER);
  sprite.position.set(position.x, position.y + 0.36, position.z);
  sprite.scale.set(0.76, 0.76, 1);
  return sprite;
}

function addRibbon(
  group: THREE.Group,
  points: THREE.Vector3[],
  halfWidth: number,
  material: THREE.Material,
  shadowMaterial: THREE.Material,
  dashed: { dash: number; gap: number } | null,
  bag: DisposableBag,
  name: string,
  haloMaterial?: THREE.Material
): void {
  const runs = dashed ? splitDashedRuns(points, dashed.dash, dashed.gap) : [points];
  for (const run of runs) {
    const shadowPts = run.map(p => new THREE.Vector3(p.x, SHADOW_ELEVATION, p.z));
    const shadowGeo = buildRibbonGeometry(shadowPts, halfWidth + 0.05);
    if (shadowGeo) {
      bag.geometries.add(shadowGeo);
      group.add(new THREE.Mesh(shadowGeo, shadowMaterial));
    }
    if (haloMaterial) {
      const haloPts = run.map(p => new THREE.Vector3(p.x, HALO_ELEVATION, p.z));
      const haloGeo = buildRibbonGeometry(haloPts, halfWidth + 0.032);
      if (haloGeo) {
        bag.geometries.add(haloGeo);
        group.add(new THREE.Mesh(haloGeo, haloMaterial));
      }
    }
    const geo = buildRibbonGeometry(run, halfWidth);
    if (geo) {
      bag.geometries.add(geo);
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = name;
      group.add(mesh);
    }
  }
}

function createSkateSegmentGroup(
  rawPoints: Point[],
  shape: SkatePath['shape'],
  mode: SkatePath['mode'],
  finish: SkatePath['finish'],
  color: string,
  drawArrow: boolean,
  shadowMaterial: THREE.Material,
  bag: DisposableBag,
  name: string
): THREE.Group | null {
  if (!rawPoints || rawPoints.length < 2) return null;
  const expanded = expandCurve(rawPoints, shape ?? 'spline');
  const worldPoints = dedupeWorldPoints(expanded, LINE_ELEVATION);
  if (worldPoints.length < 2) return null;

  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  bag.materials.add(material);

  const haloMaterial = new THREE.MeshBasicMaterial({
    color: 0xf8fbff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  bag.materials.add(haloMaterial);

  const group = new THREE.Group();
  const dashed =
    mode === 'backward'
      ? { dash: 0.65, gap: 0.4 }
      : mode === 'glide'
        ? { dash: 0.28, gap: 0.34 }
        : null;
  addRibbon(group, worldPoints, 0.088, material, shadowMaterial, dashed, bag, name, haloMaterial);

  for (const t of [0.3, 0.65]) {
    const sample = pointAndDirAtFraction(worldPoints, t);
    if (sample) group.add(createFlatArrow(sample.point, sample.dir, 0.34, 0.16, material, bag));
  }

  const endSample = pointAndDirAtFraction(worldPoints, 1);
  if (endSample) {
    if (drawArrow) {
      group.add(createFlatArrow(endSample.point, endSample.dir, 0.52, 0.24, material, bag));
    }
    if (finish === 'stop') {
      const perp = new THREE.Vector3(-endSample.dir.z, 0, endSample.dir.x).multiplyScalar(0.38);
      const stopPts = [
        new THREE.Vector3(endSample.point.x - perp.x, LINE_ELEVATION + 0.002, endSample.point.z - perp.z),
        new THREE.Vector3(endSample.point.x + perp.x, LINE_ELEVATION + 0.002, endSample.point.z + perp.z),
      ];
      const stopGeo = buildRibbonGeometry(stopPts, 0.065);
      if (stopGeo) {
        bag.geometries.add(stopGeo);
        group.add(new THREE.Mesh(stopGeo, material));
      }
    }
  }

  return group;
}

function createRouteLine(path: SkatePath, colour: string, shadowMaterial: THREE.Material, bag: DisposableBag): THREE.Object3D | null {
  const group = new THREE.Group();
  group.name = `route-${path.id}`;
  if (path.legs && path.legs.length > 0) {
    path.legs.forEach((leg, idx) => {
      const isLast = idx === path.legs!.length - 1;
      const seg = createSkateSegmentGroup(
        leg.points,
        path.shape,
        leg.mode ?? path.mode,
        leg.finish ?? path.finish,
        colour,
        isLast,
        shadowMaterial,
        bag,
        `route-${path.id}-leg-${idx}`
      );
      if (seg) group.add(seg);
    });
    return group.children.length > 0 ? group : null;
  }

  const seg = createSkateSegmentGroup(
    path.points,
    path.shape,
    path.mode,
    path.finish,
    colour,
    true,
    shadowMaterial,
    bag,
    `route-${path.id}`
  );
  if (!seg) return null;
  group.add(seg);
  return group;
}

function createEventLine(event: DrillEvent, stepNumber: number, shadowMaterial: THREE.Material, bag: DisposableBag): THREE.Object3D | null {
  const group = new THREE.Group();
  group.name = `event-${event.id}`;

  if (event.type === 'pickup') {
    const w = rinkToWorld(event.toPoint ?? event.fromPoint);
    const pos = new THREE.Vector3(w.x, LINE_ELEVATION + 0.006, w.z);
    const ringGeo = new THREE.RingGeometry(0.32, 0.44, 24);
    ringGeo.rotateX(-Math.PI / 2);
    bag.geometries.add(ringGeo);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e676,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    bag.materials.add(ringMat);
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.copy(pos);
    group.add(ringMesh);
    const badge = createStepBadgeSprite(String(stepNumber), '#00e676', pos, bag);
    if (badge) group.add(badge);
    return group;
  }

  const points = [event.fromPoint, ...(event.waypoints ?? []), event.toPoint];
  const expanded = expandCurve(points, event.shape ?? 'spline');
  const worldPoints = dedupeWorldPoints(expanded, LINE_ELEVATION + 0.006);
  if (worldPoints.length < 2) return null;

  const isShot = event.type === 'shot';
  const isDump = event.type === 'dump';
  const colorHex = isShot
    ? '#ff6b0f'
    : isDump
      ? '#f59e0b'
      : event.team === 'home'
        ? '#f5c40a'
        : '#38bdf8';

  const material = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  bag.materials.add(material);

  const dashed = isShot ? null : isDump ? { dash: 0.55, gap: 0.35 } : { dash: 0.65, gap: 0.4 };
  addRibbon(group, worldPoints, isShot ? 0.095 : 0.08, material, shadowMaterial, dashed, bag, `event-${event.id}`);

  const endSample = pointAndDirAtFraction(worldPoints, 1);
  if (endSample) {
    group.add(createFlatArrow(endSample.point, endSample.dir, 0.54, 0.25, material, bag));
  }

  const last = worldPoints[worldPoints.length - 1];
  if (isShot) {
    // Concentric shot target bullseye
    const outerGeo = new THREE.RingGeometry(0.32, 0.42, 24);
    outerGeo.rotateX(-Math.PI / 2);
    const innerGeo = new THREE.RingGeometry(0.13, 0.2, 20);
    innerGeo.rotateX(-Math.PI / 2);
    bag.geometries.add(outerGeo);
    bag.geometries.add(innerGeo);
    const outer = new THREE.Mesh(outerGeo, material);
    outer.position.set(last.x, LINE_ELEVATION + 0.004, last.z);
    const inner = new THREE.Mesh(innerGeo, material);
    inner.position.set(last.x, LINE_ELEVATION + 0.005, last.z);
    group.add(outer, inner);
  } else if (isDump) {
    const zoneGeo = new THREE.RingGeometry(0.28, 0.38, 24);
    zoneGeo.rotateX(-Math.PI / 2);
    bag.geometries.add(zoneGeo);
    const zone = new THREE.Mesh(zoneGeo, material);
    zone.position.set(last.x, LINE_ELEVATION + 0.004, last.z);
    group.add(zone);
  } else {
    const dotGeo = new THREE.CircleGeometry(0.14, 16);
    dotGeo.rotateX(-Math.PI / 2);
    bag.geometries.add(dotGeo);
    const startDot = new THREE.Mesh(dotGeo, material);
    startDot.position.set(worldPoints[0].x, LINE_ELEVATION + 0.007, worldPoints[0].z);
    const endDot = new THREE.Mesh(dotGeo, material);
    endDot.position.set(last.x, LINE_ELEVATION + 0.007, last.z);
    group.add(startDot, endDot);
  }

  const mid = pointAndDirAtFraction(worldPoints, 0.5);
  if (mid) {
    const badge = createStepBadgeSprite(String(stepNumber), colorHex, mid.point, bag);
    if (badge) group.add(badge);
  }

  return group;
}

function createCalloutSprite(label: string, colorHex: string, position: THREE.Vector3, bag: DisposableBag): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pad = 8;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;
    const r = h * 0.45;
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.arcTo(pad + w, pad, pad + w, pad + h, r);
    ctx.arcTo(pad + w, pad + h, pad, pad + h, r);
    ctx.arcTo(pad, pad + h, pad, pad, r);
    ctx.arcTo(pad, pad, pad + w, pad, r);
    ctx.closePath();
    ctx.fillStyle = 'rgba(7, 16, 28, 0.94)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = colorHex;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1, w - 36);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  bag.textures.add(texture);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
  bag.materials.add(material);
  const sprite = new THREE.Sprite(material);
  sprite.name = `annotation-label`;
  sprite.layers.set(NO_REFLECT_LAYER);
  sprite.position.copy(position);
  sprite.scale.set(3.4, 0.74, 1);
  return sprite;
}

function createAnnotation3D(item: DrillAnnotation, bag: DisposableBag): THREE.Group {
  const group = new THREE.Group();
  group.name = `annotation-${item.id}`;
  const colorHex = item.color ?? '#38bdf8';
  const center = rinkToWorld({ x: item.x, y: item.y });

  if (item.kind === 'zone') {
    const w = (item.width ?? 140) * RINK_SCALE;
    const d = (item.height ?? 96) * RINK_SCALE;
    const planeGeo = new THREE.PlaneGeometry(w, d);
    planeGeo.rotateX(-Math.PI / 2);
    bag.geometries.add(planeGeo);
    const fillMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    bag.materials.add(fillMat);
    const plane = new THREE.Mesh(planeGeo, fillMat);
    plane.position.set(center.x, 0.011, center.z);
    plane.layers.set(NO_REFLECT_LAYER);
    group.add(plane);

    const edgesGeo = new THREE.EdgesGeometry(planeGeo);
    bag.geometries.add(edgesGeo);
    const lineMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.75 });
    bag.materials.add(lineMat);
    const border = new THREE.LineSegments(edgesGeo, lineMat);
    border.position.set(center.x, 0.014, center.z);
    border.layers.set(NO_REFLECT_LAYER);
    group.add(border);

    const sprite = createCalloutSprite(item.label, colorHex, new THREE.Vector3(center.x, 0.55, center.z - d * 0.45), bag);
    if (sprite) group.add(sprite);
  } else {
    const sprite = createCalloutSprite(item.label, colorHex, new THREE.Vector3(center.x, 0.65, center.z), bag);
    if (sprite) group.add(sprite);
  }

  return group;
}

export function createRouteOverlay3D(drill: Drill): RouteOverlay3D {
  const root = new THREE.Group();
  root.name = 'routes-3d';

  const bag: DisposableBag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x051525,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  bag.materials.add(shadowMaterial);

  for (const annotation of drill.annotations ?? []) {
    root.add(createAnnotation3D(annotation, bag));
  }

  for (const path of drill.skatePaths) {
    const obj = createRouteLine(path, jerseyColor(path.team, drill.settings), shadowMaterial, bag);
    if (obj) root.add(obj);
  }

  drill.events.forEach((event, index) => {
    const obj = createEventLine(event, index + 1, shadowMaterial, bag);
    if (obj) root.add(obj);
  });

  return {
    root,
    dispose() {
      for (const geo of bag.geometries) geo.dispose();
      for (const mat of bag.materials) mat.dispose();
      for (const tex of bag.textures) tex.dispose();
    },
  };
}
