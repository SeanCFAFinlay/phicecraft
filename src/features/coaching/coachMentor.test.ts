// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildCoachBriefing,
  askCoachMentor,
  MENTOR_SAMPLE_QUESTIONS,
} from './coachMentor';
import {
  COACH_ACADEMY_MODULES,
  loadAcademyProgress,
  recordAcademyQuizAnswer,
  saveAcademyProgress,
} from './coachAcademy';
import { DRILL_TEMPLATES } from '@/data/templates/registry';
import { projectToV2 } from '@/domain/v3/projectToV2';

function getSampleDrill(templateId = 'tpl-top10-horseshoe-1v0') {
  const tpl = DRILL_TEMPLATES.find(t => t.id === templateId) ?? DRILL_TEMPLATES[0];
  return projectToV2(tpl.document).drill;
}

describe('Coach Mentor Engine', () => {
  it('builds an age-tailored briefing with whiteboard script, line plan, cues, actions, and next drills', () => {
    const drill = getSampleDrill();
    const u9 = buildCoachBriefing(drill, 1, 'u9');
    const u18 = buildCoachBriefing(drill, 1, 'u18');

    expect(u9.ageLabel).toContain('U9');
    expect(u18.ageLabel).toContain('U18');
    expect(u9.whiteboardScript.length).toBeGreaterThanOrEqual(2);
    expect(u9.lineManagement.recommendedWhistleSeconds).toBeGreaterThanOrEqual(4);
    expect(u9.lineManagement.estimatedRepsPer8Min).toBeGreaterThan(0);
    expect(u9.ifThenCues.length).toBeGreaterThanOrEqual(2);
    expect(u9.quickActions.some(a => a.kind === 'loop-play')).toBe(true);
    expect(u9.quickActions.some(a => a.kind === 'half-ice')).toBe(true);
    expect(u9.nextDrills.length).toBeGreaterThanOrEqual(1);
    for (const pick of u9.nextDrills) {
      expect(DRILL_TEMPLATES.some(t => t.id === pick.templateId)).toBe(true);
    }
  });

  it('answers all sample coaching questions with actionable takeaways and recommendations', () => {
    const drill = getSampleDrill();
    for (const q of MENTOR_SAMPLE_QUESTIONS) {
      const res = askCoachMentor(q, drill, 2, 'u13');
      expect(res.question).toBe(q);
      expect(res.answer.length).toBeGreaterThan(30);
      expect(res.keyTakeaways.length).toBeGreaterThanOrEqual(2);
      expect(res.suggestedActions.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('handles goalie and generic open-ended questions gracefully', () => {
    const drill = getSampleDrill('tpl-pro-goalie-tracking');
    const goalieAnswer = askCoachMentor('How should my goalie track lateral passes?', drill, 3, 'u15');
    expect(goalieAnswer.answer.toLowerCase()).toContain('goalie');

    const genericAnswer = askCoachMentor('Tell me how to run this cleanly', drill, 3, 'u13');
    expect(genericAnswer.answer).toContain(drill.name);
    expect(genericAnswer.keyTakeaways.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Coach Academy', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('every academy module references real playable drill templates and valid quiz answers', () => {
    const templateIds = new Set(DRILL_TEMPLATES.map(t => t.id));
    expect(COACH_ACADEMY_MODULES.length).toBe(6);

    for (const mod of COACH_ACADEMY_MODULES) {
      expect(templateIds.has(mod.demoTemplateId)).toBe(true);
      expect(templateIds.has(mod.secondaryTemplateId)).toBe(true);
      expect(mod.keyPrinciples.length).toBeGreaterThanOrEqual(2);
      expect(mod.quiz.options.length).toBe(3);
      expect(mod.quiz.correctIndex).toBeGreaterThanOrEqual(0);
      expect(mod.quiz.correctIndex).toBeLessThan(mod.quiz.options.length);
    }
  });

  it('persists quiz mastery progress cleanly in localStorage', () => {
    const initial = loadAcademyProgress();
    expect(initial.completedModuleIds).toEqual([]);

    const mod = COACH_ACADEMY_MODULES[0];
    const wrongIdx = (mod.quiz.correctIndex + 1) % mod.quiz.options.length;
    const wrongAttempt = recordAcademyQuizAnswer(initial, mod.id, wrongIdx);
    expect(wrongAttempt.isCorrect).toBe(false);
    expect(wrongAttempt.progress.completedModuleIds).toEqual([]);

    const rightAttempt = recordAcademyQuizAnswer(wrongAttempt.progress, mod.id, mod.quiz.correctIndex);
    expect(rightAttempt.isCorrect).toBe(true);
    expect(rightAttempt.progress.completedModuleIds).toContain(mod.id);

    saveAcademyProgress(rightAttempt.progress);
    const reloaded = loadAcademyProgress();
    expect(reloaded.completedModuleIds).toContain(mod.id);
    expect(reloaded.answeredQuizByModule[mod.id]).toBe(mod.quiz.correctIndex);
  });
});
