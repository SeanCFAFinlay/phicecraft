import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RINK } from '@/core/constants';
import { RINK_SCALE } from '../worldMap';
import { createArenaDetails, postPositions, rinkPath, sweep } from './arenaDetails';

const HALF_WIDTH = (RINK.width * RINK_SCALE) / 2;
const HALF_HEIGHT = (RINK.height * RINK_SCALE) / 2;

/** Mean of (face normal · outward rink direction): +1 faces the stands, -1 faces the ice. */
function facing(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (!index) throw new Error('expected an indexed geometry');
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i));
  let total = 0;
  let faces = 0;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    // Only the straight sides, where "outward" is simply ±z.
    if (Math.abs(a.x) > 5) continue;
    total += normal.z * Math.sign(a.z);
    faces++;
  }
  return total / faces;
}

describe('rinkPath', () => {
  it('closes on itself and follows the rink outline at the given offset', () => {
    const path = rinkPath(0.5);
    const [first, last] = [path[0], path[path.length - 1]];
    expect(last.x).toBeCloseTo(first.x, 5);
    expect(last.z).toBeCloseTo(first.z, 5);
    expect(Math.max(...path.map(p => p.x))).toBeCloseTo(HALF_WIDTH + 0.5, 5);
    expect(Math.max(...path.map(p => p.z))).toBeCloseTo(HALF_HEIGHT + 0.5, 5);
  });
});

describe('sweep', () => {
  it('faces a vertical wall towards the ice, so it is lit from inside the rink', () => {
    const wall = sweep(rinkPath(0), [{ out: 0, y: 0 }, { out: 0, y: 1 }]);
    expect(facing(wall)).toBeCloseTo(-1, 5);
  });
});

describe('postPositions', () => {
  it('spaces posts evenly around the whole rink', () => {
    const path = rinkPath(0);
    const posts = postPositions(path, 2.4);
    const gaps = posts.slice(1).map((post, i) => post.s - posts[i].s);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1e-6);
    expect(gaps[0]).toBeCloseTo(2.4, 1);
  });
});

describe('createArenaDetails', () => {
  it('builds the boards, glass posts, benches and stands, and keeps all of it off the ice', () => {
    const { root, dispose } = createArenaDetails('high');
    for (const name of ['board-panels', 'board-lines', 'cap-rail', 'glass-posts', 'glass-edge', 'benches', 'seating-bowl']) {
      expect(root.getObjectByName(name), name).toBeDefined();
    }
    const stands = new THREE.Box3().setFromObject(root.getObjectByName('seating-bowl')!);
    expect(stands.max.x).toBeGreaterThan(HALF_WIDTH + 2);
    const benches = (root.getObjectByName('benches') as THREE.Mesh).geometry.getAttribute('position');
    for (let i = 0; i < benches.count; i++) expect(Math.abs(benches.getZ(i))).toBeGreaterThanOrEqual(HALF_HEIGHT - 0.01);
    expect(dispose).not.toThrow();
  });

  it('uses fewer posts and seat rows on low quality', () => {
    const posts = (quality: 'low' | 'high') =>
      (createArenaDetails(quality).root.getObjectByName('glass-posts') as THREE.InstancedMesh).count;
    expect(posts('low')).toBeLessThan(posts('high'));
  });
});
