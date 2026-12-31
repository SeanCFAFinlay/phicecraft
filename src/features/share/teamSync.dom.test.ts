import { beforeEach, describe, expect, it } from 'vitest';
import { extractTeamSyncBundle, restoreTeamExtras, buildTeamSyncBundle } from './teamSync';
import { loadPracticeSessions, PRESET_PRACTICE_SESSIONS, savePracticeSessions } from '@/domain/practice/practiceStore';
import { TEAMS_KEY } from '@/features/coaching/roster';
import type { DrillRepository } from '@/persistence';
import { addContinuousSecondWave, TACTICAL_STAMPS } from '@/engine/drillVariations';
import { generateDrillWithAI } from '@/domain/drillGenerator/llmDrillGenerator';

describe('teamSync & continuous wave & AI fallback', () => {
  it('extracts drills JSON cleanly from a team sync bundle', () => {
    const raw = JSON.stringify({
      kind: 'phormation-team-sync',
      version: 1,
      exportedAt: '2026-12-04T00:00:00.000Z',
      drillsPayload: { version: 3, drills: [{ id: 'd1' }] },
    });
    const out = extractTeamSyncBundle(raw);
    expect(out.isTeamBundle).toBe(true);
    expect(JSON.parse(out.drillsJsonText)).toEqual({ version: 3, drills: [{ id: 'd1' }] });
  });

  it('passes through ordinary play JSON untouched', () => {
    const plain = JSON.stringify({ id: 'single-play' });
    const out = extractTeamSyncBundle(plain);
    expect(out.isTeamBundle).toBe(false);
    expect(out.drillsJsonText).toBe(plain);
  });

  it('adds a mirrored continuous second wave with corner puck pile', () => {
    const base = TACTICAL_STAMPS[1].build();
    const withWave = addContinuousSecondWave(base);
    expect(withWave.players.length).toBeGreaterThan(base.players.length);
    expect(withWave.skatePaths.length).toBeGreaterThan(base.skatePaths.length);
    expect((withWave.equipment ?? []).some(e => e.kind === 'puck-pile')).toBe(true);
  });

  it('falls back gracefully to offline smart generator when no AI key is configured', async () => {
    const { result, source } = await generateDrillWithAI('2-on-1 breakout with one-timer');
    expect(source).toBe('offline');
    expect(result.drill.players.length).toBeGreaterThanOrEqual(3);
  });
});

describe('moving everything to another device', () => {
  const device = (meta: Record<string, unknown> = {}) =>
    ({
      meta,
      list: async () => ({ ok: true, value: [] }),
      getMeta: async (key: string) => ({ ok: true, value: meta[key] ?? null }),
      setMeta: async (key: string, value: unknown) => {
        meta[key] = value;
        return { ok: true, value: undefined };
      },
    }) as unknown as DrillRepository & { meta: Record<string, unknown> };
  const team = (id: string) => ({ id, name: id, colour: '#112233', roster: [{ name: 'Lee', number: '9', role: 'C' }] });
  const [first, second] = PRESET_PRACTICE_SESSIONS;

  beforeEach(() => localStorage.clear());

  it('really carries practices and teams, and merges without losing newer work', async () => {
    savePracticeSessions([
      { ...first, title: 'Edited on laptop', updatedAt: '2027-01-02T00:00:00.000Z' },
      { ...second, title: 'Old laptop copy', updatedAt: '2027-01-01T00:00:00.000Z' },
      { ...first, id: 'laptop-only' },
    ]);
    const built = await buildTeamSyncBundle(device({ [TEAMS_KEY]: [team('hawks')] }));
    if (!built.ok) throw new Error(built.message);
    expect(built.summary).toBe('0 plays, 3 practices, 1 team');

    savePracticeSessions([
      { ...first, title: 'Old tablet copy', updatedAt: '2027-01-01T00:00:00.000Z' },
      { ...second, title: 'Edited on tablet', updatedAt: '2027-01-03T00:00:00.000Z' },
      { ...first, id: 'tablet-only' },
    ]);
    const tablet = device({ [TEAMS_KEY]: [team('lions')] });
    const file = extractTeamSyncBundle(JSON.stringify(built.bundle));
    const result = await restoreTeamExtras(file.bundle!, tablet);

    expect(result).toEqual({ restored: ['2 practices', '1 team'], failed: [] });
    expect(loadPracticeSessions().map(s => [s.id, s.title])).toEqual([
      [first.id, 'Edited on laptop'],
      [second.id, 'Edited on tablet'],
      ['tablet-only', first.title],
      ['laptop-only', first.title],
    ]);
    expect((tablet.meta[TEAMS_KEY] as { id: string }[]).map(t => t.id)).toEqual(['lions', 'hawks']);
  });

  it('reports damaged practices instead of saving them', async () => {
    savePracticeSessions([first]);
    const result = await restoreTeamExtras(
      { kind: 'phormation-team-sync', version: 2, exportedAt: '', drillsPayload: {}, practices: [{ id: 'bad' }] },
      device()
    );
    expect(result.failed).toEqual(['1 unreadable practice']);
    expect(loadPracticeSessions()).toHaveLength(1);
  });
});
