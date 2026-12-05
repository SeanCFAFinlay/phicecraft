import { describe, expect, it } from 'vitest';
import { extractTeamSyncBundle } from './teamSync';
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
