import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PlaybackController } from './PlaybackController';
import { PlaybackStore } from './PlaybackStore';
import { buildDrill, buildPlayer, buildRoute } from '@/test/builders';

function createRafDriver() {
  let nextId = 1;
  const callbacks = new Map<number, FrameRequestCallback>();

  const raf = vi.fn((cb: FrameRequestCallback) => {
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  });
  const caf = vi.fn((id: number) => {
    callbacks.delete(id);
  });

  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', caf);

  return {
    tick(timestamp: number) {
      const pending = [...callbacks.entries()];
      callbacks.clear();
      for (const [, cb] of pending) cb(timestamp);
    },
    pendingCount: () => callbacks.size,
  };
}

function drillOfSeconds(seconds = 4) {
  return buildDrill({
    players: [
      buildPlayer({ id: 'a', number: '11', hasPuck: true, x: 100, y: 200 }),
      buildPlayer({ id: 'b', number: '13', x: 300, y: 200 }),
    ],
    skatePaths: [
      buildRoute({
        id: 'route-a',
        ownerId: 'a',
        points: [
          { x: 100, y: 200 },
          { x: 250, y: 200 },
          { x: 400, y: 220 },
        ],
      }),
    ],
    settings: {
      assistance: 'standard',
      recovery: 'nearest-teammate',
      timeLimitSeconds: seconds,
      reducedEffects: false,
    },
  });
}

describe('PlaybackController looping & timing', () => {
  let store: PlaybackStore;
  let raf: ReturnType<typeof createRafDriver>;

  beforeEach(() => {
    store = new PlaybackStore();
    store.setDrill(drillOfSeconds(4));
    raf = createRafDriver();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('plays once and fires onComplete when loop is off', () => {
    const onComplete = vi.fn();
    const onLoopComplete = vi.fn();
    const controller = new PlaybackController(store, { onComplete, onLoopComplete });

    controller.start(1, { loop: false });
    raf.tick(1000); // t=0
    expect(store.getFrame().progress).toBe(0);

    raf.tick(3000); // 2s / 4s = 0.5
    expect(store.getFrame().progress).toBeCloseTo(0.5, 4);

    raf.tick(5000); // 4s / 4s = 1.0
    expect(store.getFrame().progress).toBe(1);
    expect(controller.isRunning).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onLoopComplete).not.toHaveBeenCalled();
  });

  it('loops seamlessly across multiple reps with loopPauseMs = 0 and clears ghost trails on wrap', () => {
    const onComplete = vi.fn();
    const onLoopComplete = vi.fn();
    const controller = new PlaybackController(store, { onComplete, onLoopComplete });

    controller.start(1, { loop: true, loopPauseMs: 0 });
    raf.tick(0);
    raf.tick(2000); // progress 0.5
    expect(store.trails.read('a').length).toBeGreaterThan(0);

    // Finish rep 1 -> wraps immediately to 0 for rep 2
    raf.tick(4000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onLoopComplete).toHaveBeenCalledWith(1);
    expect(controller.isRunning).toBe(true);
    expect(store.getFrame().progress).toBe(0);
    expect(store.getSnapshot().loopCount).toBe(2);
    // Trails were wiped clean at the wrap boundary (only the fresh t=0 point).
    expect(store.trails.read('a').length).toBeLessThanOrEqual(1);

    // Advance rep 2 and wrap into rep 3
    raf.tick(6000);
    expect(store.getFrame().progress).toBeCloseTo(0.5, 4);
    raf.tick(8000);
    expect(onLoopComplete).toHaveBeenCalledWith(2);
    expect(store.getSnapshot().loopCount).toBe(3);
    expect(store.getFrame().progress).toBe(0);

    controller.stop();
    expect(controller.isRunning).toBe(false);
  });

  it('holds cleanly on the final frame for loopPauseMs before wrapping to the next rep', () => {
    const onComplete = vi.fn();
    const onLoopComplete = vi.fn();
    const controller = new PlaybackController(store, { onComplete, onLoopComplete });

    controller.start(1, { loop: true, loopPauseMs: 500 });
    raf.tick(1000);
    raf.tick(5000); // reaches progress = 1.0, enters 500ms hold until 5500

    expect(store.getFrame().progress).toBe(1);
    expect(onLoopComplete).toHaveBeenCalledWith(1);
    expect(store.getSnapshot().loopCount).toBe(1);
    expect(controller.isRunning).toBe(true);

    // Mid-hold at 5300ms: still cleanly holding at 1.0
    raf.tick(5300);
    expect(store.getFrame().progress).toBe(1);
    expect(store.getSnapshot().loopCount).toBe(1);

    // At 5500ms: wraps cleanly to rep 2 at progress = 0
    raf.tick(5500);
    expect(store.getFrame().progress).toBe(0);
    expect(store.getSnapshot().loopCount).toBe(2);

    // Resumes smoothly at 1x from 5500ms
    raf.tick(7500);
    expect(store.getFrame().progress).toBeCloseTo(0.5, 4);
  });

  it('honors toggling loop off mid-hold and mid-run without glitching', () => {
    const onComplete = vi.fn();
    const controller = new PlaybackController(store, { onComplete });

    controller.start(1, { loop: true, loopPauseMs: 600 });
    raf.tick(0);
    raf.tick(4000); // enters hold at 1.0
    controller.setLoop(false);
    raf.tick(4200); // exits cleanly instead of restarting

    expect(controller.isRunning).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('cancels an active end-of-rep hold if the coach manually scrubs', () => {
    const onComplete = vi.fn();
    const controller = new PlaybackController(store, { onComplete });

    controller.start(1, { loop: true, loopPauseMs: 1200 });
    raf.tick(0);
    raf.tick(4000); // holding at 1.0 until 5200

    // Manual scrub back to 25%
    store.seek(0.25);
    raf.tick(4100);
    expect(store.getFrame().progress).toBeCloseTo(0.25, 3);
    raf.tick(5100); // +1s on 4s drill = 0.50
    expect(store.getFrame().progress).toBeCloseTo(0.5, 3);
  });

  it('updates speed and loopPause mid-run without jumping the playhead', () => {
    const onComplete = vi.fn();
    const controller = new PlaybackController(store, { onComplete });

    controller.start(1, { loop: true, loopPauseMs: 500 });
    raf.tick(0);
    raf.tick(2000); // 0.5
    controller.setSpeed(2);
    controller.setLoopPause(0);
    raf.tick(2500); // re-seeds at 0.5
    expect(store.getFrame().progress).toBeCloseTo(0.5, 3);
    raf.tick(3500); // +1s at 2x = +0.5 -> hits 1.0 and wraps immediately with 0ms pause
    expect(store.getFrame().progress).toBe(0);
    expect(store.getSnapshot().loopCount).toBe(2);
  });
});
