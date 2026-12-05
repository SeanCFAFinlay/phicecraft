// ============================================================================
// NUMBER SPRITE
//
// A small jersey-number tag floating above each player, always facing the
// camera. It keeps a steady size ON SCREEN rather than in the world: from the
// tabletop views it stays readable, and from ice level it shrinks instead of
// ballooning over the player's head - and fades out entirely for anyone
// right in front of the camera, whose number is on their back anyway.
//
// It lives on the no-reflect layer so the ice never mirrors a floating label.
// ============================================================================

import * as THREE from 'three';
import type { RenderQuality } from '@/render/quality';

export interface NumberSprite {
  sprite: THREE.Sprite;
  dispose(): void;
}

/** Same value as arena/iceReflection.ts's NO_REFLECT_LAYER (kept local so this module stays leaf-level). */
const NO_REFLECT_LAYER = 1;
/** World height of the tag per metre of camera distance: a constant size on screen. */
const SCREEN_SCALE = 0.021;
const MIN_HEIGHT = 0.16;
const MAX_HEIGHT = 1.0;
/** Fully hidden nearer than this (metres), fully shown past FADE_END. */
const FADE_START = 3.5;
const FADE_END = 8;

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.72;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createNumberSprite(
  number: string,
  palette: { jersey: string },
  quality: RenderQuality = 'high',
  playerName?: string
): NumberSprite {
  if (typeof document === 'undefined') {
    const sprite = new THREE.Sprite();
    sprite.name = 'number-sprite';
    sprite.position.set(0, 2.05, 0);
    return { sprite, dispose() {} };
  }

  const h = quality === 'low' ? 64 : 128;
  const tagW = Math.round(h * 1.62);
  const canvas = document.createElement('canvas');
  canvas.width = playerName ? h * 4 : tagW;
  canvas.height = playerName ? Math.round(h * 1.6) : h;
  const aspect = canvas.width / canvas.height;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const x = (canvas.width - tagW) / 2;
    const pad = h * 0.1;
    const pillW = tagW - pad * 2;
    const pillH = h - pad * 2;
    const radius = pillH * 0.28;
    const stripeW = Math.max(h * 0.24, pillW * 0.2);

    // Broadcast obsidian-glass HUD pill with team-colour left accent bar.
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 14, 0.55)';
    ctx.shadowBlur = h * 0.12;
    ctx.shadowOffsetY = h * 0.04;
    roundedRect(ctx, x + pad, pad, pillW, pillH, radius);
    const bodyGrad = ctx.createLinearGradient(x + pad, pad, x + pad, pad + pillH);
    bodyGrad.addColorStop(0, 'rgba(13, 22, 36, 0.94)');
    bodyGrad.addColorStop(1, 'rgba(6, 11, 20, 0.96)');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // Clipped team accent stripe + top glass specular highlight.
    ctx.save();
    roundedRect(ctx, x + pad, pad, pillW, pillH, radius);
    ctx.clip();
    ctx.fillStyle = palette.jersey;
    ctx.fillRect(x + pad, pad, stripeW, pillH);
    // Subtle inner highlight along top edge for broadcast glass polish.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(x + pad, pad, pillW, pillH * 0.34);
    // Crisp hairline divider between team stripe and number compartment.
    ctx.fillStyle = isLightColor(palette.jersey) ? 'rgba(15, 23, 42, 0.28)' : 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x + pad + stripeW - h * 0.02, pad, h * 0.025, pillH);
    ctx.restore();

    // Micro-border around the glass pill.
    roundedRect(ctx, x + pad, pad, pillW, pillH, radius);
    ctx.lineWidth = Math.max(1.5, h * 0.032);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.stroke();

    // Crisp luminous jersey number, optically centred in the dark compartment.
    const textCenterX = x + pad + stripeW + (pillW - stripeW) * 0.5;
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(h * 0.48)}px "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(number, textCenterX, pad + pillH * 0.53, (pillW - stripeW) * 0.84);

    if (playerName) {
      ctx.font = `700 ${Math.round(h * 0.28)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const label = playerName;
      const width = Math.min(canvas.width * 0.94, ctx.measureText(label).width + h * 0.42);
      const nx = (canvas.width - width) / 2;
      const ny = h * 1.02;
      const nh = h * 0.48;
      roundedRect(ctx, nx, ny, width, nh, nh * 0.36);
      ctx.fillStyle = 'rgba(6, 11, 20, 0.9)';
      ctx.fill();
      ctx.lineWidth = Math.max(1, h * 0.022);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(label, canvas.width / 2, ny + nh * 0.52, canvas.width * 0.9);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'number-sprite';
  sprite.layers.set(NO_REFLECT_LAYER);
  sprite.position.set(0, 2.05, 0);
  // The tag's height is the number tag itself; a name label adds below it.
  const tagHeightShare = playerName ? 1 / 1.6 : 1;
  const baseHeight = 0.5 / tagHeightShare;
  sprite.scale.set(baseHeight * aspect, baseHeight, 1);
  // Anchor at the bottom so it grows upward, away from the helmet.
  sprite.center.set(0.5, 0);

  const worldPos = new THREE.Vector3();
  const cameraPos = new THREE.Vector3();
  sprite.onBeforeRender = (_renderer, _scene, camera) => {
    sprite.getWorldPosition(worldPos);
    camera.getWorldPosition(cameraPos);
    const distance = worldPos.distanceTo(cameraPos);
    const tag = THREE.MathUtils.clamp(distance * SCREEN_SCALE, MIN_HEIGHT, MAX_HEIGHT);
    const height = tag / tagHeightShare;
    sprite.scale.set(height * aspect, height, 1);
    material.opacity = THREE.MathUtils.smoothstep(distance, FADE_START, FADE_END);
    sprite.updateMatrixWorld();
    sprite.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sprite.matrixWorld);
  };

  return {
    sprite,
    dispose() {
      material.dispose();
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
