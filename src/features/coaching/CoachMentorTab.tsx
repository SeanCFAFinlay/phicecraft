import { useMemo, useState } from 'react';
import type { PlaybackPace } from '@/core/types';
import { useAppState, useCommands } from '@/hooks/useAppState';
import {
  MENTOR_SAMPLE_QUESTIONS,
  askCoachMentor,
  buildCoachBriefing,
  type MentorActionKind,
  type MentorAnswer,
} from './coachMentor';

const AGE_OPTIONS: { value: PlaybackPace; label: string }[] = [
  { value: 'u7', label: 'U7' },
  { value: 'u9', label: 'U9' },
  { value: 'u11', label: 'U11' },
  { value: 'u13', label: 'U13' },
  { value: 'u15', label: 'U15' },
  { value: 'u18', label: 'U18' },
  { value: 'adult', label: 'Adult' },
];

export function CoachMentorTab({
  onClose,
  onFeedback,
}: {
  onClose: () => void;
  onFeedback: (msg: string) => void;
}) {
  const { state } = useAppState();
  const commands = useCommands();
  const editable = state.ui.mode === 'build';

  const [selectedPace, setSelectedPace] = useState<PlaybackPace>(state.drill.settings?.pace ?? 'u13');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<MentorAnswer | null>(null);

  const briefing = useMemo(
    () => buildCoachBriefing(state.drill, state.documentRevision, selectedPace),
    [state.drill, state.documentRevision, selectedPace]
  );

  const runAction = (kind: MentorActionKind) => {
    if (kind === 'loop-play') {
      commands.setPlaybackLoop(true);
      onClose();
      commands.requestPlaybackStart();
      return;
    }
    if (!editable) {
      onFeedback('Switch to Build mode to apply drill changes.');
      return;
    }
    switch (kind) {
      case 'polish':
        commands.polishDrill();
        onFeedback('Drill timing and spacing auto-synced.');
        break;
      case 'add-defender':
        commands.addDefenderPressure();
        onFeedback('Added active defender pressure into the primary lane.');
        break;
      case 'second-wave':
        commands.addContinuousSecondWave();
        onFeedback('Added mirrored 2nd wave for continuous-flow reps.');
        break;
      case 'half-ice':
        commands.convertToHalfIceStation();
        onFeedback('Converted to a half-ice ADM station with red-line dividers.');
        break;
      case 'pace-u9':
        setSelectedPace('u9');
        commands.scaleDrillTempo('u9');
        onFeedback('Scaled drill tempo for U9.');
        break;
      case 'pace-u13':
        setSelectedPace('u13');
        commands.scaleDrillTempo('u13');
        onFeedback('Scaled drill tempo for U13.');
        break;
      case 'pace-u18':
        setSelectedPace('u18');
        commands.scaleDrillTempo('u18');
        onFeedback('Scaled drill tempo for U18.');
        break;
    }
  };

  const loadAndLoopDrill = async (templateId: string) => {
    const res = await commands.useTemplate(templateId);
    if (res.status === 'done') {
      commands.setPlaybackLoop(true);
      onClose();
      commands.requestPlaybackStart();
    }
  };

  const submitQuestion = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setQuestion(clean);
    setAnswer(askCoachMentor(clean, state.drill, state.documentRevision, selectedPace));
  };

  return (
    <div className="space-y-4">
      {/* Live Drill Header & Age-Group Selector */}
      <section className="ui-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="ui-label text-sky-300">Live Coach Mentor · {briefing.ageLabel}</p>
            <h3 className="ui-title mt-0.5 text-[18px]">{state.drill.name || 'Current drill'}</h3>
            <p className="ui-hint mt-0.5">{briefing.headline}</p>
          </div>
          <button
            type="button"
            onClick={() => runAction('loop-play')}
            className="ui-btn ui-btn-primary touch-target px-4"
          >
            ⟲ Loop on rink
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Target age group for coaching advice">
          <span className="ui-label mr-1">Team age:</span>
          {AGE_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selectedPace === opt.value}
              onClick={() => setSelectedPace(opt.value)}
              className={`ui-chip touch-target min-h-[36px] rounded-lg px-2.5 text-[12px] ${
                selectedPace === opt.value ? 'border-sky-400/50 bg-sky-400/20 text-sky-100' : ''
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Ask Coach Mentor Interactive Q&A */}
      <section className="ui-card space-y-3 p-4">
        <h3 className="ui-title">Ask Coach Mentor</h3>
        <p className="ui-hint">
          Ask any on-ice coaching question about this drill — line flow, passing breakdowns, age adjustments, goalie focus, or progressions.
        </p>

        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={e => {
            e.preventDefault();
            submitQuestion(question);
          }}
        >
          <input
            type="text"
            aria-label="Ask a coaching question"
            value={question}
            onChange={e => setQuestion(e.target.value)}
            placeholder="e.g. How do I stop players standing in line?"
            className="ui-input touch-target flex-1"
          />
          <button type="submit" className="ui-btn ui-btn-primary touch-target px-5">
            Ask Coach
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {MENTOR_SAMPLE_QUESTIONS.map(sample => (
            <button
              key={sample}
              type="button"
              onClick={() => submitQuestion(sample)}
              className="rounded-lg border border-slate-400/20 bg-slate-800/70 px-2.5 py-1.5 text-left text-[12px] font-medium text-slate-200 hover:border-sky-400/40 hover:bg-slate-700/80 hover:text-white"
            >
              {sample}
            </button>
          ))}
        </div>

        {answer && (
          <div className="space-y-3 rounded-xl border border-sky-400/30 bg-sky-500/10 p-3.5" role="region" aria-label="Coach Mentor answer">
            <p className="ui-label text-sky-200">Coach Mentor advice</p>
            <p className="text-[14px] leading-relaxed text-white">{answer.answer}</p>
            <ul className="list-disc space-y-1 pl-5 text-[13px] text-slate-200">
              {answer.keyTakeaways.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
            {answer.suggestedActions.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {answer.suggestedActions.map(act => (
                  <button
                    key={act.kind}
                    type="button"
                    onClick={() => runAction(act.kind)}
                    className="ui-btn touch-target text-[12px]"
                  >
                    ✦ {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 15-Second Whiteboard Script + Line Management */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="ui-card space-y-2.5 p-4">
          <h3 className="ui-title">15-second whiteboard script</h3>
          <p className="ui-hint">Read this at the board, run one live rep, and coach on the fly:</p>
          <ol className="space-y-2 text-[13.5px] leading-snug text-slate-100">
            {briefing.whiteboardScript.map((line, idx) => (
              <li key={idx} className="rounded-lg border border-slate-400/15 bg-slate-900/60 p-2.5">
                {line}
              </li>
            ))}
          </ol>
        </section>

        <section className="ui-card space-y-3 p-4">
          <h3 className="ui-title">Line management &amp; tempo</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-400/15 bg-slate-900/70 p-2.5">
              <p className="ui-label">Wave whistle</p>
              <p className="mt-1 font-mono text-[18px] font-bold text-sky-300">
                {briefing.lineManagement.recommendedWhistleSeconds}s
              </p>
            </div>
            <div className="rounded-xl border border-slate-400/15 bg-slate-900/70 p-2.5">
              <p className="ui-label">Reps / 8 min</p>
              <p className="mt-1 font-mono text-[18px] font-bold text-emerald-300">
                ~{briefing.lineManagement.estimatedRepsPer8Min}
              </p>
            </div>
            <div className="rounded-xl border border-slate-400/15 bg-slate-900/70 p-2.5">
              <p className="ui-label">Activity grade</p>
              <p className="mt-1 font-mono text-[18px] font-bold text-amber-300">
                {briefing.lineManagement.activityGrade}
              </p>
            </div>
          </div>
          <p className="text-[13.5px] leading-relaxed text-slate-200">{briefing.lineManagement.flowPlan}</p>

          <div className="space-y-1.5 pt-1">
            <p className="ui-label">1-tap drill upgrades</p>
            <div className="flex flex-wrap gap-2">
              {briefing.quickActions.map(act => (
                <button
                  key={act.kind}
                  type="button"
                  title={act.reason}
                  onClick={() => runAction(act.kind)}
                  className="ui-btn touch-target text-[12px]"
                >
                  ✦ {act.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* If You See X -> Say Y Correction Cards */}
      <section className="ui-card space-y-3 p-4">
        <h3 className="ui-title">On-ice coaching cues (“If you see X → Say Y”)</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {briefing.ifThenCues.map((cue, idx) => (
            <article key={idx} className="rounded-xl border border-slate-400/15 bg-slate-900/60 p-3 space-y-1.5">
              <p className="text-[12px] font-semibold text-amber-300">If you see: {cue.ifYouSee}</p>
              <p className="text-[14px] font-bold text-white">{cue.sayThis}</p>
              <p className="text-[12px] text-slate-300">{cue.why}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Recommended Next Drills in Practice */}
      {briefing.nextDrills.length > 0 && (
        <section className="ui-card space-y-3 p-4">
          <h3 className="ui-title">Recommended practice progression</h3>
          <div className="grid gap-3 md:grid-cols-3">
            {briefing.nextDrills.map(pick => (
              <article key={pick.templateId} className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-400/15 bg-slate-900/60 p-3.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-sky-400/35 bg-sky-400/15 px-2 py-0.5 text-[11px] font-bold text-sky-200">
                      {pick.stage}
                    </span>
                    <span className="font-mono text-[11px] text-slate-300">{pick.durationMinutes} min</span>
                  </div>
                  <h4 className="ui-subtitle text-[14px] text-white">{pick.title}</h4>
                  <p className="text-[12px] leading-snug text-slate-300">{pick.why}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAndLoopDrill(pick.templateId)}
                  className="ui-btn ui-btn-primary touch-target w-full text-[12.5px]"
                >
                  ⟲ Load &amp; Loop
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
