// ============================================================================
// DRILL HISTORY
//
// Which drills were really run, when, and with which team. Written when a
// coach marks a drill done (or changed) in the practice runner - never by just
// opening or planning one. Kept on this device.
// ============================================================================

import type { PracticeBlock, PracticeSession } from './types';

export const DRILL_HISTORY_KEY = 'phicecraft:drill_history_v1';
/** Roughly ten seasons of practices; the oldest runs drop off past this. */
const MAX_RUNS = 3000;

export interface DrillRun {
  drillId: string;
  title: string;
  team: string;
  sessionId: string;
  blockId: string;
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  minutes: number;
}

export interface DrillUsage {
  count: number;
  lastDay: string;
  lastTeam: string;
}

export function localDay(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isDrillRun(value: unknown): value is DrillRun {
  if (!value || typeof value !== 'object') return false;
  const run = value as Record<string, unknown>;
  return (
    ['drillId', 'title', 'team', 'sessionId', 'blockId', 'day'].every(key => typeof run[key] === 'string') &&
    /^\d{4}-\d{2}-\d{2}$/.test(run.day as string) &&
    typeof run.minutes === 'number'
  );
}

export function loadDrillHistory(): DrillRun[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(DRILL_HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isDrillRun) : [];
  } catch {
    return [];
  }
}

export const runKey = (run: DrillRun) => `${run.sessionId}|${run.blockId}|${run.day}`;

export function saveDrillHistory(runs: DrillRun[]): boolean {
  try {
    localStorage.setItem(DRILL_HISTORY_KEY, JSON.stringify(runs.slice(-MAX_RUNS)));
    return true;
  } catch {
    return false;
  }
}

/** Records one drill as run. Marking the same block twice in a day counts once. */
export function recordDrillRun(session: PracticeSession, block: PracticeBlock, day = localDay()): void {
  if (!block.drillId) return;
  const run: DrillRun = {
    drillId: block.drillId,
    title: block.title,
    team: session.team,
    sessionId: session.id,
    blockId: block.id,
    day,
    minutes: block.durationMinutes,
  };
  const history = loadDrillHistory();
  if (history.some(item => runKey(item) === runKey(run))) return;
  saveDrillHistory([...history, run]);
}

export function summariseUsage(history: DrillRun[] = loadDrillHistory()): Map<string, DrillUsage> {
  const usage = new Map<string, DrillUsage>();
  for (const run of history) {
    const current = usage.get(run.drillId);
    const isLatest = !current || run.day >= current.lastDay;
    usage.set(run.drillId, {
      count: (current?.count ?? 0) + 1,
      lastDay: isLatest ? run.day : current.lastDay,
      lastTeam: isLatest ? run.team : current.lastTeam,
    });
  }
  return usage;
}

/** "Last run 3 days ago · 4 times". */
export function describeUsage(usage: DrillUsage | undefined, today = localDay()): string {
  if (!usage) return 'Not run yet';
  // Noon avoids a daylight-saving change turning one day into 23 hours.
  const days = Math.round((Date.parse(`${today}T12:00:00`) - Date.parse(`${usage.lastDay}T12:00:00`)) / 86_400_000);
  const when = days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 60 ? `${days} days ago` : usage.lastDay;
  return `Last run ${when} · ${usage.count} ${usage.count === 1 ? 'time' : 'times'}`;
}
