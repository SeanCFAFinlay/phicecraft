// ============================================================================
// TEAM PLAYBOOK CROSS-DEVICE SYNC BUNDLE
//
// Packages a coach's entire device state — saved drills, practice sessions,
// and saved team rosters — into a single portable `.json` sync file that can
// be AirDropped, emailed, or dropped into iCloud/Drive to sync laptop <-> iPad
// <-> phone cleanly with zero backend lock-in.
// ============================================================================

import type { DrillRepository } from '@/persistence';
import { downloadText } from '@/ui/download';
import type { Drill } from '@/core/types';

const TEAM_SYNC_VERSION = 1;
const TEAMS_STORAGE_KEY = 'phicecraft.teamLibrary.v1';
const PRACTICE_STORAGE_KEY = 'phicecraft.practiceSessions.v1';

export interface TeamSyncBundle {
  kind: 'phormation-team-sync';
  version: number;
  exportedAt: string;
  drillsPayload: unknown;
  teamsJson?: string | null;
  practicesJson?: string | null;
}

export async function exportTeamSyncBundle(repository: DrillRepository): Promise<{ ok: boolean; message: string }> {
  const list = await repository.list();
  if (!list.ok) {
    return { ok: false, message: 'Could not read saved plays for sync export.' };
  }

  const drills: Drill[] = [];
  for (const meta of list.value) {
    const read = await repository.read(meta.id);
    if (read.ok) drills.push(read.value);
  }

  const drillsPayload = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    drills,
  };

  const bundle: TeamSyncBundle = {
    kind: 'phormation-team-sync',
    version: TEAM_SYNC_VERSION,
    exportedAt: new Date().toISOString(),
    drillsPayload,
    teamsJson: typeof localStorage !== 'undefined' ? localStorage.getItem(TEAMS_STORAGE_KEY) : null,
    practicesJson: typeof localStorage !== 'undefined' ? localStorage.getItem(PRACTICE_STORAGE_KEY) : null,
  };

  const date = new Date().toISOString().slice(0, 10);
  const filename = `phormation-team-sync-${date}.json`;
  const text = JSON.stringify(bundle, null, 2);
  const downloaded = downloadText(filename, text);
  return downloaded
    ? { ok: true, message: `Saved ${filename} (${drills.length} play${drills.length === 1 ? '' : 's'}) — open it on another device to sync.` }
    : { ok: false, message: 'Download unavailable in this browser.' };
}

export function extractTeamSyncBundle(rawText: string): {
  isTeamBundle: boolean;
  drillsJsonText: string;
  restoredExtras: string[];
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<TeamSyncBundle>;
    if (parsed && parsed.kind === 'phormation-team-sync' && parsed.drillsPayload !== undefined) {
      const restoredExtras: string[] = [];
      if (typeof localStorage !== 'undefined') {
        if (typeof parsed.teamsJson === 'string' && parsed.teamsJson.length > 0 && !localStorage.getItem(TEAMS_STORAGE_KEY)) {
          localStorage.setItem(TEAMS_STORAGE_KEY, parsed.teamsJson);
          restoredExtras.push('team rosters');
        }
        if (
          typeof parsed.practicesJson === 'string' &&
          parsed.practicesJson.length > 0 &&
          !localStorage.getItem(PRACTICE_STORAGE_KEY)
        ) {
          localStorage.setItem(PRACTICE_STORAGE_KEY, parsed.practicesJson);
          restoredExtras.push('practice plans');
        }
      }
      const drillsJsonText =
        typeof parsed.drillsPayload === 'string'
          ? parsed.drillsPayload
          : JSON.stringify(parsed.drillsPayload);
      return { isTeamBundle: true, drillsJsonText, restoredExtras };
    }
  } catch {
    /* not a team bundle; fall through to standard play JSON */
  }
  return { isTeamBundle: false, drillsJsonText: rawText, restoredExtras: [] };
}
