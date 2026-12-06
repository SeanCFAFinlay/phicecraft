import type { DrillEvent, Player, Point, SkatePath, Team } from '@/core/types';
import { RINK, RINK_MARKS } from '@/core/constants';
import { createPlayer, createSkatePath } from './drill';
import { generateId } from '@/utils/id';
import type { FormationPresetDefinition } from './formations';

export type QuickSpot = 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
export type QuickFamily = 'faceoff' | 'corner' | 'battle-1v1' | 'battle-2v2' | 'dump-in';
export type QuickFormationPreset = 'faceoff-center' | `${QuickFamily}-${QuickSpot}`;
export interface FormationSequence { skatePaths: SkatePath[]; events: DrillEvent[] }

function faceoffPlayers(dot: Point, centre = false): Player[] {
  const players: Player[] = [];
  for (const team of ['home', 'away'] as const) {
    const sign = team === 'home' ? -1 : 1;
    const defending = !centre && (dot.x < RINK.centerX ? team === 'home' : team === 'away');
    const offsets = [[18, 0, 'C'], [55, -65, 'LW'], [55, 65, 'RW'], [130, -80, 'D'], [130, 80, 'D']] as const;
    for (const [x, y, role] of offsets) {
      // In end zones the defending point players stay in front of their net.
      const px = dot.x + sign * (defending && role === 'D' ? 55 : defending && role !== 'C' ? 40 : x);
      const py = defending && role === 'D' ? dot.y + (dot.y < RINK.centerY ? 1 : -1) * (y < 0 ? 80 : 140) : dot.y + y;
      players.push(createPlayer(px, Math.min(380, Math.max(45, py)), team, String(players.length + 10), role));
    }
    if (centre || (dot.x < RINK.centerX ? team === 'home' : team === 'away')) {
      players.push(createPlayer(team === 'home' ? 75 : 925, RINK.centerY, team, '30', 'G'));
    }
  }
  return players;
}

const spots: QuickSpot[] = ['left-top', 'left-bottom', 'right-top', 'right-bottom'];
const families: QuickFamily[] = ['faceoff', 'corner', 'battle-1v1', 'battle-2v2', 'dump-in'];

function atSpot(family: QuickFamily, spot: QuickSpot): FormationPresetDefinition {
  const left = spot.startsWith('left');
  const top = spot.endsWith('top');
  const attack: Team = left ? 'away' : 'home';
  const defend: Team = left ? 'home' : 'away';
  const point = (x: number, y: number): Point => ({ x: left ? RINK.width - x : x, y: top ? RINK.height - y : y });
  const dot = { x: left ? RINK.goalLineLeftX + RINK_MARKS.endZoneSpotFromGoalLine : RINK.goalLineRightX - RINK_MARKS.endZoneSpotFromGoalLine, y: RINK.centerY + (top ? -1 : 1) * RINK_MARKS.spotOffsetFromCenterY };
  const corner = point(900, 350);
  const player = (x: number, y: number, team: Team, number: string, role: Player['role'], puck = false) => {
    const p = point(x, y);
    return createPlayer(p.x, p.y, team, number, role, puck);
  };
  const names: Record<QuickFamily, string> = { faceoff: 'Zone faceoff', corner: 'Corner setup', 'battle-1v1': '1v1 corner battle', 'battle-2v2': '2v2 corner battle', 'dump-in': 'Dump-in & chase' };
  return {
    id: `${family}-${spot}`,
    title: `${names[family]} · ${left ? 'left' : 'right'} ${top ? 'upper' : 'lower'}`,
    subtitle: family === 'faceoff' ? 'Centres at the dot, wings and defence ready to draw routes' : family === 'dump-in' ? 'Puck into the corner with a chase and defensive retrieval route' : family === 'corner' ? 'Corner puck carrier, support and a defender ready to edit' : 'Editable skating routes converge on a loose corner puck; choose the recovery yourself',
    category: 'Quick Drills',
    initialPuck: family === 'faceoff' ? dot : family.startsWith('battle') ? corner : undefined,
    players: () => {
      if (family === 'faceoff') return faceoffPlayers(dot);
      if (family === 'corner') return [player(900, 350, attack, '11', 'C', true), player(805, 310, attack, '13', 'LW'), player(850, 365, defend, '4', 'D'), player(925, RINK.centerY, defend, '30', 'G')];
      if (family === 'dump-in') return [player(595, 285, attack, '11', 'C', true), player(565, 350, attack, '13', 'LW'), player(800, 290, defend, '4', 'D'), player(925, RINK.centerY, defend, '30', 'G')];
      const players = [player(780, 310, attack, '11', 'C'), player(805, 370, defend, '4', 'D')];
      if (family === 'battle-2v2') players.push(player(720, 275, attack, '13', 'LW'), player(845, 265, defend, '6', 'D'));
      return players;
    },
    sequence: family === 'dump-in' ? players => ({
      skatePaths: [
        createSkatePath(players[1].id, attack, [point(565, 350), point(735, 345), point(880, 350)]),
        createSkatePath(players[2].id, defend, [point(800, 290), point(860, 315), point(915, 340)]),
      ],
      events: [{ id: generateId(), type: 'dump', fromPlayerId: players[0].id, team: attack, fromPoint: { x: players[0].x, y: players[0].y }, toPoint: corner, targetNet: 'dump', at: 0.05, arrivalAt: 0.32 }],
    }) : family === 'faceoff' ? players => {
      // On left end: Home has 6 (5 skaters + G) and Away has 5 (indices 6..10).
      // On right end: Home has 5 (indices 0..4) and Away has 6 (5 skaters + G, indices 5..10).
      const atkOffset = attack === 'home' ? 0 : 6;
      const defOffset = attack === 'home' ? 5 : 0;
      const atkC = players[atkOffset];
      const atkLW = players[atkOffset + 1];
      const atkRW = players[atkOffset + 2];
      const atkD1 = players[atkOffset + 3];
      const atkD2 = players[atkOffset + 4];
      const defC = players[defOffset];
      const defD1 = players[defOffset + 3];
      const net = { x: left ? RINK.netLeftX : RINK.netRightX, y: RINK.centerY };
      const towardNet = left ? -1 : 1;
      const d1Target = {
        x: Math.min(930, Math.max(70, atkD1.x + towardNet * 28)),
        y: Math.min(375, Math.max(50, atkD1.y + (atkD1.y < RINK.centerY ? 30 : -30))),
      };
      const d2Target = {
        x: Math.min(930, Math.max(70, atkD2.x + towardNet * 24)),
        y: Math.min(375, Math.max(50, atkD2.y + (atkD2.y < RINK.centerY ? 25 : -25))),
      };
      const lwDrive = point(865, 225);
      const rwDrive = point(850, 285);
      return {
        skatePaths: [
          createSkatePath(atkC.id, attack, [{ x: atkC.x, y: atkC.y }, { x: dot.x, y: dot.y }, { x: dot.x + towardNet * 10, y: dot.y }, point(825, 270)]),
          createSkatePath(atkLW.id, attack, [{ x: atkLW.x, y: atkLW.y }, lwDrive]),
          createSkatePath(atkRW.id, attack, [{ x: atkRW.x, y: atkRW.y }, rwDrive]),
          createSkatePath(atkD1.id, attack, [{ x: atkD1.x, y: atkD1.y }, d1Target]),
          createSkatePath(atkD2.id, attack, [{ x: atkD2.x, y: atkD2.y }, d2Target]),
          { ...createSkatePath(defC.id, defend, [{ x: defC.x, y: defC.y }, point(840, 275)]), startAtSeconds: 1.0 },
          createSkatePath(defD1.id, defend, [{ x: defD1.x, y: defD1.y }, point(880, 220)], 'backward'),
        ],
        events: [
          { id: generateId(), type: 'pickup', team: attack, fromPlayerId: atkC.id, fromPoint: dot, toPoint: dot, at: 0.04, arrivalAt: 0.18 },
          { id: generateId(), type: 'pass', team: attack, fromPlayerId: atkC.id, toPlayerId: atkD1.id, fromPoint: dot, toPoint: d1Target, at: 0.22, arrivalAt: 0.46 },
          { id: generateId(), type: 'shot', team: attack, fromPlayerId: atkD1.id, fromPoint: d1Target, toPoint: net, targetNet: left ? 'L' : 'R', at: 0.64, arrivalAt: 0.86 },
        ],
      };
    } : family === 'corner' ? players => {
      const net = { x: left ? RINK.netLeftX : RINK.netRightX, y: RINK.centerY };
      const cEnd = point(870, 365);
      const lwEnd = point(835, 230);
      return {
        skatePaths: [
          createSkatePath(players[0].id, attack, [{ x: players[0].x, y: players[0].y }, point(905, 368), cEnd]),
          createSkatePath(players[1].id, attack, [{ x: players[1].x, y: players[1].y }, point(790, 270), lwEnd]),
          createSkatePath(players[2].id, defend, [{ x: players[2].x, y: players[2].y }, point(875, 345), point(865, 310)]),
        ],
        events: [
          { id: generateId(), type: 'pass', team: attack, fromPlayerId: players[0].id, toPlayerId: players[1].id, fromPoint: cEnd, toPoint: lwEnd, at: 0.34, arrivalAt: 0.56 },
          { id: generateId(), type: 'shot', team: attack, fromPlayerId: players[1].id, fromPoint: lwEnd, toPoint: net, targetNet: left ? 'L' : 'R', at: 0.68, arrivalAt: 0.88 },
        ],
      };
    } : family.startsWith('battle') ? players => {
      const net = { x: left ? RINK.netLeftX : RINK.netRightX, y: RINK.centerY };
      const cWin = point(892, 350);
      const cDrive = point(852, 255);
      const skatePaths = [
        createSkatePath(players[0].id, attack, [{ x: players[0].x, y: players[0].y }, point(845, 332), cWin, cDrive]),
        createSkatePath(players[1].id, defend, [{ x: players[1].x, y: players[1].y }, point(860, 368), point(912, 358), point(885, 290)]),
      ];
      if (family === 'battle-2v2' && players.length >= 4) {
        const lwSlot = point(810, 225);
        skatePaths.push(
          createSkatePath(players[2].id, attack, [{ x: players[2].x, y: players[2].y }, point(765, 265), lwSlot]),
          createSkatePath(players[3].id, defend, [{ x: players[3].x, y: players[3].y }, point(835, 258), point(840, 240)])
        );
        return {
          skatePaths,
          events: [
            { id: generateId(), type: 'pickup', team: attack, fromPlayerId: players[0].id, fromPoint: corner, toPoint: cWin, at: 0.22, arrivalAt: 0.30 },
            { id: generateId(), type: 'pass', team: attack, fromPlayerId: players[0].id, toPlayerId: players[2].id, fromPoint: cDrive, toPoint: lwSlot, at: 0.52, arrivalAt: 0.70 },
            { id: generateId(), type: 'shot', team: attack, fromPlayerId: players[2].id, fromPoint: lwSlot, toPoint: net, targetNet: left ? 'L' : 'R', at: 0.78, arrivalAt: 0.94 },
          ],
        };
      }
      return {
        skatePaths,
        events: [
          { id: generateId(), type: 'pickup', team: attack, fromPlayerId: players[0].id, fromPoint: corner, toPoint: cWin, at: 0.22, arrivalAt: 0.30 },
          { id: generateId(), type: 'shot', team: attack, fromPlayerId: players[0].id, fromPoint: cDrive, toPoint: net, targetNet: left ? 'L' : 'R', at: 0.62, arrivalAt: 0.84 },
        ],
      };
    } : undefined,
  };
}

export const QUICK_SETUP_PRESETS: FormationPresetDefinition[] = [
  {
    id: 'faceoff-center',
    title: 'Centre faceoff',
    subtitle: '5v5 centre draw win -> D-to-D -> stretch wing entry',
    category: 'Quick Drills',
    initialPuck: { x: RINK.centerX, y: RINK.centerY },
    players: () => faceoffPlayers({ x: RINK.centerX, y: RINK.centerY }, true),
    sequence: players => {
      const [hC, hLW, hRW, hLD, hRD, , aC, aLW, aRW, aLD, aRD] = players;
      return {
        skatePaths: [
          { ...createSkatePath(hC.id, 'home', [{ x: hC.x, y: hC.y }, { x: 545, y: 205 }, { x: 675, y: 215 }]), startAtSeconds: 1.8 },
          createSkatePath(hLW.id, 'home', [{ x: hLW.x, y: hLW.y }, { x: 560, y: 110 }, { x: 740, y: 120 }]),
          createSkatePath(hRW.id, 'home', [{ x: hRW.x, y: hRW.y }, { x: 575, y: 315 }, { x: 755, y: 295 }]),
          createSkatePath(hLD.id, 'home', [{ x: hLD.x, y: hLD.y }, { x: 395, y: 145 }]),
          createSkatePath(hRD.id, 'home', [{ x: hRD.x, y: hRD.y }, { x: 420, y: 290 }]),
          { ...createSkatePath(aC.id, 'away', [{ x: aC.x, y: aC.y }, { x: 565, y: 225 }]), startAtSeconds: 0.8 },
          createSkatePath(aLW.id, 'away', [{ x: aLW.x, y: aLW.y }, { x: 465, y: 145 }]),
          createSkatePath(aRW.id, 'away', [{ x: aRW.x, y: aRW.y }, { x: 510, y: 280 }]),
          createSkatePath(aLD.id, 'away', [{ x: aLD.x, y: aLD.y }, { x: 725, y: 155 }], 'backward'),
          createSkatePath(aRD.id, 'away', [{ x: aRD.x, y: aRD.y }, { x: 735, y: 270 }], 'backward'),
        ],
        events: [
          { id: generateId(), type: 'pickup', team: 'home', fromPlayerId: hC.id, fromPoint: { x: RINK.centerX, y: RINK.centerY }, toPoint: { x: hC.x, y: hC.y }, at: 0.05, arrivalAt: 0.12 },
          { id: generateId(), type: 'pass', team: 'home', fromPlayerId: hC.id, toPlayerId: hLD.id, fromPoint: { x: hC.x, y: hC.y }, toPoint: { x: 395, y: 145 }, at: 0.16, arrivalAt: 0.32 },
          { id: generateId(), type: 'pass', team: 'home', fromPlayerId: hLD.id, toPlayerId: hRD.id, fromPoint: { x: 395, y: 145 }, toPoint: { x: 420, y: 290 }, at: 0.38, arrivalAt: 0.56 },
          { id: generateId(), type: 'pass', team: 'home', fromPlayerId: hRD.id, toPlayerId: hRW.id, fromPoint: { x: 420, y: 290 }, toPoint: { x: 740, y: 298 }, at: 0.62, arrivalAt: 0.86 },
        ],
      };
    },
  },
  ...families.flatMap(family => spots.map(spot => atSpot(family, spot))),
];
