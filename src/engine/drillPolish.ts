// ============================================================================
// DRILL POLISH & SMART AUTO-SYNC ENGINE
//
// Automatically cleans up common custom-drill authoring pitfalls in one click:
//   1. Clamps any out-of-bounds players, routes, or waypoints inside the boards.
//   2. Gently separates overlapping players so icons never stack unreadable.
//   3. Re-anchors skate paths to their player's start position.
//   4. Assigns a sensible starting puck carrier when none is set.
//   5. Synchronizes pass/shot/dump timestamps and interception points with the
//      real compiled simulation so passes arrive cleanly in stride and shots
//      finish inside the drill duration.
// ============================================================================

import type { Drill, DrillEvent, ID, Player, Point, SkatePath } from '@/core/types';
import { DEFAULT_DRILL_DURATION, PLAYER_RADIUS, RINK } from '@/core/constants';
import { constrainToRink, distance, isInsideRink } from '@/utils/geometry';
import { compileDrill } from '@/sim/compileDrill';
import {
  getAuthoredPassInterception,
  getAuthoredPlayerBlade,
  getAuthoredPlayerFrame,
} from '@/sim/authoring';
import { measureFlight } from '@/sim/flightPath';
import { getMechanicsConfig } from '@/sim/config';

const BOARD_MARGIN = PLAYER_RADIUS + 4;
const MIN_PLAYER_SEPARATION = PLAYER_RADIUS * 2.2;
const MIN_EVENT_GAP = 0.08;

export interface DrillPolishResult {
  drill: Drill;
  changes: string[];
  changeCount: number;
}

export interface OptimalPassTiming {
  at: number;
  arrivalAt: number;
  fromPoint: Point;
  toPoint: Point;
  laneClear: boolean;
}

/** Perpendicular distance from point P to segment AB. */
function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return distance(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Evaluates candidate release timestamps along the passer's route and selects
 * the release point where the receiver catches cleanly in stride with the
 * clearest passing lane.
 */
export function findOptimalPassTiming(
  drill: Drill,
  fromPlayerId: ID,
  toPlayerId: ID,
  earliestAt = 0.14
): OptimalPassTiming {
  const passer = drill.players.find(p => p.id === fromPlayerId);
  const receiver = drill.players.find(p => p.id === toPlayerId);
  const opponents = drill.players.filter(p => passer && p.team !== passer.team && p.role !== 'G');

  const start = Math.max(0.08, Math.min(0.82, earliestAt));
  const candidates: number[] = [];
  for (let t = start; t <= 0.84; t += 0.04) {
    candidates.push(Number(t.toFixed(3)));
  }
  if (candidates.length === 0) candidates.push(start);

  let best: OptimalPassTiming | null = null;
  let bestScore = -Infinity;

  for (const at of candidates) {
    const fromPoint =
      getAuthoredPlayerBlade(drill, fromPlayerId, at) ??
      (passer ? { x: passer.x, y: passer.y } : { x: RINK.centerX, y: RINK.centerY });
    const interception = getAuthoredPassInterception(drill, fromPoint, toPlayerId, at) ?? {
      toPoint: receiver ? { x: receiver.x, y: receiver.y } : { x: RINK.centerX, y: RINK.centerY },
      arrivalAt: Math.min(0.95, at + 0.08),
    };
    if (interception.arrivalAt > 0.96) continue;

    const passDist = distance(fromPoint, interception.toPoint);
    const midAt = (at + interception.arrivalAt) * 0.5;

    let minOppDist = Infinity;
    for (const opp of opponents) {
      const oppPos = getAuthoredPlayerFrame(drill, opp.id, midAt)?.position ?? { x: opp.x, y: opp.y };
      const d = pointToSegmentDistance(oppPos, fromPoint, interception.toPoint);
      if (d < minOppDist) minOppDist = d;
    }

    const laneClear = minOppDist > PLAYER_RADIUS * 1.45;
    // Prefer clear lanes, crisp tape-to-tape distance (85..340 units), and earlier natural flow.
    const distScore =
      passDist < 45
        ? -80
        : passDist <= 340
          ? 40 - Math.abs(passDist - 180) * 0.12
          : Math.max(-40, 20 - (passDist - 340) * 0.15);
    const laneScore = laneClear ? 65 : -90 + minOppDist;
    const timePenalty = (at - start) * 35;
    const score = laneScore + distScore - timePenalty;

    if (score > bestScore) {
      bestScore = score;
      best = {
        at,
        arrivalAt: interception.arrivalAt,
        fromPoint,
        toPoint: interception.toPoint,
        laneClear,
      };
    }
  }

  if (best) return best;

  const fallbackFrom =
    getAuthoredPlayerBlade(drill, fromPlayerId, start) ??
    (passer ? { x: passer.x, y: passer.y } : { x: RINK.centerX, y: RINK.centerY });
  const fallbackHit = getAuthoredPassInterception(drill, fallbackFrom, toPlayerId, start) ?? {
    toPoint: receiver ? { x: receiver.x, y: receiver.y } : { x: RINK.centerX, y: RINK.centerY },
    arrivalAt: Math.min(0.96, start + 0.08),
  };
  return {
    at: start,
    arrivalAt: fallbackHit.arrivalAt,
    fromPoint: fallbackFrom,
    toPoint: fallbackHit.toPoint,
    laneClear: true,
  };
}

/**
 * One-click intelligent drill fixer. Preserves the coach's tactical intent while
 * fixing off-rink placements, overlapping players, missing puck carrier, drifted
 * route anchors, and pass/shot timing mismatches.
 */
export function polishDrill(source: Drill): DrillPolishResult {
  const changes: string[] = [];

  // Deep clone mutable fields without touching caller state.
  let players: Player[] = source.players.map(p => ({ ...p }));
  let skatePaths: SkatePath[] = source.skatePaths.map(path => ({
    ...path,
    points: path.points.map(pt => ({ ...pt })),
    legs: path.legs?.map(leg => ({ ...leg, points: leg.points.map(pt => ({ ...pt })) })),
  }));
  let events: DrillEvent[] = source.events.map(ev => ({
    ...ev,
    fromPoint: { ...ev.fromPoint },
    toPoint: { ...ev.toPoint },
    waypoints: ev.waypoints?.map(pt => ({ ...pt })),
  }));

  // 1. Clamp players inside the rounded rink boards.
  let clampedPlayers = 0;
  players = players.map(player => {
    if (isInsideRink(player, BOARD_MARGIN)) return player;
    clampedPlayers += 1;
    const fixed = constrainToRink(player, BOARD_MARGIN);
    return { ...player, x: Math.round(fixed.x), y: Math.round(fixed.y) };
  });
  if (clampedPlayers > 0) {
    changes.push(`Pulled ${clampedPlayers} player${clampedPlayers === 1 ? '' : 's'} back inside the boards`);
  }

  // 2. Gently separate stacked/overlapping players (non-goalie collisions).
  let separatedCount = 0;
  for (let passIdx = 0; passIdx < 3; passIdx++) {
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i];
        const b = players[j];
        const d = distance(a, b);
        if (d < MIN_PLAYER_SEPARATION) {
          const push = (MIN_PLAYER_SEPARATION - d) * 0.55;
          const angle = d > 1e-4 ? Math.atan2(b.y - a.y, b.x - a.x) : (i + j) * 1.1;
          const na = constrainToRink({ x: a.x - Math.cos(angle) * push, y: a.y - Math.sin(angle) * push }, BOARD_MARGIN);
          const nb = constrainToRink({ x: b.x + Math.cos(angle) * push, y: b.y + Math.sin(angle) * push }, BOARD_MARGIN);
          if (a.role !== 'G') {
            players[i] = { ...a, x: Math.round(na.x), y: Math.round(na.y) };
          }
          if (b.role !== 'G') {
            players[j] = { ...b, x: Math.round(nb.x), y: Math.round(nb.y) };
          }
          separatedCount += 1;
        }
      }
    }
  }
  if (separatedCount > 0) {
    changes.push('Spaced out overlapping players for cleaner lanes');
  }

  // 3. Re-anchor routes to player starts and clamp route points inside the rink.
  const playerMap = new Map(players.map(p => [p.id, p]));
  let fixedRoutes = 0;
  skatePaths = skatePaths
    .filter(path => playerMap.has(path.ownerId) && path.points.length >= 2)
    .map(path => {
      const owner = playerMap.get(path.ownerId)!;
      let mutated = false;
      const pts = path.points.map((pt, idx) => {
        if (idx === 0 && distance(pt, owner) > 3) {
          mutated = true;
          return { x: owner.x, y: owner.y };
        }
        if (!isInsideRink(pt, BOARD_MARGIN)) {
          mutated = true;
          const clamped = constrainToRink(pt, BOARD_MARGIN);
          return { x: Math.round(clamped.x), y: Math.round(clamped.y) };
        }
        return pt;
      });
      if (mutated) fixedRoutes += 1;
      return { ...path, points: pts };
    });
  if (fixedRoutes > 0) {
    changes.push(`Re-anchored and smoothed ${fixedRoutes} skating route${fixedRoutes === 1 ? '' : 's'}`);
  }

  // 4. Ensure a puck carrier exists if players are present and no loose initialPuck is set.
  const hasCarrier = players.some(p => p.hasPuck);
  if (!hasCarrier && !source.initialPuck && players.length > 0) {
    const firstEventOwner = events[0]?.fromPlayerId;
    const targetId =
      (firstEventOwner && playerMap.has(firstEventOwner) ? firstEventOwner : null) ??
      players.find(p => p.team === 'home' && p.role !== 'G' && skatePaths.some(r => r.ownerId === p.id))?.id ??
      players.find(p => p.role !== 'G')?.id ??
      players[0].id;
    players = players.map(p => ({ ...p, hasPuck: p.id === targetId }));
    const carrier = players.find(p => p.id === targetId);
    changes.push(`Assigned starting puck to #${carrier?.number ?? '?'}`);
  }

  // 5. Re-sync puck action timestamps & endpoints against the compiled skater trajectories.
  const baseDrill: Drill = {
    ...source,
    players,
    skatePaths,
    events,
    updatedAt: Date.now(),
  };

  if (events.length > 0) {
    const compiled = compileDrill(baseDrill);
    const duration = compiled.durationSeconds > 0 ? compiled.durationSeconds : DEFAULT_DRILL_DURATION;
    const config = getMechanicsConfig(baseDrill);
    let syncedEvents = 0;
    let cursorAt = 0.14;

    events = events.map((ev, idx) => {
      const remaining = events.length - idx;
      const maxStartForSlot = Math.max(cursorAt, 0.92 - (remaining - 1) * 0.14);
      const rawAt = ev.at ?? (idx + 1) / (events.length + 1);
      const clampedAt = Math.max(cursorAt, Math.min(maxStartForSlot, rawAt));

      if (ev.type === 'pass' && ev.toPlayerId && playerMap.has(ev.toPlayerId)) {
        const fromPoint = getAuthoredPlayerBlade(baseDrill, ev.fromPlayerId, clampedAt) ?? ev.fromPoint;
        const hit = getAuthoredPassInterception(baseDrill, fromPoint, ev.toPlayerId, clampedAt) ?? {
          toPoint: ev.toPoint,
          arrivalAt: Math.min(0.95, clampedAt + 0.08),
        };
        const arrivalAt = Math.min(0.95, Math.max(clampedAt + 0.04, hit.arrivalAt));
        const moved =
          Math.abs((ev.at ?? -1) - clampedAt) > 0.015 ||
          Math.abs((ev.arrivalAt ?? -1) - arrivalAt) > 0.015 ||
          distance(ev.fromPoint, fromPoint) > 8 ||
          distance(ev.toPoint, hit.toPoint) > 8;
        if (moved) syncedEvents += 1;
        cursorAt = Math.min(0.88, arrivalAt + MIN_EVENT_GAP);
        return {
          ...ev,
          fromPoint,
          toPoint: hit.toPoint,
          at: Number(clampedAt.toFixed(3)),
          arrivalAt: Number(arrivalAt.toFixed(3)),
        };
      }

      if (ev.type === 'shot') {
        const fromPoint = getAuthoredPlayerBlade(baseDrill, ev.fromPlayerId, clampedAt) ?? ev.fromPoint;
        const flightDist = measureFlight(fromPoint, ev.waypoints ?? [], ev.toPoint, ev.shape ?? 'spline');
        const flightProgress = Math.max(0.03, Math.min(0.18, flightDist / Math.max(1, config.shotSpeed * duration)));
        const adjustedAt = Math.min(clampedAt, 0.98 - flightProgress);
        const arrivalAt = Math.min(0.99, adjustedAt + flightProgress);
        const moved =
          Math.abs((ev.at ?? -1) - adjustedAt) > 0.015 ||
          Math.abs((ev.arrivalAt ?? -1) - arrivalAt) > 0.015 ||
          distance(ev.fromPoint, fromPoint) > 8;
        if (moved) syncedEvents += 1;
        cursorAt = Math.min(0.92, arrivalAt + 0.04);
        return {
          ...ev,
          fromPoint,
          at: Number(adjustedAt.toFixed(3)),
          arrivalAt: Number(arrivalAt.toFixed(3)),
        };
      }

      if (ev.type === 'dump') {
        const fromPoint = getAuthoredPlayerBlade(baseDrill, ev.fromPlayerId, clampedAt) ?? ev.fromPoint;
        const safeTarget = isInsideRink(ev.toPoint, BOARD_MARGIN) ? ev.toPoint : constrainToRink(ev.toPoint, BOARD_MARGIN);
        const flightDist = measureFlight(fromPoint, ev.waypoints ?? [], safeTarget, ev.shape ?? 'spline');
        const flightProgress = Math.max(0.04, Math.min(0.24, flightDist / Math.max(1, config.passSpeed * 0.85 * duration)));
        const adjustedAt = Math.min(clampedAt, 0.94 - flightProgress);
        const arrivalAt = Math.min(0.96, adjustedAt + flightProgress);
        const moved =
          Math.abs((ev.at ?? -1) - adjustedAt) > 0.015 ||
          distance(ev.fromPoint, fromPoint) > 8 ||
          distance(ev.toPoint, safeTarget) > 4;
        if (moved) syncedEvents += 1;
        cursorAt = Math.min(0.88, arrivalAt + MIN_EVENT_GAP);
        return {
          ...ev,
          fromPoint,
          toPoint: safeTarget,
          at: Number(adjustedAt.toFixed(3)),
          arrivalAt: Number(arrivalAt.toFixed(3)),
        };
      }

      // Pickup event
      const pos = getAuthoredPlayerFrame(baseDrill, ev.fromPlayerId, clampedAt)?.position ?? ev.fromPoint;
      cursorAt = Math.min(0.88, clampedAt + MIN_EVENT_GAP);
      return {
        ...ev,
        fromPoint: pos,
        toPoint: pos,
        at: Number(clampedAt.toFixed(3)),
        arrivalAt: Number(clampedAt.toFixed(3)),
      };
    });

    if (syncedEvents > 0) {
      changes.push(`Auto-synced ${syncedEvents} puck action${syncedEvents === 1 ? '' : 's'} to player stride timing`);
    }
  }

  // Keep equipment inside rink bounds too.
  let equipment = source.equipment?.map(item => ({ ...item, position: { ...item.position } }));
  if (equipment) {
    let clampedGear = 0;
    equipment = equipment.map(item => {
      if (isInsideRink(item.position, 14)) return item;
      clampedGear += 1;
      return { ...item, position: constrainToRink(item.position, 14) };
    });
    if (clampedGear > 0) {
      changes.push(`Adjusted ${clampedGear} off-ice equipment piece${clampedGear === 1 ? '' : 's'}`);
    }
  }

  // Ensure sensible time limit and trim excessive idle dead tail so polished
  // drills loop crisply without long pauses after the final pass or shot.
  const currentLimit = source.settings?.timeLimitSeconds ?? DEFAULT_DRILL_DURATION;
  let targetLimit = Math.max(5.5, Math.min(16, currentLimit));
  if (events.length > 0) {
    const previewCompiled = compileDrill({ ...baseDrill, players, skatePaths, events });
    const lastEventSec = previewCompiled.events.reduce(
      (max, ev) => Math.max(max, ev.arrivalSeconds),
      0
    );
    let lastRouteSec = 0;
    for (const r of previewCompiled.routes.values()) {
      const endSec = (r.startAtSeconds ?? 0) + r.durationSeconds;
      if (endSec > lastRouteSec) lastRouteSec = endSec;
    }
    const activeEndSec = Math.max(lastEventSec, lastRouteSec);
    if (activeEndSec >= 3.2 && targetLimit - activeEndSec > 2.2) {
      targetLimit = Math.max(5.5, Math.ceil((activeEndSec + 1.2) * 10) / 10);
      changes.push('Trimmed idle dead time at end of drill for snappy continuous looping');
    }
  }
  const nextSettings = source.settings
    ? { ...source.settings, timeLimitSeconds: targetLimit }
    : {
        assistance: 'standard' as const,
        recovery: 'authored' as const,
        timeLimitSeconds: targetLimit,
        reducedEffects: false,
      };

  const finalDrill: Drill = {
    ...baseDrill,
    players,
    skatePaths,
    events,
    equipment,
    settings: nextSettings,
  };

  // Sanity guard: keep initialPuck inside rink if set.
  if (finalDrill.initialPuck && !isInsideRink(finalDrill.initialPuck, 12)) {
    finalDrill.initialPuck = constrainToRink(finalDrill.initialPuck, 12);
    changes.push('Moved loose starting puck back inside the boards');
  }

  // Guarantee rink constants stay referenced cleanly.
  void RINK.width;

  return {
    drill: finalDrill,
    changes,
    changeCount: changes.length,
  };
}
