import { describe, expect, it } from 'vitest';
import { DRILL_PROMPT_EXAMPLES, generateDrillFromPrompt } from './drillGenerator';
import { validateDrillMechanics } from '@/engine/drillValidation';
import { PRO_DRILL_TEMPLATES } from '@/data/templates/proDrills';
import { validateV3Document } from '@/domain/v3/validation';

describe('generateDrillFromPrompt', () => {
  it('generates valid, animated drills for every built-in prompt example', () => {
    for (const example of DRILL_PROMPT_EXAMPLES) {
      const result = generateDrillFromPrompt(example.prompt);
      expect(result.drill.players.length).toBeGreaterThanOrEqual(3);
      expect(result.drill.skatePaths.length).toBeGreaterThanOrEqual(1);
      expect(result.drill.events.length).toBeGreaterThanOrEqual(1);
      expect(result.detectedTags.length).toBeGreaterThan(0);
      expect(validateDrillMechanics(result.drill).filter(i => i.severity === 'error')).toEqual([]);
    }
  });

  it('applies modifiers: age band, defender pressure, half-ice station, and cones', () => {
    const result = generateDrillFromPrompt(
      'U11 half-ice 2-on-1 rush with defender pressure, cones, and rebound'
    );
    expect(result.drill.settings?.pace).toBe('u11');
    expect(result.drill.players.every(p => p.x >= 500)).toBe(true);
    expect((result.drill.equipment ?? []).some(e => e.kind === 'cone')).toBe(true);
    expect((result.drill.equipment ?? []).some(e => e.kind === 'barrier')).toBe(true);
    const lastShot = [...result.drill.events].reverse().find(e => e.type === 'shot');
    expect(lastShot?.result).toBe('rebound');
    expect(validateDrillMechanics(result.drill).filter(i => i.severity === 'error')).toEqual([]);
  });

  it('supports continuous loop, one-timer, saucer pass, two-wave, and no-goalie modifiers', () => {
    const loopResult = generateDrillFromPrompt(
      'Continuous loop 3-on-2 trailer with saucer pass and one-timer'
    );
    expect(loopResult.drill.settings?.finishPolicy).toBe('loop');
    expect(loopResult.drill.events.some(e => e.type === 'pass' && e.passStyle === 'saucer')).toBe(true);
    expect(loopResult.drill.events.some(e => e.type === 'shot' && e.shotStyle === 'one-timer')).toBe(true);
    expect(validateDrillMechanics(loopResult.drill).filter(i => i.severity === 'error')).toEqual([]);

    const noGoalieResult = generateDrillFromPrompt('U13 neutral zone hinge regroup no goalie');
    expect(noGoalieResult.drill.players.some(p => p.role === 'G')).toBe(false);
    expect(validateDrillMechanics(noGoalieResult.drill).filter(i => i.severity === 'error')).toEqual([]);
  });
});

describe('PRO_DRILL_TEMPLATES', () => {
  it('ships 10 valid V3 pro drill documents', () => {
    expect(PRO_DRILL_TEMPLATES).toHaveLength(10);
    for (const tpl of PRO_DRILL_TEMPLATES) {
      const validation = validateV3Document(tpl.document);
      expect(validation.valid, `template ${tpl.id} should be valid`).toBe(true);
    }
  });
});
