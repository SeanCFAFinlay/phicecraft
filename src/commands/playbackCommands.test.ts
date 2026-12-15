import { describe, it, expect, beforeEach } from 'vitest';
import { createTestHarness, toasted, type TestHarness } from '@/test/commandHost';
import { buildDrill, buildPlayer, buildRoute } from '@/test/builders';

describe('playbackCommands loop controls', () => {
  let harness: TestHarness;

  beforeEach(() => {
    harness = createTestHarness();
    harness.loadDrill(
      buildDrill({
        players: [
          buildPlayer({ id: 'a', number: '11', hasPuck: true, x: 200, y: 200 }),
          buildPlayer({ id: 'b', number: '13', x: 400, y: 200 }),
        ],
        skatePaths: [
          buildRoute({
            id: 'r1',
            ownerId: 'a',
            points: [
              { x: 200, y: 200 },
              { x: 350, y: 220 },
            ],
          }),
        ],
      })
    );
  });

  it('toggles continuous loop playback on and off cleanly', () => {
    expect(harness.getState().playback.loop).toBe(false);

    harness.commands.togglePlaybackLoop();
    expect(harness.getState().playback.loop).toBe(true);
    expect(toasted(harness, 'Loop on')).toBe(true);

    harness.commands.togglePlaybackLoop();
    expect(harness.getState().playback.loop).toBe(false);
    expect(toasted(harness, 'Loop off')).toBe(true);
  });

  it('sets loop explicitly and configures between-rep pause clamped to safe bounds', () => {
    harness.commands.setPlaybackLoop(true);
    expect(harness.getState().playback.loop).toBe(true);

    harness.commands.setPlaybackLoopPause(0);
    expect(harness.getState().playback.loopPauseMs).toBe(0);
    expect(toasted(harness, 'Seamless (0s)')).toBe(true);

    harness.commands.setPlaybackLoopPause(1200);
    expect(harness.getState().playback.loopPauseMs).toBe(1200);
    expect(toasted(harness, '1.2s beat')).toBe(true);

    harness.commands.setPlaybackLoopPause(9999);
    expect(harness.getState().playback.loopPauseMs).toBe(3000);

    harness.commands.setPlaybackLoop(false);
    expect(harness.getState().playback.loop).toBe(false);
  });

  it('preserves loop settings across resetPlayback and auto-enables loop for loop-policy drills', () => {
    harness.commands.setPlaybackLoop(true);
    harness.commands.setPlaybackLoopPause(1200);
    harness.commands.resetPlayback();
    expect(harness.getState().playback.loop).toBe(true);
    expect(harness.getState().playback.loopPauseMs).toBe(1200);

    // Loading a drill whose finishPolicy is 'loop' turns continuous loop on automatically.
    harness.loadDrill(
      buildDrill({
        settings: {
          assistance: 'standard',
          recovery: 'nearest-teammate',
          timeLimitSeconds: 6,
          reducedEffects: false,
          finishPolicy: 'loop',
        },
      })
    );
    expect(harness.getState().playback.loop).toBe(true);
  });
});
