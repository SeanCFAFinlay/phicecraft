import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ENVIRONMENT_URL, readEnvironment } from './arena/bakedEnvironment';
import { prepareShaders } from './prepareShaders';

function fakeRenderer(options: { parallel: boolean; readyAfter?: number }) {
  let asked = 0;
  let target: unknown = 'screen';
  const compiledInto: unknown[] = [];
  const program = { isReady: () => ++asked > (options.readyAfter ?? 0) };
  const renderer = {
    extensions: { has: () => options.parallel },
    getRenderTarget: () => target,
    setRenderTarget: (next: unknown) => (target = next),
    compile: vi.fn(() => {
      compiledInto.push(target);
      return new Set([new THREE.MeshBasicMaterial()]);
    }),
    properties: { get: () => ({ programs: new Map([['a', program]]) }) },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, compile: renderer.compile, compiledInto, target: () => target };
}

const scene = new THREE.Scene();
const camera = new THREE.Camera();
const objects = [new THREE.Group(), new THREE.Group()];
const never = () => false;

describe('preparing shaders', () => {
  it('prepares for the target that will be drawn into, then puts the old one back', async () => {
    const fake = fakeRenderer({ parallel: true });
    const target = new THREE.WebGLRenderTarget(1, 1);
    await prepareShaders(fake.renderer, objects, camera, scene, target, never);
    expect(fake.compiledInto).toEqual([target, target]);
    expect(fake.target()).toBe('screen');
  });

  it('waits until every program is ready', async () => {
    const fake = fakeRenderer({ parallel: true, readyAfter: 3 });
    let done = false;
    const preparing = prepareShaders(fake.renderer, objects, camera, scene, null, never).then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    await preparing;
    expect(done).toBe(true);
  });

  it('stops when nobody is waiting, and leaves it to the first frame where it cannot help', async () => {
    const stopped = fakeRenderer({ parallel: true });
    await prepareShaders(stopped.renderer, objects, camera, scene, null, () => true);
    expect(stopped.compile).not.toHaveBeenCalled();

    const old = fakeRenderer({ parallel: false });
    await prepareShaders(old.renderer, objects, camera, scene, null, never);
    expect(old.compile).not.toHaveBeenCalled();
  });
});

describe('the saved arena reflection', () => {
  it('ships in the shape the renderer expects, and is not black', () => {
    const file = gunzipSync(readFileSync(`public${ENVIRONMENT_URL}`));
    const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
    const texture = readEnvironment(bytes);
    expect(texture?.image).toMatchObject({ width: 384, height: 512 });
    expect((texture?.image as unknown as { data: Uint32Array }).data.some(value => value > 0)).toBe(true);
  });

  it('refuses a damaged file, so the arena works it out instead', () => {
    expect(readEnvironment(new ArrayBuffer(4))).toBeNull();
    expect(readEnvironment(new ArrayBuffer(400))).toBeNull();
  });
});
