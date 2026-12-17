// ============================================================================
// POST-PROCESSING (high tier only)
//
// Tuned for crisp, broadcast-grade 3D visuals at locked 60fps:
//   - 4x MSAA HalfFloat render target keeps edges razor-sharp without aliasing.
//   - Restrained half-resolution UnrealBloomPass catches only genuinely bright
//     arena lights, scoreboard panels, and ribbon boards.
//   - ACES Filmic OutputPass preserves crisp ice highlights and vivid jerseys.
//
// Deliberately avoids per-frame full-scene GTAO depth/normal prepasses, which
// doubled scene draw cost on laptops and mobile GPUs and caused frame drops.
// Contact shadows, planar ice reflections, PMREM environment maps, and soft
// directional shadows provide rich depth at a fraction of the GPU cost.
// ============================================================================

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export interface PostFx {
  render(): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

export function createPostFx(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): PostFx {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(size.x * 0.5)), Math.max(1, Math.floor(size.y * 0.5))),
    0.26,
    0.42,
    2.0
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  return {
    render() {
      composer.render();
    },
    setSize(width, height) {
      const pr = renderer.getPixelRatio();
      composer.setPixelRatio(pr);
      composer.setSize(width, height);
      bloom.setSize(Math.max(1, Math.floor(width * pr * 0.5)), Math.max(1, Math.floor(height * pr * 0.5)));
    },
    dispose() {
      composer.dispose();
      bloom.dispose();
      target.dispose();
    },
  };
}
