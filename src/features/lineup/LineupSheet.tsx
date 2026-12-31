// ============================================================================
// LINEUP SHEET - lines, pairs, goalies and special teams for a saved roster.
// ============================================================================

import { useEffect, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { useAppServices, useAppState } from '@/hooks/useAppState';
import { savedTeamsSchema, TEAMS_KEY, type SavedTeam } from '@/features/coaching/roster';
import { downloadText } from '@/ui/download';
import {
  assignSlot,
  autoFill,
  EMPTY_LINEUP,
  LINEUP_GROUPS,
  lineupHtml,
  LINEUPS_KEY,
  lineupsSchema,
  playerKey,
  pruneLineup,
  setAbsent,
  slotKey,
  type Lineup,
} from './lineup';

export function LineupSheet({ onClose }: { onClose: () => void }) {
  const { dispatch } = useAppState();
  const { repository } = useAppServices();
  const [teams, setTeams] = useState<SavedTeam[] | null>(null);
  const [lineups, setLineups] = useState<Record<string, Lineup>>({});
  const [teamId, setTeamId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [readable, setReadable] = useState(true);

  useEffect(() => {
    let live = true;
    void Promise.all([repository.getMeta<unknown>(TEAMS_KEY), repository.getMeta<unknown>(LINEUPS_KEY)]).then(
      ([teamsResult, lineupsResult]) => {
        if (!live) return;
        const saved = teamsResult.ok ? savedTeamsSchema.safeParse(teamsResult.value ?? []) : null;
        const stored = lineupsResult.ok ? lineupsSchema.safeParse(lineupsResult.value ?? {}) : null;
        if (!saved?.success || !stored?.success) {
          // Never write over data that could not be read.
          setReadable(false);
          setMessage('Saved teams or lineups could not be read. They have been left unchanged.');
        }
        const list = saved?.success ? saved.data : [];
        setTeams(list);
        setLineups(stored?.success ? stored.data : {});
        setTeamId(list[0]?.id ?? '');
      }
    );
    return () => {
      live = false;
    };
  }, [repository]);

  const team = teams?.find(item => item.id === teamId) ?? null;
  const lineup = team ? pruneLineup(team.roster, lineups[team.id] ?? EMPTY_LINEUP) : EMPTY_LINEUP;

  const update = (next: Lineup) => {
    if (!team || !readable) return;
    const all = { ...lineups, [team.id]: next };
    setLineups(all);
    void repository.setMeta(LINEUPS_KEY, all).then(result => {
      setMessage(result.ok ? '' : 'The lineup could not be saved on this device.');
    });
  };

  const print = () => {
    if (!team) return;
    const html = lineupHtml(team, lineup, title);
    const page = window.open('', '_blank');
    if (page) {
      page.document.write(html);
      page.document.close();
    } else if (downloadText('lineup.html', html, 'text/html')) {
      setMessage('The print window was blocked, so the lineup was downloaded instead.');
    }
  };

  return (
    <Sheet open size="full" title="Lineup" description="Lines, pairs, goalies and special teams" onClose={onClose}>
      <div className="mx-auto w-full max-w-5xl space-y-3 px-3 pb-20">
        {message && (
          <p role="status" className="ui-card text-[13px] font-semibold text-amber-300">
            {message}
          </p>
        )}
        {teams === null && <p className="ui-hint">Loading teams…</p>}
        {teams?.length === 0 && readable && (
          <div className="ui-card space-y-2 text-center">
            <p className="ui-title">No saved team yet</p>
            <p className="ui-hint">
              Add your roster under Coach workspace, Teams, then press Save team. It will show up here.
            </p>
            <button
              type="button"
              className="ui-btn ui-btn-primary touch-target"
              onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'coach' })}
            >
              Open Coach workspace
            </button>
          </div>
        )}
        {teams && team && (
          <>
            <div className="ui-card grid gap-3 sm:grid-cols-2">
              <label className="ui-label block">
                Team
                <select
                  className="ui-input touch-target mt-1"
                  value={teamId}
                  onChange={event => setTeamId(event.target.value)}
                >
                  {teams.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.roster.length})
                    </option>
                  ))}
                </select>
              </label>
              <label className="ui-label block">
                Heading on the printed sheet
                <input
                  className="ui-input touch-target mt-1"
                  maxLength={120}
                  value={title}
                  placeholder="e.g. Saturday vs Lions, 7:15"
                  onChange={event => setTitle(event.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button
                  type="button"
                  className="ui-btn ui-btn-primary touch-target"
                  onClick={() => update(autoFill(team.roster, lineup))}
                >
                  Fill empty spots
                </button>
                <button type="button" className="ui-btn touch-target" onClick={print}>
                  Print / PDF
                </button>
                <button
                  type="button"
                  className="ui-btn touch-target"
                  onClick={() => update({ ...lineup, slots: {} })}
                >
                  Clear lines
                </button>
              </div>
            </div>

            <fieldset className="ui-card">
              <legend className="ui-title px-1">Who is here?</legend>
              <p className="ui-hint mb-2">Tap a player who is away. They come off every line.</p>
              <div className="flex flex-wrap gap-1.5">
                {team.roster.map(player => {
                  const key = playerKey(player);
                  const away = lineup.absent.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={!away}
                      onClick={() => update(setAbsent(lineup, key, !away))}
                      className={`ui-chip touch-target ${away ? 'line-through' : ''}`}
                    >
                      #{player.number} {player.name}
                      {away ? ' (away)' : ''}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-3 lg:grid-cols-2">
              {LINEUP_GROUPS.map(group => (
                <fieldset key={group.id} className="ui-card">
                  <legend className="ui-title px-1">{group.label}</legend>
                  <div className={`grid gap-2 ${group.slots.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    {group.slots.map((slot, index) => (
                      <label key={slot} className="ui-label block min-w-0">
                        {slot}
                        <select
                          aria-label={`${group.label} ${slot}`}
                          className="ui-input touch-target mt-1 px-2"
                          value={lineup.slots[slotKey(group.id, index)] ?? ''}
                          onChange={event => update(assignSlot(lineup, group.id, index, event.target.value))}
                        >
                          <option value="">-</option>
                          {team.roster
                            .filter(player => !lineup.absent.includes(playerKey(player)))
                            .map(player => (
                              <option key={playerKey(player)} value={playerKey(player)}>
                                #{player.number} {player.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
