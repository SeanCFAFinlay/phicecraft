// ============================================================================
// PREPARING SHADERS WITHOUT STOPPING THE APP
//
// Every kind of surface in the arena needs a small program built for the
// graphics chip. Left to the first frame, the browser stops everything until
// they are all built - seconds, on a tablet. Modern browsers will build them
// in parallel instead, if asked before anything needs them.
//
// `target` matters: three builds a different program for drawing into a
// texture than for drawing to the screen, so preparing for the wrong one is
// work thrown away and then done again, on the spot.
// ============================================================================

import * as THREE from 'three';

interface BuiltProgram {
  isReady?: () => boolean;
}

/** Give up waiting after this long and let the first frame finish the job. */
const PATIENCE_MS = 15_000;

export function canPrepareShaders(renderer: THREE.WebGLRenderer): boolean {
  return renderer.extensions.has('KHR_parallel_shader_compile');
}

/**
 * Build every program `objects` need, resolving once they are ready to draw
 * with or `cancelled` says nobody is waiting any more. Asking takes time too,
 * so it is done one object at a time, letting taps through in between.
 *
 * Not `renderer.compileAsync`: its internal poll throws, uncaught, if a
 * material it is waiting on is disposed - which any edit to the drill does.
 */
export async function prepareShaders(
  renderer: THREE.WebGLRenderer,
  objects: THREE.Object3D[],
  camera: THREE.Camera,
  scene: THREE.Scene,
  target: THREE.WebGLRenderTarget | null,
  cancelled: () => boolean
): Promise<void> {
  // Without the extension there is no asking whether a program is ready
  // without waiting for it, which is no better than the first frame doing so.
  if (!canPrepareShaders(renderer)) return;
  const materials = new Set<THREE.Material>();
  for (const [index, object] of objects.entries()) {
    if (index > 0) await new Promise(resolve => setTimeout(resolve));
    if (cancelled()) return;
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      for (const material of renderer.compile(object, camera, scene)) materials.add(material);
    } catch {
      return; // the first frame builds them instead
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  const deadline = performance.now() + PATIENCE_MS;
  while (!cancelled() && performance.now() < deadline) {
    const waiting = [...materials].some(material => {
      const { programs } = renderer.properties.get(material) as { programs?: Map<string, BuiltProgram> };
      return [...(programs?.values() ?? [])].some(program => program.isReady && !program.isReady());
    });
    if (!waiting) return;
    await new Promise(resolve => setTimeout(resolve, 16));
  }
}
