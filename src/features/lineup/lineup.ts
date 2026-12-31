// ============================================================================
// GAME LINEUP
//
// Lines, pairs, goalies and special teams for a saved team, plus who is away.
// Pure functions; storage and printing live beside the sheet that uses them.
// ============================================================================

import { z } from 'zod';
import type { RosterPlayer, SavedTeam } from '@/features/coaching/roster';

export const LINEUPS_KEY = 'coaching.lineups.v1';

export interface LineupGroup {
  id: string;
  label: string;
  /** Positions in order, as shown on the sheet. */
  slots: string[];
}

export const LINEUP_GROUPS: LineupGroup[] = [
  ...[1, 2, 3, 4].map(n => ({ id: `line${n}`, label: `Line ${n}`, slots: ['LW', 'C', 'RW'] })),
  ...[1, 2, 3].map(n => ({ id: `pair${n}`, label: `Defence pair ${n}`, slots: ['LD', 'RD'] })),
  { id: 'goalies', label: 'Goalies', slots: ['Starter', 'Backup'] },
  ...[1, 2].map(n => ({ id: `pp${n}`, label: `Power play ${n}`, slots: ['1', '2', '3', '4', '5'] })),
  ...[1, 2].map(n => ({ id: `pk${n}`, label: `Penalty kill ${n}`, slots: ['1', '2', '3', '4'] })),
];

export const lineupSchema = z.object({
  /** "line1:0" -> player key. */
  slots: z.record(z.string().max(20), z.string().max(100)),
  absent: z.array(z.string().max(100)).max(100),
});
export const lineupsSchema = z.record(z.string(), lineupSchema);
export type Lineup = z.infer<typeof lineupSchema>;

export const EMPTY_LINEUP: Lineup = { slots: {}, absent: [] };
export const playerKey = (player: RosterPlayer) => `${player.number}|${player.name}`;
export const slotKey = (groupId: string, index: number) => `${groupId}:${index}`;

const groupOf = (key: string) => key.split(':')[0];
const isSpecial = (groupId: string) => /^p[pk]\d$/.test(groupId);

/**
 * Puts a player in a slot. Even-strength lines, pairs and goalies share one
 * set of spots, so a player moves rather than playing on two lines at once.
 * Special-teams units only have to be free of repeats inside the unit.
 */
export function assignSlot(lineup: Lineup, groupId: string, index: number, player: string): Lineup {
  const target = slotKey(groupId, index);
  const kept = Object.entries(lineup.slots).filter(([key, value]) => {
    if (key === target) return false;
    const conflicts = isSpecial(groupId) ? groupOf(key) === groupId : !isSpecial(groupOf(key));
    return !(player && value === player && conflicts);
  });
  const slots = Object.fromEntries(kept);
  return { ...lineup, slots: player ? { ...slots, [target]: player } : slots };
}

/** Marking a player away takes them out of every spot. */
export function setAbsent(lineup: Lineup, player: string, away: boolean): Lineup {
  if (!away) return { ...lineup, absent: lineup.absent.filter(key => key !== player) };
  return {
    slots: Object.fromEntries(Object.entries(lineup.slots).filter(([, value]) => value !== player)),
    absent: lineup.absent.includes(player) ? lineup.absent : [...lineup.absent, player],
  };
}

function naturalRoles(slot: string): RosterPlayer['role'][] {
  if (slot === 'LD' || slot === 'RD') return ['D'];
  if (slot === 'Starter' || slot === 'Backup') return ['G'];
  return [slot as 'C' | 'LW' | 'RW'];
}

/** Fills empty even-strength spots by position, then with any forward left. */
export function autoFill(roster: RosterPlayer[], lineup: Lineup): Lineup {
  const slots = { ...lineup.slots };
  const used = new Set(
    Object.entries(slots)
      .filter(([key]) => !isSpecial(groupOf(key)))
      .map(([, value]) => value)
  );
  const free = roster.filter(player => !lineup.absent.includes(playerKey(player)) && !used.has(playerKey(player)));

  const fill = (rolesFor: (slot: string) => RosterPlayer['role'][]) => {
    for (const group of LINEUP_GROUPS) {
      if (isSpecial(group.id)) continue;
      group.slots.forEach((slot, index) => {
        const key = slotKey(group.id, index);
        if (slots[key]) return;
        const roles = rolesFor(slot);
        const found = free.findIndex(player => roles.includes(player.role));
        if (found >= 0) slots[key] = playerKey(free.splice(found, 1)[0]);
      });
    }
  };
  fill(naturalRoles);
  fill(slot => (['LW', 'C', 'RW'].includes(slot) ? ['F', 'C', 'LW', 'RW'] : []));
  return { ...lineup, slots };
}

/** Drops spots and absences for players no longer on the roster. */
export function pruneLineup(roster: RosterPlayer[], lineup: Lineup): Lineup {
  const known = new Set(roster.map(playerKey));
  return {
    slots: Object.fromEntries(Object.entries(lineup.slots).filter(([, value]) => known.has(value))),
    absent: lineup.absent.filter(key => known.has(key)),
  };
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function lineupHtml(team: SavedTeam, lineup: Lineup, title: string): string {
  const byKey = new Map(team.roster.map(player => [playerKey(player), player]));
  const name = (key: string | undefined) => {
    const player = key ? byKey.get(key) : undefined;
    return player ? `<b>#${escapeHtml(player.number)}</b> ${escapeHtml(player.name)}` : '&nbsp;';
  };
  const groups = LINEUP_GROUPS.filter(group => group.slots.some((_, i) => lineup.slots[slotKey(group.id, i)]));
  const away = lineup.absent
    .map(key => byKey.get(key))
    .filter((player): player is RosterPlayer => Boolean(player));
  const section = (group: LineupGroup) => `<section><h2>${group.label}</h2><div class="row">${group.slots
    .map((slot, i) => `<div class="cell"><small>${slot}</small>${name(lineup.slots[slotKey(group.id, i)])}</div>`)
    .join('')}</div></section>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(team.name)} lineup</title><style>
  *{box-sizing:border-box}body{font-family:system-ui,Segoe UI,sans-serif;margin:16px;color:#0f172a}
  h1{font-size:24px;margin:0;border-left:8px solid ${team.colour};padding-left:10px}.sub{margin:4px 0 14px 18px;color:#475569}
  .bar{margin-bottom:12px}.bar button{font:inherit;font-weight:700;padding:8px 14px}
  section{break-inside:avoid;margin-bottom:10px}h2{font-size:13px;text-transform:uppercase;margin:0 0 4px;color:#334155}
  .row{display:flex;gap:6px}.cell{flex:1;border:1px solid #94a3b8;border-radius:6px;padding:5px 8px;min-height:44px;font-size:15px}
  .cell small{display:block;color:#64748b;font-size:10px}@media print{.bar{display:none}body{margin:8mm}}</style></head><body>
  <div class="bar"><button onclick="window.print()">Print / Save PDF</button></div>
  <h1>${escapeHtml(team.name)}</h1><p class="sub">${escapeHtml(title || 'Game lineup')}</p>
  ${groups.map(section).join('')}
  ${away.length ? `<p><b>Not playing:</b> ${away.map(player => `#${escapeHtml(player.number)} ${escapeHtml(player.name)}`).join(', ')}</p>` : ''}
  </body></html>`;
}
