// ============================================================================
// THE ARENA'S REFLECTION, SAVED
//
// Ice, glass and helmets reflect the building around them. Working that out
// means drawing the whole arena six ways and blurring the result, and it comes
// out the same every time - so it is done once by
// `scripts/bake-environment.mjs` and shipped as a file. Opening 3D then skips
// about half the graphics programs it used to need.
//
// Run `npm run bake:environment` after changing how the arena looks.
//
// The file is gzip: width and height as 16-bit numbers, then one packed
// R11G11B10 float colour per pixel, laid out the way three blurs a reflection
// (PMREMGenerator's "CubeUV" atlas).
// ============================================================================

import * as THREE from 'three';

export const ENVIRONMENT_URL = '/assets/models/arena_environment.bin';

let loading: Promise<THREE.Texture | null> | null = null;

async function load(): Promise<THREE.Texture | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  const response = await fetch(ENVIRONMENT_URL);
  if (!response.ok || !response.body) return null;
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return readEnvironment(bytes);
}

export function readEnvironment(bytes: ArrayBuffer): THREE.Texture | null {
  if (bytes.byteLength < 8) return null;
  const [width, height] = new Uint16Array(bytes, 0, 2);
  if (bytes.byteLength !== 4 + width * height * 4) return null;
  const texture = new THREE.DataTexture(
    new Uint32Array(bytes, 4),
    width,
    height,
    THREE.RGBFormat,
    THREE.UnsignedInt101111Type,
    // Three's own layout for a blurred reflection; its types leave it out here.
    THREE.CubeUVReflectionMapping as unknown as THREE.Mapping
  );
  texture.name = 'arena-environment';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The saved reflection, or null where it cannot be had; the arena then works it out itself. */
export function loadEnvironment(): Promise<THREE.Texture | null> {
  loading ??= load()
    .catch(() => null)
    .then(texture => {
      // Offline before it was ever saved: ask again next time.
      if (!texture) loading = null;
      return texture;
    });
  return loading;
}
