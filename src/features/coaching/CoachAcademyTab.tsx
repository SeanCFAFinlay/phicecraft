import { useState } from 'react';
import { useCommands } from '@/hooks/useAppState';
import {
  COACH_ACADEMY_MODULES,
  loadAcademyProgress,
  recordAcademyQuizAnswer,
  type CoachAcademyProgress,
} from './coachAcademy';

export function CoachAcademyTab({
  onClose,
  onFeedback,
}: {
  onClose: () => void;
  onFeedback: (msg: string) => void;
}) {
  const commands = useCommands();
  const [progress, setProgress] = useState<CoachAcademyProgress>(() => loadAcademyProgress());
  const [activeId, setActiveId] = useState<string>(COACH_ACADEMY_MODULES[0].id);

  const active = COACH_ACADEMY_MODULES.find(m => m.id === activeId) ?? COACH_ACADEMY_MODULES[0];
  const completedCount = progress.completedModuleIds.length;
  const totalCount = COACH_ACADEMY_MODULES.length;
  const pct = Math.round((completedCount / totalCount) * 100);
  const chosenAnswer = progress.answeredQuizByModule[active.id];
  const answered = chosenAnswer !== undefined;
  const isCorrect = answered && chosenAnswer === active.quiz.correctIndex;

  const launchDemo = async (templateId: string, title: string) => {
    const res = await commands.useTemplate(templateId);
    if (res.status === 'done') {
      commands.setPlaybackLoop(true);
      onClose();
      commands.requestPlaybackStart();
    } else {
      onFeedback(`Could not load "${title}".`);
    }
  };

  const handleAnswer = (index: number) => {
    const res = recordAcademyQuizAnswer(progress, active.id, index);
    setProgress(res.progress);
    onFeedback(
      res.isCorrect
        ? `Module ${active.number} completed — great coaching read!`
        : 'Review the coaching explanation below and try the on-ice demo.'
    );
  };

  return (
    <div className="space-y-4">
      {/* Progress Overview */}
      <section className="ui-card space-y-2.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="ui-label text-sky-300">PHormation Coach Academy</p>
            <h3 className="ui-title mt-0.5 text-[18px]">Interactive Hockey Coach Training</h3>
          </div>
          <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-[12px] font-bold text-emerald-200">
            {completedCount} / {totalCount} mastered ({pct}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="ui-hint">
          Each 5-minute module pairs proven hockey coaching habits with live looping drills and a real rink-scenario check.
        </p>
      </section>

      {/* Module Selector Grid */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="tablist" aria-label="Coach Academy modules">
        {COACH_ACADEMY_MODULES.map(mod => {
          const done = progress.completedModuleIds.includes(mod.id);
          const selected = mod.id === active.id;
          return (
            <button
              key={mod.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(mod.id)}
              className={`touch-target flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
                selected
                  ? 'border-sky-400/55 bg-sky-400/15 text-white shadow-[0_0_16px_rgba(56,189,248,0.16)]'
                  : 'border-slate-400/15 bg-slate-900/65 text-slate-200 hover:bg-slate-800/80'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase text-sky-300">
                  Module {mod.number} · {mod.level}
                </span>
                <span className={`text-[11px] font-bold ${done ? 'text-emerald-300' : 'text-slate-400'}`}>
                  {done ? '✓ Mastered' : `${mod.durationMinutes} min`}
                </span>
              </div>
              <span className="text-[13.5px] font-bold leading-snug">{mod.title}</span>
            </button>
          );
        })}
      </div>

      {/* Active Module Detail */}
      <article className="ui-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-400/15 pb-3">
          <div>
            <p className="ui-label text-sky-300">
              Module {active.number} · {active.level} · {active.durationMinutes} min
            </p>
            <h4 className="ui-title mt-0.5 text-[19px]">{active.title}</h4>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-200">{active.summary}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void launchDemo(active.demoTemplateId, active.demoTitle)}
              className="ui-btn ui-btn-primary touch-target px-4 text-[13px]"
            >
              ⟲ Demo: {active.demoTitle}
            </button>
            <button
              type="button"
              onClick={() => void launchDemo(active.secondaryTemplateId, active.secondaryTitle)}
              className="ui-btn touch-target px-3.5 text-[13px]"
            >
              ⟲ {active.secondaryTitle}
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5">
            <p className="ui-label text-emerald-300">Core coaching principles</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[13.5px] leading-snug text-slate-100">
              {active.keyPrinciples.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5">
            <p className="ui-label text-amber-300">Common coaching mistake to avoid</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-100">{active.commonMistake}</p>
          </div>
        </div>

        {/* Interactive Rink Scenario Check */}
        <div className="rounded-xl border border-slate-400/20 bg-slate-950/60 p-4 space-y-3">
          <p className="ui-label text-sky-300">Rink scenario check</p>
          <p className="text-[14.5px] font-semibold leading-snug text-white">{active.quiz.scenario}</p>

          <div className="space-y-2">
            {active.quiz.options.map((opt, idx) => {
              const isChosen = chosenAnswer === idx;
              const isRightOption = idx === active.quiz.correctIndex;
              let tone = 'border-slate-400/20 bg-slate-900/75 text-slate-100 hover:bg-slate-800';
              if (answered && isChosen && isRightOption) {
                tone = 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100';
              } else if (answered && isChosen && !isRightOption) {
                tone = 'border-amber-400/60 bg-amber-500/20 text-amber-100';
              } else if (answered && isRightOption) {
                tone = 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  className={`touch-target flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all ${tone}`}
                >
                  <span className="font-mono text-[12px] font-bold opacity-80">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {answered && (
            <div
              role="status"
              className={`rounded-xl border p-3 text-[13px] leading-relaxed ${
                isCorrect
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                  : 'border-amber-400/35 bg-amber-500/15 text-amber-100'
              }`}
            >
              <strong className="font-bold">
                {isCorrect ? '✓ Spot-on coaching read: ' : 'Coaching insight: '}
              </strong>
              {active.quiz.explanation}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
