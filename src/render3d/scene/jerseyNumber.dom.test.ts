import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createJerseyNumber, numberInk } from './jerseyNumber';

function riggedBody(boneNames: string[]): THREE.Group {
  const bones = boneNames.map(name => Object.assign(new THREE.Bone(), { name }));
  const body = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  body.bind(new THREE.Skeleton(bones));
  const root = new THREE.Group();
  root.add(...bones, body);
  return root;
}
const OPTIONS = { number: '87', jersey: '#2f80ed', kind: 'skater' } as const;

describe('numberInk', () => {
  it('prints white on team colours and dark ink on a white jersey', () => {
    expect(numberInk('#e63946').fill).toBe('#ffffff');
    expect(numberInk('#2f80ed').fill).toBe('#ffffff');
    expect(numberInk('#ffffff').fill).toBe('#0b1a2a');
  });
});

describe('createJerseyNumber', () => {
  it('sits on the back, reads left to right from behind, and follows the torso bones', () => {
    const root = riggedBody(['hips', 'spine', 'chest']);
    const number = createJerseyNumber(root, OPTIONS)!;
    const { position, uv, skinIndex, skinWeight } = number.mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      expect(position.getZ(i)).toBeLessThan(0);
      // From behind, the viewer's left is +x, and that is where the text starts.
      if (position.getX(i) > 0.01) expect(uv.getX(i)).toBeLessThan(0.5);
      expect([skinIndex.getX(i), skinIndex.getY(i)]).toEqual([1, 2]);
      expect(skinWeight.getX(i) + skinWeight.getY(i)).toBeCloseTo(1, 5);
    }
    number.dispose();
    expect(root.getObjectByName('jersey-number')).toBeUndefined();
  });

  it('returns null for a model without the torso bones', () => {
    expect(createJerseyNumber(riggedBody(['hips']), OPTIONS)).toBeNull();
    expect(createJerseyNumber(new THREE.Group(), OPTIONS)).toBeNull();
  });
});
