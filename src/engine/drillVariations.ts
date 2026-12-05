// ============================================================================
// DRILL VARIATIONS & ANIMATED TACTICAL STAMPS
//
// Instant one-click transformations for any drill on the rink:
//   - Mirror wings (top <-> bottom) or flip ends (left <-> right)
//   - Add active defender pressure in the primary passing/shooting lane
//   - Convert a full-ice drill into a half-ice station with blue/red dividers
//   - Scale tempo & cues for U9 / U13 / U18 age groups
//
// Plus composable ANIMATED TACTICAL STAMPS — real hockey patterns with players,
// curved skate routes, synchronized passes/shots, and equipment.
// ============================================================================

import type { Drill, EquipmentItem, PlaybackPace, Player, Point, SkatePath, Team } from '@/core/types';
import { RINK, PLAYER_RADIUS } from '@/core/constants';
import { constrainToRink, distance } from '@/utils/geometry';
import { generateId } from '@/utils/id';
import { nextPlayerNumber } from '@/engine/drill';
import { polishDrill } from './drillPolish';
import {
  RINK_LANDMARKS as L,
  coneLine,
  gear,
  goalie,
  pass,
  route,
  shot,
  skater,
  template,
} from '@/data/templates/builder';
import { projectToV2 } from '@/domain/v3/projectToV2';

const MARGIN = PLAYER_RADIUS + 6;

function flipPointY(p: Point): Point {
  return { x: p.x, y: Number((RINK.height - p.y).toFixed(1)) };
}

/**
 * Vertically mirrors the drill (left wing <-> right wing) while keeping
 * left/right attacking direction intact.
 */
export function mirrorDrillWings(drill: Drill): Drill {
  return {
    ...drill,
    updatedAt: Date.now(),
    initialPuck: drill.initialPuck ? flipPointY(drill.initialPuck) : undefined,
    players: drill.players.map(p => ({ ...p, y: Number((RINK.height - p.y).toFixed(1)) })),
    coaches: drill.coaches?.map(c => ({ ...c, y: Number((RINK.height - c.y).toFixed(1)) })),
    equipment: drill.equipment?.map(eq => ({
      ...eq,
      position: flipPointY(eq.position),
      rotation: eq.rotation !== undefined ? -eq.rotation : undefined,
    })),
    skatePaths: drill.skatePaths.map(path => ({
      ...path,
      points: path.points.map(flipPointY),
      legs: path.legs?.map(leg => ({ ...leg, points: leg.points.map(flipPointY) })),
    })),
    events: drill.events.map(ev => ({
      ...ev,
      fromPoint: flipPointY(ev.fromPoint),
      toPoint: flipPointY(ev.toPoint),
      waypoints: ev.waypoints?.map(flipPointY),
    })),
  };
}

/**
 * Intelligently inserts an active defending skater who angles into the primary
 * passing or shooting lane without overlapping existing actors.
 */
export function addDefenderPressure(drill: Drill): { drill: Drill; addedNumber: string } {
  const attackingTeam: Team =
    drill.players.find(p => p.hasPuck)?.team ??
    drill.events[0]?.team ??
    'home';
  const defendingTeam: Team = attackingTeam === 'home' ? 'away' : 'home';
  const number = nextPlayerNumber(drill.players, defendingTeam);
  const id = generateId();

  // Locate the focal offensive corridor from the first pass/shot or first attacker's route.
  let focus: Point = { x: 690, y: RINK.centerY };
  const primaryEvent = drill.events.find(e => e.type === 'pass' || e.type === 'shot');
  if (primaryEvent) {
    focus = {
      x: (primaryEvent.fromPoint.x + primaryEvent.toPoint.x) * 0.5,
      y: (primaryEvent.fromPoint.y + primaryEvent.toPoint.y) * 0.5,
    };
  } else {
    const firstAttackerRoute = drill.skatePaths.find(r => r.team === attackingTeam && r.points.length >= 2);
    if (firstAttackerRoute) {
      const mid = firstAttackerRoute.points[Math.floor(firstAttackerRoute.points.length / 2)];
      focus = { ...mid };
    }
  }

  // Start slightly on the defensive side of the focal lane, nudged clear of existing players.
  const defendNetX = defendingTeam === 'away' ? RINK.goalLineRightX : RINK.goalLineLeftX;
  const dirToNet = Math.sign(defendNetX - focus.x) || 1;
  let start = constrainToRink(
    {
      x: focus.x + dirToNet * 58,
      y: focus.y + (focus.y > RINK.centerY ? -42 : 42),
    },
    MARGIN
  );

  for (let tries = 0; tries < 6; tries++) {
    const tooClose = drill.players.some(p => distance(p, start) < PLAYER_RADIUS * 2.6);
    if (!tooClose) break;
    start = constrainToRink({ x: start.x + dirToNet * 22, y: start.y + (tries % 2 === 0 ? 28 : -28) }, MARGIN);
  }

  const end = constrainToRink(
    {
      x: focus.x + dirToNet * 18,
      y: focus.y + (focus.y > RINK.centerY ? -10 : 10),
    },
    MARGIN
  );

  const defender: Player = {
    id,
    team: defendingTeam,
    number,
    role: 'D',
    x: Math.round(start.x),
    y: Math.round(start.y),
    hasPuck: false,
  };

  const defenderRoute: SkatePath = {
    id: generateId(),
    ownerId: id,
    team: defendingTeam,
    points: [
      { x: defender.x, y: defender.y },
      { x: Math.round((defender.x + end.x) * 0.5), y: Math.round((defender.y + end.y) * 0.5) },
      { x: Math.round(end.x), y: Math.round(end.y) },
    ],
    mode: 'backward',
    shape: 'spline',
  };

  const next: Drill = {
    ...drill,
    updatedAt: Date.now(),
    players: [...drill.players, defender],
    skatePaths: [...drill.skatePaths, defenderRoute],
    settings: {
      assistance: drill.settings?.assistance ?? 'standard',
      recovery: drill.settings?.recovery ?? 'authored',
      timeLimitSeconds: drill.settings?.timeLimitSeconds ?? 8,
      reducedEffects: drill.settings?.reducedEffects ?? false,
      ...drill.settings,
      coaching: {
        teams: drill.settings?.coaching?.teams ?? { home: 'Home', away: 'Away' },
        objective: drill.settings?.coaching?.objective ?? '',
        cues: [
          drill.settings?.coaching?.cues ?? '',
          `Active defender #${number} angles into the primary lane — keep heads up and move the puck quickly.`,
        ]
          .filter(Boolean)
          .join('\n'),
        logos: drill.settings?.coaching?.logos,
        referenceImage: drill.settings?.coaching?.referenceImage,
      },
    },
  };

  return { drill: next, addedNumber: number };
}

/**
 * Adds a simultaneous diagonally-mirrored second wave (players + skate routes)
 * for true continuous-flow / two-corner practice drills.
 */
export function addContinuousSecondWave(drill: Drill): Drill {
  const attackingTeam: Team =
    drill.players.find(p => p.hasPuck)?.team ??
    drill.events[0]?.team ??
    'home';
  const wavePlayers = drill.players.filter(p => p.team === attackingTeam && p.role !== 'G').slice(0, 3);
  if (wavePlayers.length === 0) return drill;

  const mirrorDiag = (pt: Point): Point =>
    constrainToRink(
      {
        x: Number((RINK.width - pt.x).toFixed(1)),
        y: Number((RINK.height - pt.y).toFixed(1)),
      },
      MARGIN
    );

  const nextPlayers: Player[] = [...drill.players];
  const nextPaths: SkatePath[] = [...drill.skatePaths];
  const idMap = new Map<string, string>();

  for (const p of wavePlayers) {
    const newId = generateId();
    idMap.set(p.id, newId);
    const pos = mirrorDiag(p);
    const num = nextPlayerNumber(nextPlayers, attackingTeam);
    nextPlayers.push({
      ...p,
      id: newId,
      number: num,
      x: Math.round(pos.x),
      y: Math.round(pos.y),
      hasPuck: false,
    });
  }

  for (const path of drill.skatePaths) {
    const mappedOwner = idMap.get(path.ownerId);
    if (!mappedOwner) continue;
    nextPaths.push({
      ...path,
      id: generateId(),
      ownerId: mappedOwner,
      points: path.points.map(mirrorDiag),
      legs: path.legs?.map(l => ({ ...l, points: l.points.map(mirrorDiag) })),
    });
  }

  return polishDrill({
    ...drill,
    updatedAt: Date.now(),
    players: nextPlayers,
    skatePaths: nextPaths,
    equipment: [
      ...(drill.equipment ?? []),
      {
        id: generateId(),
        kind: 'puck-pile',
        position: mirrorDiag(wavePlayers[0]),
        count: 8,
      },
    ],
  }).drill;
}

/**
 * Compresses a full-ice drill cleanly into the offensive half-ice station
 * (x = 520..940) and places 5 red-line bumper dividers across x = 500.
 */
export function convertToHalfIceStation(drill: Drill): Drill {
  const mapPoint = (pt: Point): Point => {
    const fracX = Math.max(0, Math.min(1, pt.x / RINK.width));
    const mappedX = 528 + fracX * 404;
    return constrainToRink({ x: Math.round(mappedX), y: Math.round(pt.y) }, MARGIN);
  };

  const existingGear = (drill.equipment ?? [])
    .filter(e => !e.label?.startsWith('station-divider'))
    .map(eq => ({ ...eq, position: mapPoint(eq.position) }));

  const dividers: EquipmentItem[] = [55, 135, 212.5, 290, 370].map((y, idx) => ({
    id: `station-divider-red-${idx}-${Date.now().toString(36)}`,
    kind: 'barrier',
    position: { x: RINK.centerX, y },
    size: { width: 70, height: 16 },
    rotation: Math.PI / 2,
    label: 'station-divider-red',
  }));

  const mapped: Drill = {
    ...drill,
    updatedAt: Date.now(),
    initialPuck: drill.initialPuck ? mapPoint(drill.initialPuck) : undefined,
    players: drill.players.map(p => {
      if (p.role === 'G') {
        return { ...p, x: 922, y: RINK.centerY };
      }
      const nextPos = mapPoint(p);
      return { ...p, x: nextPos.x, y: nextPos.y };
    }),
    coaches: drill.coaches?.map(c => {
      const nextPos = mapPoint(c);
      return { ...c, x: nextPos.x, y: nextPos.y };
    }),
    skatePaths: drill.skatePaths.map(path => ({
      ...path,
      points: path.points.map(mapPoint),
      legs: path.legs?.map(leg => ({ ...leg, points: leg.points.map(mapPoint) })),
    })),
    events: drill.events.map(ev => ({
      ...ev,
      fromPoint: mapPoint(ev.fromPoint),
      toPoint: ev.type === 'shot' ? { x: RINK.goalLineRightX, y: ev.toPoint.y } : mapPoint(ev.toPoint),
      waypoints: ev.waypoints?.map(mapPoint),
    })),
    equipment: [...existingGear, ...dividers],
  };

  return polishDrill(mapped).drill;
}

const PACE_DURATION: Record<PlaybackPace, { seconds: number; label: string; cue: string }> = {
  u7: { seconds: 11, label: 'U7 ADM', cue: 'Focus on fun puck touches, balance, and eyes up — zero standing in line.' },
  u9: { seconds: 10, label: 'U9 ADM', cue: 'Give extra time to settle pucks and complete crisp forehand passes.' },
  u11: { seconds: 9, label: 'U11', cue: 'Encourage receiving in motion and communicating before the pass arrives.' },
  u13: { seconds: 8, label: 'U13', cue: 'Support the puck carrier quickly and finish through the crease.' },
  u15: { seconds: 7.5, label: 'U15', cue: 'Execute at game tempo with crisp tape-to-tape passes and hard stops.' },
  u18: { seconds: 6.5, label: 'U18 Pro Tempo', cue: 'High-pace reads, deception before release, and immediate second-effort compete.' },
  adult: { seconds: 7, label: 'Adult', cue: 'Smart spacing, clean puck support, and efficient transitions.' },
};

/**
 * Scales drill playback pace and adds age-appropriate coaching context.
 */
export function scaleDrillTempo(drill: Drill, pace: PlaybackPace): Drill {
  const profile = PACE_DURATION[pace];
  const baseCues = drill.settings?.coaching?.cues ?? '';
  const cleanedCues = baseCues
    .split('\n')
    .filter(line => !line.startsWith('Tempo ('))
    .join('\n');
  return {
    ...drill,
    updatedAt: Date.now(),
    settings: {
      assistance: drill.settings?.assistance ?? 'standard',
      recovery: drill.settings?.recovery ?? 'authored',
      reducedEffects: drill.settings?.reducedEffects ?? false,
      ...drill.settings,
      pace,
      timeLimitSeconds: profile.seconds,
      coaching: {
        teams: drill.settings?.coaching?.teams ?? { home: 'Home', away: 'Away' },
        objective: drill.settings?.coaching?.objective ?? '',
        cues: [cleanedCues, `Tempo (${profile.label}): ${profile.cue}`].filter(Boolean).join('\n'),
        logos: drill.settings?.coaching?.logos,
        referenceImage: drill.settings?.coaching?.referenceImage,
      },
    },
  };
}

// ============================================================================
// COMPOSABLE ANIMATED TACTICAL STAMPS
// ============================================================================

export type TacticalStampId =
  | 'd-to-d-breakout'
  | 'give-and-go'
  | 'wall-cycle'
  | 'rush-2v1'
  | 'screen-point-shot'
  | 'corner-queue-feed';

export interface TacticalStampDefinition {
  id: TacticalStampId;
  title: string;
  badge: string;
  summary: string;
  build: () => Drill;
}

function drillFromTemplateSpec(spec: Parameters<typeof template>[0]): Drill {
  const built = template(spec);
  const projected = projectToV2(built.document).drill;
  // Give every stamped drill fresh unique IDs so multiple stamps/edits stay isolated.
  const idMap = new Map<string, string>();
  const mapId = (oldId: string): string => {
    let next = idMap.get(oldId);
    if (!next) {
      next = generateId();
      idMap.set(oldId, next);
    }
    return next;
  };
  const fresh: Drill = {
    ...projected,
    id: generateId(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: projected.players.map(p => ({ ...p, id: mapId(p.id) })),
    skatePaths: projected.skatePaths.map(r => ({
      ...r,
      id: generateId(),
      ownerId: mapId(r.ownerId),
    })),
    events: projected.events.map(ev =>
      ev.type === 'pass'
        ? {
            ...ev,
            id: generateId(),
            fromPlayerId: mapId(ev.fromPlayerId),
            toPlayerId: mapId(ev.toPlayerId),
          }
        : {
            ...ev,
            id: generateId(),
            fromPlayerId: mapId(ev.fromPlayerId),
          }
    ),
    equipment: projected.equipment?.map(eq => ({ ...eq, id: generateId() })),
    coaches: projected.coaches?.map(c => ({ ...c, id: generateId() })),
  };
  return polishDrill(fresh).drill;
}

export const TACTICAL_STAMPS: TacticalStampDefinition[] = [
  {
    id: 'd-to-d-breakout',
    title: 'D-to-D Reverse Breakout',
    badge: 'Breakout',
    summary: 'Defenseman reverses behind the net to partner → strong-side wall winger → slashing center exit.',
    build: () =>
      drillFromTemplateSpec({
        id: 'stamp-d-to-d-breakout',
        title: 'D-to-D Reverse Breakout',
        summary: 'Controlled defensive-zone D-to-D reverse behind the net to hit the wall winger and slashing center.',
        categories: ['breakout', 'passing'],
        tags: ['breakout', 'd-to-d', 'reverse'],
        ageBands: ['u13', 'u15', 'u18'],
        skillLevel: 'developing',
        rinkArea: 'full',
        durationMinutes: 10,
        setupNotes: ['Start below the defensive goal line with both D, wall wingers, and center low.'],
        coachingPoints: [
          'First D shoulders checks before going behind the net.',
          'Partner opens up on the weak-side post for a crisp reverse.',
          'Center times the low swing to hit the blue line in full stride.',
        ],
        actors: [
          skater('ld', 'home', '4', { x: 92, y: 120 }, 'D'),
          skater('rd', 'home', '6', { x: 108, y: 288 }, 'D'),
          skater('rw', 'home', '19', { x: 245, y: 368 }, 'RW'),
          skater('c', 'home', '11', { x: 220, y: 215 }, 'C'),
          skater('lw', 'home', '9', { x: 350, y: 98 }, 'LW'),
          skater('f1', 'away', '14', { x: 215, y: 145 }, 'F'),
          goalie('g1', 'home', '30', { x: 78, y: L.centreY }),
        ],
        routes: [
          route('ld', [{ x: 92, y: 120 }, { x: 42, y: 175 }, { x: 42, y: 235 }], { durationSeconds: 2.2 }),
          route('rd', [{ x: 108, y: 288 }, { x: 132, y: 310 }, { x: 215, y: 300 }], { startAt: 1.0, durationSeconds: 3.4 }),
          route('rw', [{ x: 245, y: 368 }, { x: 295, y: 366 }, { x: 425, y: 330 }], { startAt: 1.6, durationSeconds: 4.0 }),
          route('c', [{ x: 220, y: 215 }, { x: 195, y: 270 }, { x: 365, y: 235 }, { x: 560, y: 200 }], { startAt: 1.2, durationSeconds: 5.2 }),
          route('lw', [{ x: 350, y: 98 }, { x: 550, y: 98 }], { startAt: 2.0, durationSeconds: 4.5 }),
          route('f1', [{ x: 215, y: 145 }, { x: 115, y: 130 }, { x: 105, y: 210 }], { durationSeconds: 3.6 }),
        ],
        puck: {
          from: 'ld',
          actions: [
            pass('ld', 'rd', { at: 1.4 }),
            pass('rd', 'rw', { at: 2.9 }),
            pass('rw', 'c', { at: 4.3 }),
          ],
        },
        finishPolicy: 'finish-with-zone-entry',
        durationSeconds: 7.5,
      }),
  },
  {
    id: 'give-and-go',
    title: 'Wall Give-and-Go Drive',
    badge: 'Offense',
    summary: 'Quick touch pass to the half-wall support, burst behind the defender, catch in stride and fire on net.',
    build: () =>
      drillFromTemplateSpec({
        id: 'stamp-give-and-go',
        title: 'Wall Give-and-Go Drive',
        summary: 'Attack the defender with speed, bump to the wall, accelerate into the seam for a return feed and shot.',
        categories: ['passing', 'shooting', 'rush'],
        tags: ['give-and-go', 'one-two', 'attack'],
        ageBands: ['u11', 'u13', 'u15'],
        skillLevel: 'developing',
        rinkArea: 'half',
        durationMinutes: 8,
        setupNotes: ['Center starts at center ice with puck, winger posted on the right offensive half-wall.'],
        coachingPoints: [
          'Change pace immediately after releasing the first pass.',
          'Wall player cushions and returns the puck into space ahead of the skater.',
          'Drive inside the dots and shoot in stride.',
        ],
        actors: [
          skater('c', 'home', '11', { x: 540, y: 235 }, 'C'),
          skater('rw', 'home', '17', { x: 720, y: 355 }, 'RW'),
          skater('d1', 'away', '4', { x: 725, y: 235 }, 'D'),
          goalie('g2', 'away', '1', { x: 922, y: L.centreY }),
        ],
        routes: [
          route('c', [{ x: 540, y: 235 }, { x: 640, y: 255 }, { x: 755, y: 195 }, { x: 845, y: 195 }], { durationSeconds: 5.2 }),
          route('rw', [{ x: 720, y: 355 }, { x: 750, y: 338 }, { x: 825, y: 295 }], { startAt: 1.5, durationSeconds: 3.5 }),
          route('d1', [{ x: 725, y: 235 }, { x: 755, y: 268 }, { x: 815, y: 225 }], { movement: 'backward', durationSeconds: 4.8 }),
        ],
        puck: {
          from: 'c',
          actions: [
            pass('c', 'rw', { at: 1.5 }),
            pass('rw', 'c', { at: 3.1 }),
            shot('c', { at: 4.8 }),
          ],
        },
        finishPolicy: 'finish-with-shot',
        durationSeconds: 6.5,
      }),
  },
  {
    id: 'wall-cycle',
    title: 'Low-to-High Corner Cycle',
    badge: 'O-Zone',
    summary: 'Winger protects up the wall, cycles down to the corner, and feeds the high-slot one-timer.',
    build: () =>
      drillFromTemplateSpec({
        id: 'stamp-wall-cycle',
        title: 'Low-to-High Corner Cycle',
        summary: 'Offensive-zone cycle creates separation along the boards and opens a royal-road seam to the high slot.',
        categories: ['power-play', 'passing', 'shooting'],
        tags: ['cycle', 'o-zone', 'slot-shot'],
        ageBands: ['u13', 'u15', 'u18'],
        skillLevel: 'developing',
        rinkArea: 'half',
        durationMinutes: 10,
        setupNotes: ['Set 3 forwards in offensive corner triangle plus a net-front presence and goalie.'],
        coachingPoints: [
          'Protect the puck on the boards-side hip and draw the defender up the wall.',
          'Drop a soft cycle pass below the hash marks.',
          'High-slot shooter opens hips toward the corner for a one-timer.',
        ],
        actors: [
          skater('rw', 'home', '88', { x: 865, y: 365 }, 'RW'),
          skater('c', 'home', '19', { x: 760, y: 350 }, 'C'),
          skater('lw', 'home', '9', { x: 740, y: 130 }, 'LW'),
          skater('d1', 'away', '2', { x: 820, y: 315 }, 'D'),
          skater('d2', 'away', '5', { x: 845, y: 195 }, 'D'),
          goalie('g2', 'away', '1', { x: 922, y: L.centreY }),
        ],
        routes: [
          route('rw', [{ x: 865, y: 365 }, { x: 785, y: 375 }, { x: 760, y: 310 }], { durationSeconds: 3.6 }),
          route('c', [{ x: 760, y: 350 }, { x: 865, y: 368 }, { x: 875, y: 325 }], { durationSeconds: 4.0 }),
          route('lw', [{ x: 740, y: 130 }, { x: 785, y: 175 }, { x: 820, y: 190 }], { startAt: 1.5, durationSeconds: 3.6 }),
          route('d1', [{ x: 820, y: 315 }, { x: 790, y: 342 }], { durationSeconds: 3.0 }),
          route('d2', [{ x: 845, y: 195 }, { x: 860, y: 225 }], { durationSeconds: 3.4 }),
        ],
        puck: {
          from: 'rw',
          actions: [
            pass('rw', 'c', { at: 1.8 }),
            pass('c', 'lw', { at: 3.5 }),
            shot('lw', { at: 5.0 }),
          ],
        },
        finishPolicy: 'finish-with-shot',
        durationSeconds: 6.5,
      }),
  },
  {
    id: 'rush-2v1',
    title: '2-on-1 Royal Road Rush',
    badge: 'Rush',
    summary: 'Wide lane drive freezes the defender, cross-ice royal-road feed opens a backdoor one-timer.',
    build: () =>
      drillFromTemplateSpec({
        id: 'stamp-rush-2v1',
        title: '2-on-1 Royal Road Rush',
        summary: 'Classic 2-on-1 attack from neutral ice with wide speed, middle-lane drive, and cross-crease finish.',
        categories: ['rush', 'passing', 'shooting'],
        tags: ['2v1', 'odd-man', 'royal-road'],
        ageBands: ['u11', 'u13', 'u15', 'u18'],
        skillLevel: 'developing',
        rinkArea: 'full',
        durationMinutes: 10,
        setupNotes: ['Two forwards attack from center ice against one retreating defenseman and goalie.'],
        coachingPoints: [
          'Puck carrier attacks the outside dot to force the D to commit.',
          'Weak-side forward stays wide and sticks on the ice for the backdoor tap-in.',
          'Release the cross-seam pass before the hash marks.',
        ],
        actors: [
          skater('lw', 'home', '9', { x: 465, y: 115 }, 'LW'),
          skater('rw', 'home', '17', { x: 470, y: 305 }, 'RW'),
          skater('d1', 'away', '4', { x: 645, y: 212 }, 'D'),
          goalie('g2', 'away', '1', { x: 922, y: L.centreY }),
        ],
        routes: [
          route('lw', [{ x: 465, y: 115 }, { x: 650, y: 105 }, { x: 805, y: 128 }, { x: 850, y: 168 }], { durationSeconds: 4.8 }),
          route('rw', [{ x: 470, y: 305 }, { x: 655, y: 310 }, { x: 825, y: 275 }, { x: 870, y: 245 }], { durationSeconds: 5.0 }),
          route('d1', [{ x: 645, y: 212 }, { x: 755, y: 195 }, { x: 830, y: 185 }], { movement: 'backward', durationSeconds: 4.6 }),
        ],
        puck: {
          from: 'lw',
          actions: [
            pass('lw', 'rw', { at: 3.1 }),
            shot('rw', { at: 4.6 }),
          ],
        },
        finishPolicy: 'finish-with-shot',
        durationSeconds: 6.5,
      }),
  },
  {
    id: 'screen-point-shot',
    title: 'Point Walk & Net-Front Screen',
    badge: 'Special Teams',
    summary: 'Defenseman walks the blue line while forward establishes a goalie screen and tips a low point shot.',
    build: () =>
      drillFromTemplateSpec({
        id: 'stamp-screen-point-shot',
        title: 'Point Walk & Net-Front Screen',
        summary: 'Blue-line D-to-D exchange opens a shooting lane while the net-front forward times a screen/tip.',
        categories: ['power-play', 'shooting'],
        tags: ['point-shot', 'screen', 'tip'],
        ageBands: ['u13', 'u15', 'u18'],
        skillLevel: 'developing',
        rinkArea: 'half',
        durationMinutes: 9,
        setupNotes: ['Two point defensemen on the offensive blue line, one flank, one net-front screener.'],
        coachingPoints: [
          'Walk across the blue line laterally to change the shooting angle.',
          'Keep the point shot knee-high for deflections and rebounds.',
          'Net-front player faces the shooter with stick blade ready on the ice.',
        ],
        actors: [
          skater('rd', 'home', '7', { x: 650, y: 310 }, 'D'),
          skater('ld', 'home', '5', { x: 650, y: 120 }, 'D'),
          skater('c', 'home', '97', { x: 825, y: 265 }, 'C'),
          skater('pk1', 'away', '12', { x: 745, y: 255 }, 'F'),
          goalie('g2', 'away', '1', { x: 922, y: L.centreY }),
        ],
        routes: [
          route('rd', [{ x: 650, y: 310 }, { x: 660, y: 280 }], { durationSeconds: 2.2 }),
          route('ld', [{ x: 650, y: 120 }, { x: 665, y: 190 }, { x: 685, y: 215 }], { startAt: 0.8, durationSeconds: 3.4 }),
          route('c', [{ x: 825, y: 265 }, { x: 868, y: 215 }], { startAt: 1.0, durationSeconds: 3.0 }),
          route('pk1', [{ x: 745, y: 255 }, { x: 735, y: 215 }], { startAt: 1.2, durationSeconds: 3.0 }),
        ],
        puck: {
          from: 'rd',
          actions: [
            pass('rd', 'ld', { at: 1.5 }),
            shot('ld', { at: 3.8 }),
          ],
        },
        finishPolicy: 'finish-with-shot',
        durationSeconds: 6.0,
      }),
  },
  {
    id: 'corner-queue-feed',
    title: 'Corner Line Queue & Agility Shot',
    badge: 'Station',
    summary: 'Ready-to-run practice station: corner puck pile, coach feed, agility cone weave, and quick release.',
    build: () =>
      drillFromTemplateSpec({
        id: 'stamp-corner-queue-feed',
        title: 'Corner Line Queue & Agility Shot',
        summary: 'High-rep station drill with puck pile in the corner, agility cones at the top of the circle, and shot.',
        categories: ['skating', 'puck-handling', 'shooting'],
        tags: ['station', 'cones', 'warmup'],
        ageBands: ['u9', 'u11', 'u13'],
        skillLevel: 'beginner',
        rinkArea: 'half',
        durationMinutes: 8,
        setupNotes: ['Stack players in the bottom-right corner with a puck pile; set 3 agility cones across the high slot.'],
        coachingPoints: [
          'Explode out of the corner with crossovers around the first cone.',
          'Keep eyes up on the goalie while weaving through the cones.',
          'Release the shot in full stride at the hash marks.',
        ],
        actors: [
          skater('f1', 'home', '11', { x: 650, y: 365 }, 'F'),
          skater('f2', 'home', '14', { x: 615, y: 375 }, 'F'),
          skater('f3', 'home', '21', { x: 580, y: 375 }, 'F'),
          goalie('g2', 'away', '1', { x: 922, y: L.centreY }),
        ],
        equipment: [
          gear('pucks-1', 'puck-pile', { x: 678, y: 372 }, { count: 10 }),
          ...coneLine('agility-cone', { x: 695, y: 295 }, { x: 745, y: 155 }, 3),
        ],
        routes: [
          route(
            'f1',
            [
              { x: 650, y: 365 },
              { x: 725, y: 315 },
              { x: 692, y: 230 },
              { x: 778, y: 165 },
              { x: 842, y: 205 },
            ],
            { durationSeconds: 5.0 }
          ),
        ],
        puck: {
          from: 'f1',
          actions: [shot('f1', { at: 4.8 })],
        },
        finishPolicy: 'finish-with-shot',
        durationSeconds: 6.5,
      }),
  },
];
