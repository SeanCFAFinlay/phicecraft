// Saves the arena's own reflection for src/render3d/arena/bakedEnvironment.ts.
// Needs a build (`npm run build`) and a computer with a graphics card.

import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const PORT = 4187;
const OUT = 'public/assets/models/arena_environment.bin';

/** A non-negative number as an unsigned float with 5 exponent bits. */
function packFloat(value, mantissaBits) {
  if (!(value > 0)) return 0;
  const steps = 1 << mantissaBits;
  const exponent = Math.floor(Math.log2(value));
  if (exponent < -14) return Math.min(steps - 1, Math.round(value * 2 ** 14 * steps));
  if (exponent > 15) return (30 << mantissaBits) | (steps - 1);
  // Rounding the mantissa up can carry into the exponent, which is right.
  return Math.min((30 << mantissaBits) | (steps - 1), ((exponent + 15) << mantissaBits) + Math.round((value / 2 ** exponent - 1) * steps));
}

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  // Without the saved file, the arena works its reflection out for real.
  await page.route('**/arena_environment.bin', route => route.abort());
  await page.goto(`http://localhost:${PORT}`, { waitUntil: 'load' });
  await page.getByRole('button', { name: /3D/ }).first().click();
  await page.waitForFunction(() => window.__phicecraftBoard3d?.actorsBuilt, null, { timeout: 60_000 });
  const { width, height, pixels, full } = await page.evaluate(() => {
    const { renderer, scene } = window.__BOARD3D__;
    const gl = renderer.getContext();
    const { width, height } = scene.environment.image;
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, renderer.properties.get(scene.environment).__webglTexture, 0);
    const out = new Float32Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, out);
    return { width, height, pixels: [...out], full: renderer.shadowMap.enabled };
  });
  if (!full) throw new Error('This browser chose a lighter 3D quality; bake on a computer with a graphics card.');

  const bytes = new ArrayBuffer(4 + width * height * 4);
  new Uint16Array(bytes, 0, 2).set([width, height]);
  const packed = new Uint32Array(bytes, 4);
  for (let i = 0; i < packed.length; i++) {
    const [r, g, b] = [pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]];
    packed[i] = (packFloat(r, 6) | (packFloat(g, 6) << 11) | (packFloat(b, 5) << 22)) >>> 0;
  }
  if (!packed.some(value => value > 0)) throw new Error('The reflection came out black; nothing was saved.');
  const file = gzipSync(Buffer.from(bytes), { level: 9 });
  await writeFile(OUT, file);
  console.log(`${OUT}: ${width}x${height}, ${(file.length / 1024).toFixed(0)} KiB`);
} finally {
  await browser.close();
  server.kill();
}
