// ============================================================================
// JERSEY NUMBER
//
// The number (and name) printed across the back of a jersey. It is a thin
// curved patch skinned to the same bones as the cloth beneath it, so it bends
// with the player. The section table mirrors the torso loft in
// scripts/hockey_gear.py: change them together.
// ============================================================================

import * as THREE from 'three';

export interface JerseyNumber {
  mesh: THREE.SkinnedMesh;
  dispose(): void;
}

/** [height, half-width, half-depth] of the torso, in metres. */
const TORSO: readonly (readonly [number, number, number])[] = [
  [1.073, 0.212, 0.158],
  [1.193, 0.226, 0.164],
  [1.301, 0.246, 0.172],
  [1.381, 0.256, 0.172],
  [1.435, 0.24, 0.158],
];
const SECTION_POWER = 2.5;
const LIFT = 0.007;
const COLUMNS = 12;
const ROWS = 10;
const BOTTOM = 1.1;
const TOP = 1.425;
const HALF_WIDTH = 0.165;

function torsoAt(y: number): [number, number] {
  for (let i = 0; i < TORSO.length - 1; i++) {
    const [a, b] = [TORSO[i], TORSO[i + 1]];
    if (y <= b[0]) {
      const t = Math.max(0, (y - a[0]) / (b[0] - a[0]));
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
  }
  const last = TORSO[TORSO.length - 1];
  return [last[1], last[2]];
}

/** Dark ink on a light jersey, white on everything else. */
export function numberInk(jersey: string): { fill: string; outline: string } {
  const { r, g, b } = new THREE.Color(jersey).convertLinearToSRGB();
  const light = 0.299 * r + 0.587 * g + 0.114 * b > 0.68;
  return light ? { fill: '#0b1a2a', outline: '#ffffff' } : { fill: '#ffffff', outline: 'rgba(4, 12, 22, 0.85)' };
}

function printTexture(number: string, name: string | undefined, jersey: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const ink = numberInk(jersey);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = ink.fill;
    ctx.strokeStyle = ink.outline;
    if (name) {
      ctx.font = '800 38px system-ui, "Segoe UI", Arial, sans-serif';
      ctx.fillText(name.toUpperCase(), 128, 30, 236);
    }
    ctx.font = '900 186px "Arial Narrow", system-ui, "Segoe UI", Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeText(number, 128, 156, 226);
    ctx.fillText(number, 128, 156, 226);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createJerseyNumber(
  root: THREE.Object3D,
  options: { number: string; name?: string; jersey: string; kind: 'skater' | 'goalie' }
): JerseyNumber | null {
  let body: THREE.SkinnedMesh | null = null;
  root.traverse(node => {
    if (!body && node instanceof THREE.SkinnedMesh) body = node;
  });
  const source = body as THREE.SkinnedMesh | null;
  if (!source) return null;
  const boneIndex = (name: string) => source.skeleton.bones.findIndex(bone => bone.name === name);
  const [spine, chest] = [boneIndex('spine'), boneIndex('chest')];
  if (spine < 0 || chest < 0) return null;

  const [wide, deep] = options.kind === 'goalie' ? [1.13, 1.22] : [1, 1];
  const position: number[] = [];
  const uv: number[] = [];
  const skinIndex: number[] = [];
  const skinWeight: number[] = [];
  const index: number[] = [];
  for (let row = 0; row <= ROWS; row++) {
    const y = BOTTOM + ((TOP - BOTTOM) * row) / ROWS;
    const [halfWidth, halfDepth] = torsoAt(y);
    const t = Math.min(1, Math.max(0, (y - 1.12) / 0.22));
    const blend = t * t * (3 - 2 * t);
    for (let column = 0; column <= COLUMNS; column++) {
      const across = (column / COLUMNS) * 2 - 1;
      const x = across * HALF_WIDTH * wide;
      const depth = halfDepth * deep * (1 - Math.abs(x / (halfWidth * wide)) ** SECTION_POWER) ** (1 / SECTION_POWER);
      position.push(x, y, -(depth + LIFT));
      // Seen from behind, the player's right hand (-x) is on the viewer's right.
      uv.push(1 - column / COLUMNS, row / ROWS);
      skinIndex.push(spine, chest, 0, 0);
      skinWeight.push(1 - blend, blend, 0, 0);
      if (row < ROWS && column < COLUMNS) {
        const a = row * (COLUMNS + 1) + column;
        const b = a + COLUMNS + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  const texture = printTexture(options.number, options.name, options.jersey);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'jersey-number';
  mesh.frustumCulled = false;
  source.parent?.add(mesh);
  mesh.position.copy(source.position);
  mesh.quaternion.copy(source.quaternion);
  mesh.scale.copy(source.scale);
  mesh.bind(source.skeleton, source.bindMatrix);

  return {
    mesh,
    dispose() {
      mesh.parent?.remove(mesh);
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
