// ============================================================================
// TEAM PLAYBOOK CROSS-DEVICE FILE
//
// Packages everything a coach has on this device - saved drills, practices,
// team rosters, lineups, drill history, video links and starred drills - into
// one file to open on another device.
//
// Opening one MERGES: nothing already on the receiving device is taken away. A
// practice that exists on both keeps whichever copy was edited last; for
// everything else, what is already there wins over the incoming copy.
// ============================================================================

import type { Drill } from '@/core/types';
import { isDrillRun, loadDrillHistory, runKey, saveDrillHistory, type DrillRun } from '@/domain/practice/drillHistory';
import { DRILL_VIDEOS_KEY, loadDrillVideos, normaliseVideoUrl } from '@/domain/practice/drillVideos';
import { loadPracticeSessions, savePracticeSessions } from '@/domain/practice/practiceStore';
import { parsePracticeSession } from '@/domain/practice/schema';
import { savedTeamsSchema, TEAMS_KEY } from '@/features/coaching/roster';
import { FAVOURITES_KEY } from '@/features/library/useFavourites';
import { LINEUPS_KEY, lineupsSchema } from '@/features/lineup/lineup';
import type { DrillRepository } from '@/persistence';
import { downloadText } from '@/ui/download';

const TEAM_SYNC_VERSION = 2;

export interface TeamSyncBundle {
  kind: 'phormation-team-sync';
  version: number;
  exportedAt: string;
  drillsPayload: unknown;
  practices?: unknown;
  teams?: unknown;
  lineups?: unknown;
  history?: unknown;
  videos?: unknown;
  favourites?: unknown;
}

type MetaStore = Pick<DrillRepository, 'getMeta' | 'setMeta'>;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function readFavourites(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export async function buildTeamSyncBundle(
  repository: DrillRepository
): Promise<{ ok: true; bundle: TeamSyncBundle; summary: string } | { ok: false; message: string }> {
  const list = await repository.list();
  if (!list.ok) return { ok: false, message: 'Could not read saved plays, so no file was made.' };

  const drills: Drill[] = [];
  for (const meta of list.value) {
    const read = await repository.read(meta.id);
    // A file that quietly misses a play is worse than no file at all.
    if (!read.ok) return { ok: false, message: 'One of your plays could not be read, so no file was made.' };
    drills.push(read.value);
  }
  const teams = await repository.getMeta<unknown[]>(TEAMS_KEY);
  const lineups = await repository.getMeta<unknown>(LINEUPS_KEY);
  if (!teams.ok || !lineups.ok) return { ok: false, message: 'Could not read your teams, so no file was made.' };

  const practices = loadPracticeSessions();
  const exportedAt = new Date().toISOString();
  return {
    ok: true,
    summary: [
      plural(drills.length, 'play'),
      plural(practices.length, 'practice'),
      plural(teams.value?.length ?? 0, 'team'),
    ].join(', '),
    bundle: {
      kind: 'phormation-team-sync',
      version: TEAM_SYNC_VERSION,
      exportedAt,
      drillsPayload: { schemaVersion: 2, exportedAt, drills },
      practices,
      teams: teams.value ?? [],
      lineups: lineups.value ?? {},
      history: loadDrillHistory(),
      videos: loadDrillVideos(),
      favourites: readFavourites(),
    },
  };
}

export async function exportTeamSyncBundle(repository: DrillRepository): Promise<{ ok: boolean; message: string }> {
  const built = await buildTeamSyncBundle(repository);
  if (!built.ok) return built;
  const filename = `phormation-team-sync-${built.bundle.exportedAt.slice(0, 10)}.json`;
  return downloadText(filename, JSON.stringify(built.bundle), 'application/json')
    ? { ok: true, message: `Saved ${filename}: ${built.summary}. Open it on your other device.` }
    : { ok: false, message: 'Download unavailable in this browser.' };
}

/** Splits a team file into the plays (imported separately) and everything else. */
export function extractTeamSyncBundle(rawText: string): {
  isTeamBundle: boolean;
  drillsJsonText: string;
  hasDrills: boolean;
  bundle: TeamSyncBundle | null;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<TeamSyncBundle> | null;
    if (parsed?.kind === 'phormation-team-sync' && parsed.drillsPayload !== undefined) {
      const payload = parsed.drillsPayload;
      const drills = (payload as { drills?: unknown } | null)?.drills;
      return {
        isTeamBundle: true,
        drillsJsonText: typeof payload === 'string' ? payload : JSON.stringify(payload),
        hasDrills: !Array.isArray(drills) || drills.length > 0,
        bundle: parsed as TeamSyncBundle,
      };
    }
  } catch {
    /* not a team bundle; fall through to standard play JSON */
  }
  return { isTeamBundle: false, drillsJsonText: rawText, hasDrills: true, bundle: null };
}

/** Merges everything except the plays. Returns what was added, for the coach. */
export async function restoreTeamExtras(
  bundle: TeamSyncBundle,
  repository: MetaStore
): Promise<{ restored: string[]; failed: string[] }> {
  const restored: string[] = [];
  const failed: string[] = [];
  const report = (count: number, word: string, ok: boolean) => {
    if (count > 0) (ok ? restored : failed).push(plural(count, word));
  };

  if (Array.isArray(bundle.practices)) {
    const merged = [...loadPracticeSessions()];
    let changed = 0;
    let unreadable = 0;
    for (const item of bundle.practices) {
      const parsed = parsePracticeSession(item);
      if (!parsed.ok) {
        unreadable += 1;
        continue;
      }
      const index = merged.findIndex(session => session.id === parsed.session.id);
      if (index < 0) merged.push(parsed.session);
      else if (Date.parse(parsed.session.updatedAt) > Date.parse(merged[index].updatedAt)) merged[index] = parsed.session;
      else continue;
      changed += 1;
    }
    report(changed, 'practice', changed === 0 || savePracticeSessions(merged));
    report(unreadable, 'unreadable practice', false);
  }

  const teams = savedTeamsSchema.safeParse(bundle.teams ?? []);
  const currentTeams = await repository.getMeta<unknown>(TEAMS_KEY);
  const ownTeams = currentTeams.ok ? savedTeamsSchema.safeParse(currentTeams.value ?? []) : null;
  if (teams.success && ownTeams?.success) {
    const added = teams.data.filter(team => !ownTeams.data.some(own => own.id === team.id));
    if (added.length > 0) {
      const next = [...ownTeams.data, ...added];
      report(added.length, 'team', next.length <= 100 && (await repository.setMeta(TEAMS_KEY, next)).ok);
    }
  } else {
    failed.push('teams');
  }

  const lineups = lineupsSchema.safeParse(bundle.lineups ?? {});
  const currentLineups = await repository.getMeta<unknown>(LINEUPS_KEY);
  const ownLineups = currentLineups.ok ? lineupsSchema.safeParse(currentLineups.value ?? {}) : null;
  if (lineups.success && ownLineups?.success) {
    const added = Object.keys(lineups.data).filter(id => !ownLineups.data[id]).length;
    if (added > 0) {
      const next = { ...lineups.data, ...ownLineups.data };
      report(added, 'lineup', (await repository.setMeta(LINEUPS_KEY, next)).ok);
    }
  } else {
    failed.push('lineups');
  }

  if (Array.isArray(bundle.history)) {
    const own = loadDrillHistory();
    const known = new Set(own.map(runKey));
    const added = bundle.history.filter((run): run is DrillRun => isDrillRun(run) && !known.has(runKey(run)));
    if (added.length > 0) {
      const next = [...own, ...added].sort((a, b) => a.day.localeCompare(b.day));
      report(added.length, 'drill run', saveDrillHistory(next));
    }
  }

  try {
    if (bundle.videos && typeof bundle.videos === 'object') {
      const own = loadDrillVideos();
      const added = Object.entries(bundle.videos).filter(
        ([id, url]) => !own[id] && typeof url === 'string' && normaliseVideoUrl(url) !== null
      );
      if (added.length > 0) {
        localStorage.setItem(DRILL_VIDEOS_KEY, JSON.stringify({ ...own, ...Object.fromEntries(added) }));
        report(added.length, 'video link', true);
      }
    }
    if (Array.isArray(bundle.favourites)) {
      const own = readFavourites();
      const added = bundle.favourites.filter((id): id is string => typeof id === 'string' && !own.includes(id));
      if (added.length > 0) {
        localStorage.setItem(FAVOURITES_KEY, JSON.stringify([...own, ...added]));
        report(added.length, 'starred drill', true);
      }
    }
  } catch {
    failed.push('video links or stars');
  }
  return { restored, failed };
}
