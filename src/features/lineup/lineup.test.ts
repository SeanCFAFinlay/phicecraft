import { describe, expect, it } from 'vitest';
import type { RosterPlayer } from '@/features/coaching/roster';
import { assignSlot, autoFill, EMPTY_LINEUP, lineupHtml, playerKey, pruneLineup, setAbsent } from './lineup';

const roster: RosterPlayer[] = [
  { name: 'Lee', number: '9', role: 'LW' }, { name: 'Cam', number: '19', role: 'C' },
  { name: 'Rae', number: '7', role: 'RW' }, { name: 'Flo', number: '11', role: 'F' },
  { name: 'Dee', number: '4', role: 'D' }, { name: 'Gus <b>', number: '31', role: 'G' },
];
const key = (i: number) => playerKey(roster[i]);

describe('lineup', () => {
  it('fills by position, then uses spare forwards, never twice', () => {
    const filled = autoFill(roster, EMPTY_LINEUP);
    expect(filled.slots).toEqual({
      'line1:0': key(0), 'line1:1': key(1), 'line1:2': key(2), 'line2:0': key(3), 'pair1:0': key(4), 'goalies:0': key(5),
    });
    expect(autoFill(roster, filled)).toEqual(filled);
  });
  it('moves a player between lines but lets them also play special teams', () => {
    let lineup = assignSlot(EMPTY_LINEUP, 'line1', 0, key(0));
    lineup = assignSlot(lineup, 'pp1', 0, key(0));
    lineup = assignSlot(lineup, 'line2', 0, key(0));
    expect(lineup.slots).toEqual({ 'pp1:0': key(0), 'line2:0': key(0) });
    lineup = assignSlot(lineup, 'pp1', 3, key(0));
    expect(lineup.slots).toEqual({ 'line2:0': key(0), 'pp1:3': key(0) });
    expect(assignSlot(lineup, 'line2', 0, '').slots).toEqual({ 'pp1:3': key(0) });
  });
  it('takes an absent player off every line and out of auto-fill', () => {
    const lineup = setAbsent(autoFill(roster, EMPTY_LINEUP), key(1), true);
    expect(Object.values(lineup.slots)).not.toContain(key(1));
    expect(Object.values(autoFill(roster, lineup).slots)).not.toContain(key(1));
    expect(setAbsent(lineup, key(1), false).absent).toEqual([]);
  });
  it('drops players who left the roster', () => {
    expect(pruneLineup(roster.slice(1), autoFill(roster, EMPTY_LINEUP)).slots['line1:0']).toBeUndefined();
  });
  it('prints names safely', () => {
    const html = lineupHtml({ id: 't', name: 'A & B', colour: '#112233', roster }, autoFill(roster, EMPTY_LINEUP), '');
    expect(html).toContain('A &amp; B');
    expect(html).toContain('Gus &lt;b&gt;');
    expect(html).not.toContain('Penalty kill');
  });
});
