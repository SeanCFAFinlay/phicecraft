import { describe, expect, it } from 'vitest';
import type { Drill } from '@/core/types';
import { findOptimalPassTiming, polishDrill } from './drillPolish';
import {
  TACTICAL_STAMPS,
  addDefenderPressure,
  convertToHalfIceStation,
  mirrorDrillWings,
  scaleDrillTempo,
} from './drillVariations';
import { RINK } from '@/core/constants';
import { isInsideRink } from '@/utils/geometry';
import { validateDrillMechanics } from '@/engine/drillValidation';

function makeMessyDrill(): Drill {
  return {
    schemaVersion: 2,
    id: 'messy-1',
    name: 'Messy Drill',
    createdAt: 1,
    updatedAt: 1,
    players: [
      { id: 'p1', team: 'home', number: '11', role: 'C', x: 1020, y: 212, hasPuck: false }, // out of bounds
      { id: 'p2', team: 'home', number: '17', role: 'RW', x: 700, y: 212, hasPuck: false },
      { id: 'p3', team: 'home', number: '9', role: 'LW', x: 702, y: 213, hasPuck: false }, // overlapping p2
    ],
    skatePaths: [
      {
        id: 'r1',
        ownerId: 'p1',
        team: 'home',
        points: [
          { x: 960, y: 212 },
          { x: 820, y: 150 },
        ],
      },
      {
        id: 'r2',
        ownerId: 'p2',
        team: 'home',
        points: [
          { x: 700, y: 212 },
          { x: 850, y: 260 },
        ],
      },
    ],
    events: [
      {
        id: 'e1',
        type: 'pass',
        fromPlayerId: 'p1',
        toPlayerId: 'p2',
        fromPoint: { x: 900, y: 200 },
        toPoint: { x: 700, y: 212 },
        team: 'home',
        at: 0.92,
        arrivalAt: 0.99,
      },
      {
        id: 'e2',
        type: 'shot',
        fromPlayerId: 'p2',
        fromPoint: { x: 700, y: 212 },
        toPoint: { x: RINK.goalLineRightX, y: RINK.centerY },
        targetNet: 'R',
        team: 'home',
        at: 0.98,
        arrivalAt: 1.05,
      },
    ],
  };
}

describe('drillPolish', () => {
  it('clamps off-rink players, separates overlaps, assigns a puck carrier, and syncs events', () => {
    const messy = makeMessyDrill();
    const result = polishDrill(messy);

    expect(result.changeCount).toBeGreaterThan(0);
    expect(result.drill.players.every(p => isInsideRink(p, 10))).toBe(true);
    expect(result.drill.players.some(p => p.hasPuck)).toBe(true);
    const p2 = result.drill.players.find(p => p.id === 'p2')!;
    const p3 = result.drill.players.find(p => p.id === 'p3')!;
    expect(Math.hypot(p2.x - p3.x, p2.y - p3.y)).toBeGreaterThanOrEqual(24);
    expect(result.drill.events[0].at!).toBeLessThan(result.drill.events[1].at!);
    expect(result.drill.events[1].arrivalAt!).toBeLessThanOrEqual(0.99);
  });

  it('finds an optimal stride-synced pass window between moving players', () => {
    const stamp = TACTICAL_STAMPS.find(s => s.id === 'rush-2v1')!.build();
    const lw = stamp.players.find(p => p.number === '9')!;
    const rw = stamp.players.find(p => p.number === '17')!;
    const timing = findOptimalPassTiming(stamp, lw.id, rw.id, 0.2);

    expect(timing.at).toBeGreaterThanOrEqual(0.2);
    expect(timing.arrivalAt).toBeGreaterThan(timing.at);
    expect(timing.arrivalAt).toBeLessThanOrEqual(0.96);
  });
});

describe('drillVariations & tactical stamps', () => {
  it('builds all 6 animated tactical stamps with valid playback', () => {
    expect(TACTICAL_STAMPS).toHaveLength(6);
    for (const stamp of TACTICAL_STAMPS) {
      const drill = stamp.build();
      expect(drill.players.length).toBeGreaterThanOrEqual(3);
      expect(drill.skatePaths.length).toBeGreaterThanOrEqual(1);
      expect(drill.events.length).toBeGreaterThanOrEqual(1);
      const errors = validateDrillMechanics(drill).filter(i => i.severity === 'error');
      expect(errors).toEqual([]);
    }
  });

  it('mirrors wings cleanly across Y while keeping X positions intact', () => {
    const drill = TACTICAL_STAMPS[0].build();
    const mirrored = mirrorDrillWings(drill);
    expect(mirrored.players[0].x).toBe(drill.players[0].x);
    expect(mirrored.players[0].y).toBeCloseTo(RINK.height - drill.players[0].y, 1);
  });

  it('adds an active defender with a skating route', () => {
    const drill = TACTICAL_STAMPS[1].build();
    const { drill: next, addedNumber } = addDefenderPressure(drill);
    expect(next.players.length).toBe(drill.players.length + 1);
    expect(next.skatePaths.length).toBe(drill.skatePaths.length + 1);
    expect(addedNumber).toBeTruthy();
  });

  it('converts a full-ice drill to a half-ice station with dividers', () => {
    const drill = TACTICAL_STAMPS[0].build();
    const half = convertToHalfIceStation(drill);
    expect(half.players.every(p => p.x >= 500)).toBe(true);
    expect((half.equipment ?? []).some(e => e.kind === 'barrier')).toBe(true);
  });

  it('scales drill tempo and adds age-group coaching cue', () => {
    const drill = TACTICAL_STAMPS[1].build();
    const u9 = scaleDrillTempo(drill, 'u9');
    const u18 = scaleDrillTempo(drill, 'u18');
    expect(u9.settings?.pace).toBe('u9');
    expect(u18.settings?.pace).toBe('u18');
    expect(u9.settings!.timeLimitSeconds).toBeGreaterThan(u18.settings!.timeLimitSeconds);
    expect(u9.settings?.coaching?.cues).toContain('U9 ADM');
  });
});
