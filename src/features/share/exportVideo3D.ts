// ============================================================================
// 3D BROADCAST VIDEO EXPORT
//
// Captures the live Three.js Board3D WebGL canvas at 30 fps while stepping the
// drill through playback, compositing a Broadcast Dark Pro title header and
// live step-by-step caption banner onto a crisp 1280x720 MediaRecorder video.
// ============================================================================

import type { Drill } from '@/core/types';
import type { PlaybackStore } from '@/playback/PlaybackStore';
import { compileDrill } from '@/sim/compileDrill';
import { buildDrillStory, stepAt } from '@/features/coaching/drillStory';
import {
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  pickVideoFormat,
  wrapText,
  type VideoResult,
} from './exportVideo';

const FPS = 30;
const HEADER = 52;
const CAPTION = 104;
const INTRO_SECONDS = 0.8;
const OUTRO_SECONDS = 1.1;

interface Board3DDebugHandle {
  renderer?: { domElement?: HTMLCanvasElement };
  renderNow?: () => void;
}

function getLiveBoard3D(): Board3DDebugHandle | null {
  if (typeof window === 'undefined') return null;
  const handle = (window as unknown as { __BOARD3D__?: Board3DDebugHandle }).__BOARD3D__;
  return handle?.renderer?.domElement ? handle : null;
}

function safeFilename(title: string, ext: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${slug || 'hockey-play'}-3d.${ext}`;
}

export function isBoard3DReadyForVideo(): boolean {
  return getLiveBoard3D() !== null;
}

export async function recordBoard3DVideo(
  drill: Drill,
  playback: PlaybackStore,
  options: { speed?: number; onProgress?: (fraction: number) => void; signal?: AbortSignal } = {}
): Promise<VideoResult | null> {
  const format = pickVideoFormat();
  const handle = getLiveBoard3D();
  const sourceCanvas = handle?.renderer?.domElement;
  if (!format || !sourceCanvas) return null;

  const canvas = document.createElement('canvas');
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const compiled = compileDrill(drill);
  const drillDuration = Math.max(1.5, compiled.durationSeconds);
  const speed = Math.max(0.25, Math.min(2, options.speed ?? 1));
  const playDuration = drillDuration / speed;
  const totalDuration = INTRO_SECONDS + playDuration + OUTRO_SECONDS;
  const story = buildDrillStory(drill);

  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, {
    mimeType: format.mime,
    videoBitsPerSecond: 4_200_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = event => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const stopped = new Promise<Blob | null>(resolve => {
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      resolve(chunks.length > 0 ? new Blob(chunks, { type: format.mime }) : null);
    };
    recorder.onerror = () => {
      stream.getTracks().forEach(t => t.stop());
      resolve(null);
    };
  });

  const previousProgress = playback.getFrame().progress;
  recorder.start(250);

  const stageHeight = VIDEO_HEIGHT - HEADER - CAPTION;
  const startedAt = performance.now();

  try {
    let finished = false;
    while (!finished) {
      if (options.signal?.aborted) {
        recorder.stop();
        return null;
      }

      const elapsed = (performance.now() - startedAt) / 1000;
      const clamped = Math.min(totalDuration, elapsed);
      const drillSeconds =
        clamped <= INTRO_SECONDS
          ? 0
          : clamped >= INTRO_SECONDS + playDuration
            ? drillDuration
            : ((clamped - INTRO_SECONDS) / playDuration) * drillDuration;
      const progress = Math.max(0, Math.min(1, drillSeconds / drillDuration));

      playback.seek(progress);
      handle.renderNow?.();

      // Background
      ctx.fillStyle = '#060b12';
      ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);

      // Draw 3D broadcast viewport aspect-fitted into stage
      const srcW = sourceCanvas.width || 1280;
      const srcH = sourceCanvas.height || 720;
      const scale = Math.min(VIDEO_WIDTH / srcW, stageHeight / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (VIDEO_WIDTH - drawW) / 2;
      const dy = HEADER + (stageHeight - drawH) / 2;
      ctx.drawImage(sourceCanvas, dx, dy, drawW, drawH);

      // Broadcast Top Bar
      ctx.fillStyle = 'rgba(6, 11, 18, 0.96)';
      ctx.fillRect(0, 0, VIDEO_WIDTH, HEADER);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(0, HEADER - 1, VIDEO_WIDTH, 1);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('PHORMATION · 3D BROADCAST', 24, HEADER / 2);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(drill.name || 'Hockey Play', VIDEO_WIDTH - 24, HEADER / 2, VIDEO_WIDTH * 0.55);

      // Broadcast Bottom Caption Bar
      const capY = VIDEO_HEIGHT - CAPTION;
      ctx.fillStyle = 'rgba(6, 11, 18, 0.96)';
      ctx.fillRect(0, capY, VIDEO_WIDTH, CAPTION);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillRect(0, capY, VIDEO_WIDTH, 1);

      // Progress stripe
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(0, capY, VIDEO_WIDTH, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, capY, VIDEO_WIDTH * progress, 3);

      const step = stepAt(story, drillSeconds);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      if (step) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(`STEP ${step.number} OF ${story.steps.length} · ${drillSeconds.toFixed(1)}s`, 24, capY + 14);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(step.title, 24, capY + 34, VIDEO_WIDTH - 48);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
        const lines = wrapText(text => ctx.measureText(text).width, step.detail, VIDEO_WIDTH - 48, 1);
        if (lines[0]) ctx.fillText(lines[0], 24, capY + 66);
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(story.overview || drill.name || 'Hockey Play', 24, capY + 34, VIDEO_WIDTH - 48);
      }

      options.onProgress?.(Math.min(1, clamped / totalDuration));
      if (clamped >= totalDuration) {
        finished = true;
        break;
      }

      await new Promise(resolve => requestAnimationFrame(resolve));
    }

    recorder.stop();
    const blob = await stopped;
    if (!blob) return null;
    return {
      blob,
      filename: safeFilename(drill.name || 'hockey-play', format.ext),
      mime: format.mime,
    };
  } finally {
    playback.seek(previousProgress);
    handle.renderNow?.();
  }
}
