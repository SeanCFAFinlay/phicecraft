// ============================================================================
// DRILL STUDIO SHEET
//
// Mobile-first, one-clean-face creation hub for intelligent drills & examples:
//   1. Describe: plain-English prompt -> live step-by-step preview -> Build & Watch
//   2. Examples: curated, filterable 1-tap playable hockey drills (30+ templates)
//   3. Stamps: 6 animated hockey building blocks (breakout, 2v1, cycle, station…)
//   4. Polish & Remix: auto-sync timing, mirror wings, add defender, half-ice, tempo
// ============================================================================

import { useMemo, useRef, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { useAppState, useCommands } from '@/hooks/useAppState';
import {
  DRILL_PROMPT_EXAMPLES,
  generateDrillFromPrompt,
} from '@/domain/drillGenerator/drillGenerator';
import {
  generateDrillWithAI,
  loadLlmConfig,
  saveLlmConfig,
  type LlmConfig,
} from '@/domain/drillGenerator/llmDrillGenerator';
import { TACTICAL_STAMPS } from '@/engine/drillVariations';
import { DRILL_TEMPLATES } from '@/data/templates/registry';
import { buildDrillStory } from '@/features/coaching/drillStory';
import type { PlaybackPace } from '@/core/types';
import type { DrillCategory } from '@/domain/v3/types';

type StudioTab = 'describe' | 'examples' | 'stamps' | 'variations';

const AGE_PACES: { value: PlaybackPace; label: string; hint: string }[] = [
  { value: 'u7', label: 'U7', hint: 'ADM fun & balance' },
  { value: 'u9', label: 'U9', hint: 'Station pace' },
  { value: 'u11', label: 'U11', hint: 'Moving catches' },
  { value: 'u13', label: 'U13', hint: 'Balanced flow' },
  { value: 'u15', label: 'U15', hint: 'Game speed' },
  { value: 'u18', label: 'U18', hint: 'Pro tempo' },
  { value: 'adult', label: 'Adult', hint: 'Smart spacing' },
];

const EXAMPLE_FILTERS: { id: 'all' | DrillCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'warm-up', label: 'Warm-up' },
  { id: 'breakout', label: 'Breakout' },
  { id: 'rush', label: 'Rush' },
  { id: 'passing', label: 'Passing' },
  { id: 'power-play', label: 'Power Play' },
  { id: 'small-area-game', label: 'Small Area' },
  { id: 'goalie', label: 'Goalie' },
  { id: 'forecheck', label: 'Forecheck' },
];

export function DrillStudioSheet({
  onClose,
  initialTab = 'describe',
}: {
  onClose: () => void;
  initialTab?: StudioTab;
}) {
  const { state } = useAppState();
  const commands = useCommands();
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [prompt, setPrompt] = useState(DRILL_PROMPT_EXAMPLES[0].prompt);
  const [exampleFilter, setExampleFilter] = useState<'all' | DrillCategory>('all');
  const [exampleQuery, setExampleQuery] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [showAiConfig, setShowAiConfig] = useState(false);
  const [aiConfig, setAiConfig] = useState<LlmConfig>(() => loadLlmConfig());
  const [calloutText, setCalloutText] = useState('');
  const recognitionRef = useRef<{ stop(): void } | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceNote('Voice dictation is not supported in this browser.');
      return;
    }
    try {
      const rec = new SpeechCtor() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start(): void;
        stop(): void;
      };
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = event => {
        const transcript = Array.from(event.results)
          .map(r => r[0]?.transcript ?? '')
          .join(' ')
          .trim();
        if (transcript) setPrompt(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote('Could not capture audio — check microphone permission.');
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setVoiceNote('');
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('Microphone could not start.');
    }
  };

  const editable = state.ui.mode === 'build';
  const currentPace = state.drill.settings?.pace ?? 'u15';

  const preview = useMemo(() => {
    if (!prompt.trim()) return null;
    const generated = generateDrillFromPrompt(prompt);
    const story = buildDrillStory(generated.drill);
    return { ...generated, story };
  }, [prompt]);

  const filteredExamples = useMemo(() => {
    const q = exampleQuery.trim().toLowerCase();
    return DRILL_TEMPLATES.filter(tpl => {
      const meta = tpl.document.metadata;
      if (exampleFilter !== 'all' && !meta.categories.includes(exampleFilter)) return false;
      if (!q) return true;
      return (
        meta.title.toLowerCase().includes(q) ||
        meta.summary.toLowerCase().includes(q) ||
        meta.tags.some(t => t.toLowerCase().includes(q))
      );
    }).slice(0, 18);
  }, [exampleFilter, exampleQuery]);

  const handleBuildPrompt = async (autoPlay: boolean, useAi = false) => {
    if (!editable || !prompt.trim()) return;
    if (useAi && aiConfig.apiKey.trim()) {
      setAiBusy(true);
      try {
        const { result, note } = await generateDrillWithAI(prompt);
        const res = commands.applyGeneratedDrill(result.drill, note ? `${result.summary} · ${note}` : result.summary);
        if (res.status === 'done') {
          onClose();
          if (autoPlay) commands.requestPlaybackStart();
        }
      } finally {
        setAiBusy(false);
      }
      return;
    }
    const res = await commands.generateDrillFromPrompt(prompt);
    if (res.status === 'done') {
      onClose();
      if (autoPlay) commands.requestPlaybackStart();
    }
  };

  const handleApplyStamp = async (stampId: (typeof TACTICAL_STAMPS)[number]['id'], autoPlay: boolean) => {
    if (!editable) return;
    const res = await commands.applyTacticalStamp(stampId);
    if (res.status === 'done') {
      onClose();
      if (autoPlay) commands.requestPlaybackStart();
    }
  };

  const handleLoadExample = async (templateId: string, autoPlay: boolean) => {
    const res = await commands.useTemplate(templateId);
    if (res.status === 'done') {
      onClose();
      if (autoPlay) commands.requestPlaybackStart();
    }
  };

  return (
    <Sheet
      open
      title="Drill Studio"
      description="Describe a drill, watch live examples, stamp plays, or polish what is on the ice."
      onClose={onClose}
      size="full"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 pb-16 safe-bottom">
        {/* Clean 4-Tab Mobile-First Navigation */}
        <div
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
          role="group"
          aria-label="Drill Studio sections"
        >
          {(
            [
              { id: 'describe' as const, label: '✦ Describe' },
              { id: 'examples' as const, label: '▶ Examples' },
              { id: 'stamps' as const, label: 'Stamps' },
              { id: 'variations' as const, label: 'Polish & remix' },
            ]
          ).map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className="ui-chip touch-target min-h-[44px] rounded-xl text-[13px]"
            >
              {item.label}
            </button>
          ))}
        </div>

        {!editable && tab !== 'examples' && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            Switch to Build mode to generate, stamp, or remix drills.
          </p>
        )}

        {/* TAB 1: DESCRIBE A DRILL */}
        {tab === 'describe' && (
          <div className="space-y-4">
            <section className="ui-card space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="drill-studio-prompt" className="ui-title">
                  Describe the drill you want
                </label>
                <div className="flex items-center gap-1.5">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      aria-pressed={listening}
                      aria-label={listening ? 'Stop voice dictation' : 'Dictate drill by voice'}
                      className={`ui-btn touch-target h-8 px-3 text-[12px] ${
                        listening ? 'border-red-400/60 bg-red-500/20 text-red-200' : ''
                      }`}
                    >
                      {listening ? '● Listening…' : '🎙 Voice'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAiConfig(v => !v)}
                    aria-expanded={showAiConfig}
                    className="rounded-full border border-sky-400/25 bg-sky-400/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-400/25"
                  >
                    {aiConfig.apiKey ? 'AI Key Ready' : 'Smart · Offline'}
                  </button>
                </div>
              </div>
              {voiceNote && <p className="text-[12px] text-amber-300">{voiceNote}</p>}
              {showAiConfig && (
                <div className="rounded-xl border border-slate-400/15 bg-slate-950/75 p-3 space-y-2">
                  <p className="text-[12px] text-slate-300">
                    Optional BYO AI key (stored only on this device) for open-ended LLM drill generation. Leave blank to use the fast offline hockey engine.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="url"
                      aria-label="AI endpoint URL"
                      value={aiConfig.endpoint}
                      onChange={e => setAiConfig({ ...aiConfig, endpoint: e.target.value })}
                      placeholder="https://api.openai.com/v1/chat/completions"
                      className="ui-input text-[12px]"
                    />
                    <input
                      type="text"
                      aria-label="AI model name"
                      value={aiConfig.model}
                      onChange={e => setAiConfig({ ...aiConfig, model: e.target.value })}
                      placeholder="gpt-4o-mini"
                      className="ui-input text-[12px]"
                    />
                    <input
                      type="password"
                      aria-label="AI API key"
                      value={aiConfig.apiKey}
                      onChange={e => setAiConfig({ ...aiConfig, apiKey: e.target.value })}
                      placeholder="sk-… (optional)"
                      className="ui-input text-[12px]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        saveLlmConfig(aiConfig);
                        setShowAiConfig(false);
                      }}
                      className="ui-btn ui-btn-primary h-8 px-3 text-[12px]"
                    >
                      Save AI settings
                    </button>
                    {aiConfig.apiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          const cleared = { ...aiConfig, apiKey: '' };
                          setAiConfig(cleared);
                          saveLlmConfig(cleared);
                        }}
                        className="ui-btn h-8 px-3 text-[12px]"
                      >
                        Remove key
                      </button>
                    )}
                  </div>
                </div>
              )}
              <textarea
                id="drill-studio-prompt"
                rows={3}
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                placeholder="e.g. U13 2-on-1 breakout with rim pass, wide drive, and cross-crease one-timer..."
                className="ui-input min-h-[84px] resize-y text-[14px] leading-relaxed"
              />

              {/* Intelligent Live Play Preview */}
              {preview && (
                <div className="rounded-xl border border-slate-400/15 bg-slate-950/65 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-white">
                      {preview.matchedArchetype}
                    </span>
                    <span className="font-mono text-[11.5px] text-slate-300">
                      {preview.drill.players.length} players · {preview.drill.skatePaths.length} routes ·{' '}
                      {preview.drill.events.length} actions
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {preview.detectedTags.map(tag => (
                      <span
                        key={tag}
                        className="rounded-full border border-sky-400/25 bg-sky-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {preview.story.steps.length > 0 && (
                    <ol className="space-y-1 border-t border-slate-400/15 pt-2 text-[12.5px] text-slate-300">
                      {preview.story.steps.slice(0, 3).map(step => (
                        <li key={step.number} className="flex items-baseline gap-2">
                          <span className="font-mono text-[11px] font-bold text-sky-300">
                            {step.number}.
                          </span>
                          <span className="min-w-0 flex-1 truncate">{step.title}</span>
                          <span className="shrink-0 font-mono text-[11px] text-slate-400">
                            {step.startSeconds.toFixed(1)}s
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!editable || !prompt.trim() || aiBusy}
                  onClick={() => void handleBuildPrompt(true, Boolean(aiConfig.apiKey.trim()))}
                  className="ui-btn ui-btn-primary touch-target flex-1 sm:flex-none px-5"
                >
                  {aiBusy ? 'Synthesizing…' : aiConfig.apiKey.trim() ? '✦ AI Build & watch' : '▶ Build & watch'}
                </button>
                <button
                  type="button"
                  disabled={!editable || !prompt.trim() || aiBusy}
                  onClick={() => void handleBuildPrompt(false, Boolean(aiConfig.apiKey.trim()))}
                  className="ui-btn touch-target flex-1 sm:flex-none px-4"
                >
                  Build to edit
                </button>
                <button
                  type="button"
                  onClick={() => setPrompt('')}
                  className="ui-btn touch-target"
                >
                  Clear
                </button>
              </div>
            </section>

            <section className="space-y-2">
              <p className="ui-label">Quick examples (tap to fill)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {DRILL_PROMPT_EXAMPLES.map(example => (
                  <button
                    key={example.label}
                    type="button"
                    onClick={() => setPrompt(example.prompt)}
                    className="ui-card touch-target flex flex-col items-start gap-1 p-3 text-left transition-all hover:border-sky-400/35 hover:bg-slate-800/70"
                  >
                    <span className="text-[13.5px] font-bold text-white">{example.label}</span>
                    <span className="text-[12px] leading-snug text-slate-400">{example.prompt}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: LIVE PLAYABLE EXAMPLES */}
        {tab === 'examples' && (
          <div className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="search"
                value={exampleQuery}
                onChange={e => setExampleQuery(e.target.value)}
                aria-label="Search drill examples"
                placeholder="Search drills (e.g. breakout, horseshoe, goalie, 3v3)…"
                className="ui-input touch-target flex-1"
              />
            </div>

            <div
              className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide"
              role="group"
              aria-label="Filter drill examples by category"
            >
              {EXAMPLE_FILTERS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={exampleFilter === item.id}
                  onClick={() => setExampleFilter(item.id)}
                  className="ui-chip touch-target shrink-0"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {filteredExamples.map(tpl => {
                const meta = tpl.document.metadata;
                return (
                  <article
                    key={tpl.id}
                    className="ui-card flex flex-col justify-between gap-3 p-3.5 transition-all hover:border-sky-400/30"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="ui-title leading-snug">{meta.title}</h3>
                        <span className="shrink-0 rounded-full border border-slate-400/15 bg-slate-800/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
                          {meta.durationMinutes}m
                        </span>
                      </div>
                      <p className="line-clamp-2 text-[12.5px] leading-snug text-slate-300">
                        {meta.summary}
                      </p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        <span className="rounded-full border border-sky-400/25 bg-sky-400/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                          {meta.rinkArea === 'full' ? 'Full ice' : 'Half ice'}
                        </span>
                        {meta.ageBands.slice(0, 3).map(band => (
                          <span
                            key={band}
                            className="rounded-full border border-slate-400/15 bg-slate-800/70 px-2 py-0.5 text-[11px] font-semibold text-slate-300"
                          >
                            {band.toUpperCase()}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleLoadExample(tpl.id, true)}
                        className="ui-btn ui-btn-primary touch-target flex-1"
                      >
                        ▶ Watch
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLoadExample(tpl.id, false)}
                        className="ui-btn touch-target flex-1"
                      >
                        Edit
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ANIMATED TACTICAL STAMPS */}
        {tab === 'stamps' && (
          <div className="space-y-3">
            <p className="ui-hint">
              Drop a complete, timing-synced hockey pattern onto the rink — players, curved routes, passes, and shots all wired up and undoable.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {TACTICAL_STAMPS.map(stamp => (
                <article
                  key={stamp.id}
                  className="ui-card flex flex-col justify-between gap-3 p-4 transition-all hover:border-sky-400/30"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="ui-title">{stamp.title}</h3>
                      <span className="rounded-full border border-sky-400/25 bg-sky-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                        {stamp.badge}
                      </span>
                    </div>
                    <p className="text-[13px] leading-snug text-slate-300">{stamp.summary}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => void handleApplyStamp(stamp.id, true)}
                      className="ui-btn ui-btn-primary touch-target flex-1"
                    >
                      ▶ Watch
                    </button>
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => void handleApplyStamp(stamp.id, false)}
                      className="ui-btn touch-target flex-1"
                    >
                      Stamp
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: POLISH & INSTANT VARIATIONS */}
        {tab === 'variations' && (
          <div className="space-y-4">
            <section className="ui-card space-y-2.5 border-sky-400/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="ui-title">One-click auto-sync &amp; polish</h3>
                  <p className="ui-hint mt-0.5">
                    Snaps passes to moving receivers in stride, separates stacked players, clamps off-ice points, and ensures a valid puck carrier.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    commands.polishDrill();
                    onClose();
                  }}
                  className="ui-btn ui-btn-primary touch-target shrink-0 px-4"
                >
                  Fix &amp; polish now
                </button>
              </div>
            </section>

            <section className="space-y-2">
              <p className="ui-label">Instant drill variations</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="ui-card flex flex-col justify-between gap-3 p-3.5">
                  <div>
                    <h4 className="ui-subtitle">Mirror wings (Top ↔ Bottom)</h4>
                    <p className="ui-hint mt-1">Run the exact same drill off the opposite boards.</p>
                  </div>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      commands.mirrorDrill('horizontal');
                      onClose();
                    }}
                    className="ui-btn touch-target w-full"
                  >
                    Mirror wings
                  </button>
                </div>

                <div className="ui-card flex flex-col justify-between gap-3 p-3.5">
                  <div>
                    <h4 className="ui-subtitle">Flip ends (Left ↔ Right)</h4>
                    <p className="ui-hint mt-1">Attack the opposite net while keeping every route synced.</p>
                  </div>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      commands.mirrorDrill('vertical');
                      onClose();
                    }}
                    className="ui-btn touch-target w-full"
                  >
                    Flip ends
                  </button>
                </div>

                <div className="ui-card flex flex-col justify-between gap-3 p-3.5">
                  <div>
                    <h4 className="ui-subtitle">Add defender pressure</h4>
                    <p className="ui-hint mt-1">
                      Inserts an active angling defender into the primary passing or shooting lane.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      commands.addDefenderPressure();
                      onClose();
                    }}
                    className="ui-btn touch-target w-full"
                  >
                    + Add defender
                  </button>
                </div>

                <div className="ui-card flex flex-col justify-between gap-3 p-3.5">
                  <div>
                    <h4 className="ui-subtitle">Convert to half-ice station</h4>
                    <p className="ui-hint mt-1">
                      Compresses the drill into the offensive zone with center bumper dividers.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      commands.convertToHalfIceStation();
                      onClose();
                    }}
                    className="ui-btn touch-target w-full"
                  >
                    Make half-ice station
                  </button>
                </div>

                <div className="ui-card flex flex-col justify-between gap-3 p-3.5 sm:col-span-2">
                  <div>
                    <h4 className="ui-subtitle">Add 2nd continuous wave</h4>
                    <p className="ui-hint mt-1">
                      Mirrors a simultaneous second attacking wave + corner puck pile for high-rep continuous flow.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      commands.addContinuousSecondWave();
                      onClose();
                    }}
                    className="ui-btn touch-target w-full"
                  >
                    + Add 2nd wave
                  </button>
                </div>
              </div>
            </section>

            <section className="ui-card space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="ui-title">Whiteboard zones &amp; callouts</h3>
                  <p className="ui-hint mt-0.5">
                    Drop shaded coverage zones or text callouts onto the ice — rendered in both 2D and 3D.
                  </p>
                </div>
                {(state.drill.annotations?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => commands.clearAnnotations()}
                    className="ui-btn touch-target h-9 px-3 text-[12px] text-red-300"
                  >
                    Clear ({state.drill.annotations?.length})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    commands.addAnnotation({ kind: 'zone', x: 825, y: 212, width: 135, height: 115, label: 'High Danger Slot', color: '#ef4444' });
                    onClose();
                  }}
                  className="ui-btn touch-target text-[12px]"
                >
                  + Danger slot zone
                </button>
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    commands.addAnnotation({ kind: 'zone', x: 750, y: 212, width: 220, height: 70, label: 'Royal Road', color: '#38bdf8' });
                    onClose();
                  }}
                  className="ui-btn touch-target text-[12px]"
                >
                  + Royal road zone
                </button>
                <button
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    commands.addAnnotation({ kind: 'callout', x: 875, y: 170, label: 'Screen & Tip!', color: '#f59e0b' });
                    onClose();
                  }}
                  className="ui-btn touch-target text-[12px]"
                >
                  + Screen callout
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={calloutText}
                  onChange={e => setCalloutText(e.target.value)}
                  maxLength={32}
                  aria-label="Custom whiteboard callout text"
                  placeholder="Custom callout (e.g. F1 seals wall)…"
                  className="ui-input touch-target flex-1"
                />
                <button
                  type="button"
                  disabled={!editable || !calloutText.trim()}
                  onClick={() => {
                    commands.addAnnotation({
                      kind: 'callout',
                      x: 680,
                      y: 120,
                      label: calloutText.trim(),
                      color: '#38bdf8',
                    });
                    setCalloutText('');
                    onClose();
                  }}
                  className="ui-btn ui-btn-primary touch-target px-4"
                >
                  Add
                </button>
              </div>
            </section>

            <section className="ui-card space-y-2.5 p-4">
              <div>
                <h3 className="ui-title">Scale tempo by age group</h3>
                <p className="ui-hint mt-0.5">
                  Adjusts skating speed, pass pacing, and adds age-appropriate coaching cues.
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Age group tempo">
                {AGE_PACES.map(option => (
                  <button
                    key={option.value}
                    type="button"
                    disabled={!editable}
                    aria-pressed={currentPace === option.value}
                    onClick={() => commands.scaleDrillTempo(option.value)}
                    title={option.hint}
                    className="ui-chip touch-target min-w-[56px]"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </Sheet>
  );
}
