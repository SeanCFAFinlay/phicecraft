// ============================================================================
// PRACTICE SESSION PLANNER
//
// Full-featured multi-drill practice builder for coaches.
// Combines drills into 50/60/80-min practice plans with timeline visualization,
// station splits (ADM model), equipment aggregation, and print/export tools.
// ============================================================================

import { useState, useMemo, useEffect, useRef } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { DRILL_TEMPLATES } from '@/data/templates/registry';
import {
  loadPracticeSessions,
  upsertPracticeSession,
  deletePracticeSession,
  createBlankPracticeSession,
  calculatePracticeMetrics,
  createBlockFromTemplate,
  createBlockFromDrill,
  createCustomBlock,
} from '@/domain/practice/practiceStore';
import type { PracticeSession, PracticeBlock } from '@/domain/practice/types';
import type { AgeBand, DrillCategory, DrillDocumentV3, RinkArea } from '@/domain/v3/types';
import {
  recommendDrills,
  type RecommendationCriteria,
} from '@/domain/recommendation/recommendationEngine';
import { getRepository } from '@/persistence';
import {
  validateBundlePayload,
  restorePracticeBundle,
} from '@/domain/practice/practiceBundle';
import { describeUsage, summariseUsage } from '@/domain/practice/drillHistory';
import { loadDrillVideos, normaliseVideoUrl, videoForBlock, videoSiteName } from '@/domain/practice/drillVideos';
import { copySessionToDay, isScheduled } from '@/domain/practice/practiceCalendar';
import { buildPracticeUrl } from '@/features/share/practiceLink';
import { MAX_SHARE_URL_LENGTH, shareUrl } from '@/features/share/shareLink';
import { buildExportPayload } from '@/persistence/exportService';
import { PracticeCalendar } from './PracticeCalendar';
import { PracticeRunner } from './PracticeRunner';
import { PracticeBuilder } from './PracticeBuilder';
import { AgeCheckPanel } from './AgeCheckPanel';
import {
  printPracticePlan,
  copyPracticePlanText,
  copyPracticePlanMarkdown,
  exportPracticePlanJson,
} from '@/ui/exportPracticePlan';


const TARGET_PRESETS = [45, 50, 60, 75, 80, 90];

export function PracticePage({ isOpen }: { isOpen?: boolean } = {}) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();

  const [sessions, setSessions] = useState<PracticeSession[]>(() => loadPracticeSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const list = loadPracticeSessions();
    return list[0]?.id || '';
  });

  const [isAddingDrill, setIsAddingDrill] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [drillPickerTab, setDrillPickerTab] = useState<'templates' | 'personal'>('templates');
  const [personalDrills, setPersonalDrills] = useState<DrillDocumentV3[]>([]);
  const [drillSearch, setDrillSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [copyMdFeedback, setCopyMdFeedback] = useState(false);
  const [isRunnerOpen, setIsRunnerOpen] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [smartMatchEnabled, setSmartMatchEnabled] = useState(true);
  const [criteriaAgeBand, setCriteriaAgeBand] = useState<AgeBand | 'all'>('all');
  const [criteriaRinkArea, setCriteriaRinkArea] = useState<RinkArea | 'all'>('all');
  const [criteriaGoalies, setCriteriaGoalies] = useState<number | 'all'>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAddingDrill && drillPickerTab === 'personal') {
      getRepository()
        .readAllDocumentsV3()
        .then(res => {
          if (res.ok) {
            setPersonalDrills(res.value);
          }
        })
        .catch(() => {});
    }
  }, [isAddingDrill, drillPickerTab]);

  const activeSession = useMemo(() => {
    return sessions.find(s => s.id === activeSessionId) || sessions[0] || null;
  }, [sessions, activeSessionId]);

  const metrics = useMemo(() => {
    return activeSession ? calculatePracticeMetrics(activeSession) : null;
  }, [activeSession]);

  // Read again when the runner closes: that is when runs get added.
  const usage = useMemo(() => (isRunnerOpen ? null : summariseUsage()), [isRunnerOpen]);
  const drillVideos = useMemo(() => loadDrillVideos(), []);

  const open = isOpen ?? (state.ui.openSheet === 'practice');
  const close = () => dispatch({ type: 'CLOSE_SHEET' });

  const updateActiveSession = (updated: PracticeSession) => {
    upsertPracticeSession(updated);
    setSessions(loadPracticeSessions());
  };

  const showMessage = (text: string, isError = false) => {
    setImportMessage({ text, isError });
    setTimeout(() => setImportMessage(null), 5000);
  };

  const handleCreateNew = (targetMin: number = 60, day?: string) => {
    const blank = createBlankPracticeSession(targetMin, `Practice Plan (${targetMin} min)`);
    const newSession = day ? { ...blank, date: day } : blank;
    upsertPracticeSession(newSession);
    setSessions(loadPracticeSessions());
    setActiveSessionId(newSession.id);
  };

  const handleDeleteActive = () => {
    if (!activeSession) return;
    if (confirm(`Delete "${activeSession.title}"?`)) {
      deletePracticeSession(activeSession.id);
      const remaining = loadPracticeSessions();
      setSessions(remaining);
      setActiveSessionId(remaining[0]?.id || '');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const validation = validateBundlePayload(json);
      if (!validation.ok) {
        setImportMessage({ text: `Import error: ${validation.error}`, isError: true });
        setTimeout(() => setImportMessage(null), 5000);
        return;
      }
      const restored = restorePracticeBundle(validation.bundle);
      if (!loadPracticeSessions().some(session => session.id === restored.session.id)) {
        setImportMessage({ text: 'Import could not be saved on this device. Free space and try again.', isError: true });
        setTimeout(() => setImportMessage(null), 5000);
        return;
      }
      setSessions(loadPracticeSessions());
      setActiveSessionId(restored.session.id);
      setImportMessage({ text: `Successfully imported "${restored.session.title}"`, isError: false });
      setTimeout(() => setImportMessage(null), 4000);
    } catch (err) {
      setImportMessage({
        text: `Failed to import plan: ${err instanceof Error ? err.message : String(err)}`,
        isError: true,
      });
      setTimeout(() => setImportMessage(null), 5000);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddBlockFromTemplate = (templateId: string) => {
    const tpl = DRILL_TEMPLATES.find(t => t.id === templateId);
    if (!tpl || !activeSession) return;

    const block = createBlockFromTemplate(tpl);
    const updated: PracticeSession = {
      ...activeSession,
      blocks: [...activeSession.blocks, block],
    };
    updateActiveSession(updated);
    setIsAddingDrill(false);
    setDrillSearch('');
  };

  const handleAddBlockFromPersonalDrill = (drill: DrillDocumentV3) => {
    if (!activeSession) return;
    const block = createBlockFromDrill(drill);
    const updated: PracticeSession = {
      ...activeSession,
      blocks: [...activeSession.blocks, block],
    };
    updateActiveSession(updated);
    setIsAddingDrill(false);
    setDrillSearch('');
  };

  const handleAddCustomBlock = () => {
    if (!activeSession) return;
    const newBlock = createCustomBlock('Custom Drill / Station', 10);
    const updated: PracticeSession = {
      ...activeSession,
      blocks: [...activeSession.blocks, newBlock],
    };
    updateActiveSession(updated);
    setEditingBlockId(newBlock.id);
  };

  const handleRemoveBlock = (blockId: string) => {
    if (!activeSession) return;
    const updated: PracticeSession = {
      ...activeSession,
      blocks: activeSession.blocks.filter(b => b.id !== blockId),
    };
    updateActiveSession(updated);
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    if (!activeSession) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= activeSession.blocks.length) return;

    const blocks = [...activeSession.blocks];
    const [moved] = blocks.splice(index, 1);
    blocks.splice(targetIdx, 0, moved);

    updateActiveSession({ ...activeSession, blocks });
  };

  const handleDurationChange = (blockId: string, deltaMinutes: number) => {
    if (!activeSession) return;
    const updated: PracticeSession = {
      ...activeSession,
      blocks: activeSession.blocks.map(b => {
        if (b.id !== blockId) return b;
        const newDur = Math.max(2, Math.min(60, b.durationMinutes + deltaMinutes));
        return { ...b, durationMinutes: newDur };
      }),
    };
    updateActiveSession(updated);
  };

  const handleCopyToDays = (days: string[]): boolean => {
    if (!activeSession) return false;
    const saved = days.every(day => upsertPracticeSession(copySessionToDay(activeSession, day)));
    setSessions(loadPracticeSessions());
    if (!saved) showMessage('Some copies could not be saved on this device. Free space and try again.', true);
    return saved;
  };

  const handleBlockVideo = (blockId: string, text: string) => {
    if (!activeSession) return;
    const videoUrl = normaliseVideoUrl(text) ?? undefined;
    if (text.trim() && !videoUrl) {
      showMessage('That does not look like a web link. Copy it from YouTube and paste it again.', true);
      return;
    }
    if (activeSession.blocks.find(b => b.id === blockId)?.videoUrl === videoUrl) return;
    updateActiveSession({
      ...activeSession,
      blocks: activeSession.blocks.map(b => (b.id === blockId ? { ...b, videoUrl } : b)),
    });
  };

  const handleShareLink = async () => {
    if (!activeSession) return;
    const url = await buildPracticeUrl(activeSession, `${window.location.origin}${window.location.pathname}`);
    if (url.length > MAX_SHARE_URL_LENGTH) {
      showMessage('This practice has too many of your own drills to fit in a link. Use Export JSON and send the file.', true);
      return;
    }
    const outcome = await shareUrl(url, activeSession.title);
    if (outcome === 'copied') showMessage('Practice link copied. Paste it into a text or the team chat.');
    if (outcome === 'failed') showMessage('The link could not be shared from this browser.', true);
  };

  const handleLoadDrillOnIce = async (block: PracticeBlock, options?: { loopAndPlay?: boolean }) => {
    setIsRunnerOpen(false);
    close();
    if (block.drillId) {
      const isTemplate = DRILL_TEMPLATES.some(t => t.id === block.drillId);
      if (isTemplate) {
        await commands.useTemplate(block.drillId);
      } else {
        // A practice from someone else can hold a drill this device never had.
        const own = block.pinnedRevision ? await getRepository().read(block.drillId) : null;
        if (own && !own.ok && block.pinnedRevision) {
          await commands.prepareImport(JSON.stringify(buildExportPayload([block.pinnedRevision], false, Date.now())));
          return;
        }
        await commands.loadDrill(block.drillId);
      }
    }
    if (options?.loopAndPlay) {
      commands.setPlaybackLoop(true);
      commands.requestPlaybackStart();
    }
  };

  const handleCopyClipboard = async () => {
    if (!activeSession) return;
    const ok = await copyPracticePlanText(activeSession);
    if (ok) {
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!activeSession) return;
    const ok = await copyPracticePlanMarkdown(activeSession);
    if (ok) {
      setCopyMdFeedback(true);
      setTimeout(() => setCopyMdFeedback(false), 2000);
    }
  };

  // Filter templates for the drill picker
  const filteredTemplates = useMemo(() => {
    return DRILL_TEMPLATES.filter(tpl => {
      const q = drillSearch.toLowerCase().trim();
      const matchesText = !q ||
        tpl.document.metadata.title.toLowerCase().includes(q) ||
        tpl.document.metadata.summary.toLowerCase().includes(q) ||
        tpl.document.metadata.categories.some(c => c.toLowerCase().includes(q));

      const matchesCat = selectedCategory === 'all' ||
        tpl.document.metadata.categories.includes(selectedCategory as never);

      return matchesText && matchesCat;
    });
  }, [drillSearch, selectedCategory]);

  const filteredPersonalDrills = useMemo(() => {
    return personalDrills.filter(drill => {
      const q = drillSearch.toLowerCase().trim();
      const meta = drill.metadata;
      const matchesText =
        !q ||
        meta.title.toLowerCase().includes(q) ||
        meta.summary.toLowerCase().includes(q) ||
        meta.categories.some(c => c.toLowerCase().includes(q));

      const matchesCat =
        selectedCategory === 'all' ||
        meta.categories.includes(selectedCategory as never);

      return matchesText && matchesCat;
    });
  }, [personalDrills, drillSearch, selectedCategory]);

  const templateCandidateDocs = useMemo(() => DRILL_TEMPLATES.map(t => t.document), []);

  const scoredTemplates = useMemo(() => {
    if (!smartMatchEnabled) return null;
    const criteria: RecommendationCriteria = {
      query: drillSearch || undefined,
      categories: selectedCategory === 'all' ? undefined : [selectedCategory as DrillCategory],
      rinkArea: criteriaRinkArea === 'all' ? undefined : criteriaRinkArea,
      ageBand: criteriaAgeBand === 'all' ? undefined : criteriaAgeBand,
      goalieCount: criteriaGoalies === 'all' ? undefined : criteriaGoalies,
      maxMinutes: metrics?.remainingMinutes && metrics.remainingMinutes > 0 ? metrics.remainingMinutes : undefined,
    };
    return recommendDrills(templateCandidateDocs, criteria, 50);
  }, [smartMatchEnabled, drillSearch, selectedCategory, criteriaRinkArea, criteriaAgeBand, criteriaGoalies, metrics?.remainingMinutes, templateCandidateDocs]);

  const scoredPersonal = useMemo(() => {
    if (!smartMatchEnabled || personalDrills.length === 0) return null;
    const criteria: RecommendationCriteria = {
      query: drillSearch || undefined,
      categories: selectedCategory === 'all' ? undefined : [selectedCategory as DrillCategory],
      rinkArea: criteriaRinkArea === 'all' ? undefined : criteriaRinkArea,
      ageBand: criteriaAgeBand === 'all' ? undefined : criteriaAgeBand,
      goalieCount: criteriaGoalies === 'all' ? undefined : criteriaGoalies,
      maxMinutes: metrics?.remainingMinutes && metrics.remainingMinutes > 0 ? metrics.remainingMinutes : undefined,
    };
    return recommendDrills(personalDrills, criteria, 50);
  }, [smartMatchEnabled, personalDrills, drillSearch, selectedCategory, criteriaRinkArea, criteriaAgeBand, criteriaGoalies, metrics?.remainingMinutes]);

  const topSuggestedDrill = useMemo(() => {
    if (!metrics || metrics.remainingMinutes <= 0) return null;
    const criteria: RecommendationCriteria = {
      maxMinutes: metrics.remainingMinutes,
      ageBand: activeSession?.ageBand,
      goalieCount: criteriaGoalies === 'all' ? undefined : criteriaGoalies,
      rinkArea: criteriaRinkArea === 'all' ? undefined : criteriaRinkArea,
    };
    const results = recommendDrills(templateCandidateDocs, criteria, 3);
    const existingTitles = new Set(activeSession?.blocks.map(b => b.title) || []);
    const candidate = results.find(r => !existingTitles.has(r.drill.metadata.title));
    return candidate ?? results[0] ?? null;
  }, [metrics, templateCandidateDocs, activeSession?.blocks, activeSession?.ageBand, criteriaGoalies, criteriaRinkArea]);

  return (
    <>
      <Sheet
        open={open}
        title="Practice plans"
        description="Plan complete practices, station splits, timelines and equipment"
        onClose={close}
        size="full"
      >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 pb-20 safe-bottom">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => setIsRunnerOpen(true)}
              disabled={!activeSession || activeSession.blocks.length === 0}
              className="ui-btn touch-target"
            >
              Run practice
            </button>
            <button
              type="button"
              onClick={() => setShowCalendar(value => !value)}
              aria-expanded={showCalendar}
              className="ui-btn touch-target"
            >
              Calendar
            </button>
            <button
              type="button"
              onClick={() => void handleShareLink()}
              disabled={!activeSession || activeSession.blocks.length === 0}
              className="ui-btn touch-target"
            >
              Share link
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ui-btn touch-target"
            >
              Import plan
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setIsBuilding(value => !value)}
              aria-expanded={isBuilding}
              className="ui-btn ui-btn-primary touch-target"
            >
              Build a practice
            </button>
            <button
              type="button"
              onClick={() => handleCreateNew(60)}
              className="ui-btn touch-target"
            >
              New blank plan
            </button>
          </div>
        </div>

        {importMessage && (
          <div
            className={`flex items-center justify-between rounded-xl border p-3 text-[13px] font-semibold ${
              importMessage.isError
                ? 'border-red-500/50 bg-red-500/10 text-red-300'
                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            <span>{importMessage.text}</span>
            <button
              type="button"
              onClick={() => setImportMessage(null)}
              aria-label="Dismiss message"
              className="ui-btn ui-btn-quiet min-h-[32px] px-2"
            >
              ✕
            </button>
          </div>
        )}

        {isBuilding && (
          <PracticeBuilder
            onCancel={() => setIsBuilding(false)}
            onCreate={session => {
              upsertPracticeSession(session);
              setSessions(loadPracticeSessions());
              setActiveSessionId(session.id);
              setIsBuilding(false);
              setImportMessage({ text: `Built "${session.title}" - ${session.blocks.length} drills. Adjust anything below.`, isError: false });
              setTimeout(() => setImportMessage(null), 5000);
            }}
          />
        )}

        {showCalendar && (
          <PracticeCalendar
            sessions={sessions}
            active={activeSession}
            onOpen={id => {
              setActiveSessionId(id);
              setShowCalendar(false);
            }}
            onCreate={day => {
              handleCreateNew(60, day);
              setShowCalendar(false);
            }}
            onCopy={handleCopyToDays}
          />
        )}

        {/* Practice Plan Selector Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="ui-label shrink-0">Plans</span>
          {sessions.map(s => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSessionId(s.id)}
              aria-pressed={s.id === activeSession?.id}
              className="ui-chip touch-target shrink-0"
            >
              {isScheduled(s) && `${new Date(`${s.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · `}
              {s.title} · {s.targetMinutes} min
            </button>
          ))}
        </div>

        {activeSession && metrics && (
          <>
            {/* Session Settings & Metadata */}
            <div className="ui-card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="ui-label block">
                  Plan title
                </label>
                <input
                  aria-label="Plan title"
                  type="text"
                  value={activeSession.title}
                  onChange={e => updateActiveSession({ ...activeSession, title: e.target.value })}
                  className="ui-input mt-1"
                />
              </div>

              <div>
                <label className="ui-label block">
                  Team or age group
                </label>
                <input
                  aria-label="Team or age group"
                  type="text"
                  value={activeSession.team}
                  onChange={e => updateActiveSession({ ...activeSession, team: e.target.value })}
                  className="ui-input mt-1"
                />
              </div>

              <div>
                <span className="ui-label block">
                  Ice time
                </span>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {TARGET_PRESETS.map(min => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => updateActiveSession({ ...activeSession, targetMinutes: min })}
                      aria-pressed={activeSession.targetMinutes === min}
                      className="ui-chip px-2.5"
                    >
                      {min}m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="ui-label block">Date and start time</span>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="date"
                    aria-label="Date"
                    value={activeSession.date || ''}
                    onChange={e => updateActiveSession({ ...activeSession, date: e.target.value })}
                    className="ui-input min-w-0 flex-1"
                  />
                  <input
                    type="time"
                    aria-label="Start time"
                    value={activeSession.startTime || ''}
                    onChange={e => updateActiveSession({ ...activeSession, startTime: e.target.value || undefined })}
                    className="ui-input min-w-0 flex-1"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="ui-label block">
                  Focus
                </label>
                <input
                  aria-label="Focus"
                  type="text"
                  value={activeSession.focus || ''}
                  placeholder="e.g. Neutral zone angling, passing precision, and quick breakout support"
                  onChange={e => updateActiveSession({ ...activeSession, focus: e.target.value })}
                  className="ui-input mt-1"
                />
              </div>
            </div>

            {/* Timeline Progress Bar & Duration Meter */}
            <div className="ui-card">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-2">
                  <h3 className="ui-title">Timeline</h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${
                      metrics.status === 'exact'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : metrics.status === 'under'
                        ? 'border-app-cyan/40 bg-app-cyan/15 text-app-cyan'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {metrics.totalMinutes} of {metrics.targetMinutes} min
                    {metrics.remainingMinutes > 0
                      ? ` · ${metrics.remainingMinutes} min left`
                      : metrics.remainingMinutes < 0
                      ? ` · ${Math.abs(metrics.remainingMinutes)} min over`
                      : ' · fits exactly'}
                  </span>
                </div>

                <div className="ui-hint flex items-center gap-2">
                  <span>{activeSession.blocks.length} {activeSession.blocks.length === 1 ? 'drill' : 'drills'}</span>
                </div>
              </div>

              {/* Graphical Gantt Bar */}
              <div className="mt-1 flex h-6 w-full overflow-hidden rounded-xl border border-app-border bg-white/5">
                {activeSession.blocks.map((block, i) => {
                  const pct = (block.durationMinutes / (metrics.targetMinutes || 60)) * 100;
                  const colors = [
                    'bg-cyan-600',
                    'bg-emerald-600',
                    'bg-indigo-600',
                    'bg-amber-600',
                    'bg-rose-600',
                    'bg-teal-600',
                  ];
                  const barColor = colors[i % colors.length];

                  return (
                    <div
                      key={block.id}
                      style={{ width: `${pct}%` }}
                      className={`relative flex items-center justify-center border-r border-[#0b1723] px-1 text-[10px] font-semibold text-white ${barColor} overflow-hidden whitespace-nowrap`}
                      title={`${block.title}: ${block.durationMinutes} min`}
                    >
                      <span className="truncate">{block.durationMinutes}m</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Coaching Intelligence & ADM Station Assessment */}
            <div className="ui-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="ui-title">
                        Plan check
                      </h3>
                    </div>
                    <p className="ui-hint mt-0.5">
                      {metrics.remainingMinutes > 0 ? (
                        <>
                          <span className="font-semibold text-app-cyan">{metrics.remainingMinutes} min of ice left</span> in this {metrics.targetMinutes}-minute slot.
                        </>
                      ) : metrics.remainingMinutes === 0 ? (
                        <>
                          <span className="font-semibold text-emerald-300">Uses all {metrics.targetMinutes} minutes</span> of the ice slot.
                        </>
                      ) : (
                        <>
                          <span className="font-semibold text-amber-300">{Math.abs(metrics.remainingMinutes)} min over</span> the ice slot.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {topSuggestedDrill && metrics.remainingMinutes > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="ui-hint hidden sm:inline">
                      Suggested: <strong className="text-white">{topSuggestedDrill.drill.metadata.title}</strong> ({topSuggestedDrill.drill.metadata.durationMinutes}m)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddBlockFromTemplate(topSuggestedDrill.drill.id)}
                      className="ui-btn touch-target"
                    >
                      Add suggested drill
                    </button>
                  </div>
                )}
              </div>

              <AgeCheckPanel
                session={activeSession}
                onAgeChange={ageBand => updateActiveSession({ ...activeSession, ageBand })}
              />
            </div>

            {/* Drill Blocks Section */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="ui-title">
                  Drills
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingDrill(true)}
                    className="ui-btn ui-btn-primary touch-target"
                  >
                    Add drill from playbook
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustomBlock}
                    className="ui-btn touch-target"
                  >
                    Add custom block
                  </button>
                </div>
              </div>

              {activeSession.blocks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-app-border p-8 text-center">
                  <p className="ui-subtitle">No drills in this plan yet.</p>
                  <p className="ui-hint mt-1">
                    Choose “Add drill from playbook” to pick drills.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {(() => {
                    let cumulativeMin = 0;
                    return activeSession.blocks.map((block, idx) => {
                      const startM = cumulativeMin;
                      const endM = cumulativeMin + block.durationMinutes;
                      cumulativeMin = endM;

                      return (
                        <div
                          key={block.id}
                          className="ui-card relative flex flex-col gap-2.5 overflow-hidden"
                        >
                          <div className="absolute bottom-0 left-0 top-0 w-1 bg-app-cyan/70" />
                          <div className="flex flex-wrap items-center justify-between gap-2.5 pl-1.5">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="rounded-lg border border-app-border bg-white/5 px-2 py-0.5 font-mono text-[12px] font-semibold text-app-cyan">
                                {String(startM).padStart(2, '0')}:00 – {String(endM).padStart(2, '0')}:00
                              </span>
                              <span className="ui-subtitle text-[14px]">
                                {idx + 1}. {block.title}
                              </span>
                              {block.stationSplit && block.stationSplit !== 'full' && (
                                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-amber-300">
                                  {block.stationSplit.replace('_', ' ')}
                                </span>
                              )}
                              <span className="rounded-full border border-app-border bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white/70">
                                {block.rinkArea}
                              </span>
                              {block.pinnedRevision && (
                                <span
                                  className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300"
                                  title={`Pinned drill revision: ${block.pinnedRevision.metadata.title}`}
                                >
                                  Pinned
                                </span>
                              )}
                            </div>

                            {/* Duration & Reordering Controls */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDurationChange(block.id, -2)}
                                aria-label="Decrease drill duration"
                                className="ui-btn touch-target h-8 w-8 min-h-0 px-0"
                              >
                                –
                              </button>
                              <span className="min-w-[44px] text-center font-mono text-[13px] font-semibold text-app-text">
                                {block.durationMinutes} min
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDurationChange(block.id, 2)}
                                aria-label="Increase drill duration"
                                className="ui-btn touch-target h-8 w-8 min-h-0 px-0"
                              >
                                +
                              </button>

                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveBlock(idx, -1)}
                                aria-label="Move drill up"
                                className="ui-btn touch-target h-8 w-8 min-h-0 px-0"
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                disabled={idx === activeSession.blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                aria-label="Move drill down"
                                className="ui-btn touch-target h-8 w-8 min-h-0 px-0"
                              >
                                ▼
                              </button>

                              <button
                                type="button"
                                onClick={() => handleLoadDrillOnIce(block)}
                                className="ui-btn touch-target"
                              >
                                Open on ice
                              </button>

                              <button
                                type="button"
                                onClick={() => setEditingBlockId(editingBlockId === block.id ? null : block.id)}
                                aria-label={`Edit ${block.title}`}
                                aria-pressed={editingBlockId === block.id}
                                className="ui-chip touch-target rounded-xl"
                              >
                                {editingBlockId === block.id ? 'Done' : 'Edit'}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(block.id)}
                                aria-label="Remove drill from practice"
                                className="ui-btn ui-btn-quiet touch-target h-8 w-8 min-h-0 px-0 hover:text-red-300"
                              >
                                ✕
                              </button>
                            </div>
                          </div>

                          {editingBlockId === block.id && (
                            <div className="mt-1 flex flex-col gap-3 rounded-xl border border-app-border bg-black/20 p-3.5">
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                  <label className="ui-label block">
                                    Block title
                                  </label>
                                  <input
                                    aria-label="Block title"
                                    type="text"
                                    value={block.title}
                                    onChange={e => {
                                      const updated = activeSession.blocks.map(b =>
                                        b.id === block.id ? { ...b, title: e.target.value } : b
                                      );
                                      updateActiveSession({ ...activeSession, blocks: updated });
                                    }}
                                    className="ui-input mt-1"
                                  />
                                </div>
                                <div>
                                  <label className="ui-label block">
                                    Rink area
                                  </label>
                                  <select
                                    aria-label="Rink area"
                                    value={block.rinkArea}
                                    onChange={e => {
                                      const updated = activeSession.blocks.map(b =>
                                        b.id === block.id ? { ...b, rinkArea: e.target.value as PracticeBlock['rinkArea'] } : b
                                      );
                                      updateActiveSession({ ...activeSession, blocks: updated });
                                    }}
                                    className="ui-input mt-1"
                                  >
                                    <option value="full">Full ice</option>
                                    <option value="half">Half ice</option>
                                    <option value="third">Third ice</option>
                                    <option value="quarter">Quarter ice</option>
                                    <option value="station">Station</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="ui-label block">
                                    Station split
                                  </label>
                                  <select
                                    aria-label="Station split"
                                    value={block.stationSplit || 'full'}
                                    onChange={e => {
                                      const updated = activeSession.blocks.map(b =>
                                        b.id === block.id ? { ...b, stationSplit: e.target.value as PracticeBlock['stationSplit'] } : b
                                      );
                                      updateActiveSession({ ...activeSession, blocks: updated });
                                    }}
                                    className="ui-input mt-1"
                                  >
                                    <option value="full">Full ice (one activity)</option>
                                    <option value="station_a">Station A</option>
                                    <option value="station_b">Station B</option>
                                    <option value="station_c">Station C</option>
                                    <option value="third_adm">3 stations</option>
                                    <option value="half_cross">Half ice / cross-ice</option>
                                    <option value="four_quadrants">4 quadrants</option>
                                    <option value="six_stations">6 stations</option>
                                  </select>
                                </div>
                              </div>

                              {block.stationSplit && block.stationSplit !== 'full' && (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <div>
                                    <label className="ui-label block">
                                      Rotations
                                    </label>
                                    <input
                                      aria-label="Rotations"
                                      type="number"
                                      min={1}
                                      max={10}
                                      value={block.rotations || 1}
                                      onChange={e => {
                                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                                        const updated = activeSession.blocks.map(b =>
                                          b.id === block.id ? { ...b, rotations: val } : b
                                        );
                                        updateActiveSession({ ...activeSession, blocks: updated });
                                      }}
                                      className="ui-input mt-1"
                                    />
                                  </div>
                                  <div>
                                    <label className="ui-label block">
                                      Changeover (minutes)
                                    </label>
                                    <input
                                      aria-label="Changeover (minutes)"
                                      type="number"
                                      min={0}
                                      max={10}
                                      value={block.changeoverMinutes ?? 1}
                                      onChange={e => {
                                        const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                        const updated = activeSession.blocks.map(b =>
                                          b.id === block.id ? { ...b, changeoverMinutes: val } : b
                                        );
                                        updateActiveSession({ ...activeSession, blocks: updated });
                                      }}
                                      className="ui-input mt-1"
                                    />
                                  </div>
                                </div>
                              )}

                              <div>
                                <label className="ui-label block">
                                  Summary and instructions
                                </label>
                                <textarea
                                  aria-label="Summary and instructions"
                                  rows={2}
                                  value={block.drillSummary || ''}
                                  onChange={e => {
                                    const updated = activeSession.blocks.map(b =>
                                      b.id === block.id ? { ...b, drillSummary: e.target.value } : b
                                    );
                                    updateActiveSession({ ...activeSession, blocks: updated });
                                  }}
                                  className="ui-input mt-1"
                                />
                              </div>

                              <div>
                                <label className="ui-label block">
                                  Coaching points (one per line)
                                </label>
                                <textarea
                                  aria-label="Coaching points (one per line)"
                                  rows={2}
                                  value={(block.coachingPoints || []).join('\n')}
                                  onChange={e => {
                                    const pts = e.target.value.split('\n').filter(Boolean);
                                    const updated = activeSession.blocks.map(b =>
                                      b.id === block.id ? { ...b, coachingPoints: pts } : b
                                    );
                                    updateActiveSession({ ...activeSession, blocks: updated });
                                  }}
                                  className="ui-input mt-1"
                                />
                              </div>

                              <div>
                                <label className="ui-label block" htmlFor={`video-${block.id}`}>
                                  Video link
                                </label>
                                <input
                                  id={`video-${block.id}`}
                                  type="text"
                                  inputMode="url"
                                  key={block.videoUrl ?? 'none'}
                                  defaultValue={block.videoUrl ?? ''}
                                  placeholder="Paste a YouTube link"
                                  onBlur={e => handleBlockVideo(block.id, e.target.value)}
                                  className="ui-input mt-1"
                                />
                              </div>
                            </div>
                          )}

                          {block.drillSummary && (
                            <p className="ui-hint pl-1.5">{block.drillSummary}</p>
                          )}

                          {(() => {
                            const video = videoForBlock(block, drillVideos);
                            if (!block.drillId && !video) return null;
                            return (
                              <div className="ui-hint flex flex-wrap items-center gap-3 pl-1.5 text-[12px]">
                                {block.drillId && <span>{describeUsage(usage?.get(block.drillId))}</span>}
                                {video && (
                                  <a
                                    href={video}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Video (${videoSiteName(video)}): ${block.title}`}
                                    className="touch-target inline-flex items-center font-semibold text-app-cyan underline"
                                  >
                                    Video ({videoSiteName(video)})
                                  </a>
                                )}
                              </div>
                            );
                          })()}

                          {block.coachingPoints && block.coachingPoints.length > 0 && (
                            <div className="ui-hint flex flex-wrap gap-x-4 gap-y-1 pl-1.5">
                              {block.coachingPoints.map((pt, pIdx) => (
                                <span key={pIdx} className="inline-flex items-center gap-1">
                                  <span className="text-app-cyan">•</span> {pt}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

            {/* Consolidated Equipment Checklist */}
            <div className="ui-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="ui-title">
                    Equipment
                  </h3>
                  <p className="ui-hint">
                    Everything to bring to the rink for this practice.
                  </p>
                </div>
                {Object.keys(metrics.peakConcurrentEquipment || {}).length > 0 && (
                  <span className="ui-hint">
                    Counts allow for stations running at the same time
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.keys(metrics.equipmentTotals).length === 0 ? (
                  <span className="ui-hint">Just a bucket of pucks.</span>
                ) : (
                  Object.entries(metrics.equipmentTotals).map(([kind, count]) => {
                    const peak = metrics.peakConcurrentEquipment?.[kind];
                    return (
                      <div
                        key={kind}
                        className="flex items-center gap-2 rounded-xl border border-app-border bg-white/5 px-3.5 py-1.5 text-[13px] text-app-text"
                      >
                        <span className="font-semibold text-app-cyan">{count}×</span>
                        <span className="font-semibold capitalize text-white/90">{kind}</span>
                        {peak !== undefined && peak !== count && (
                          <span className="text-[11px] text-white/50">
                            (up to {peak} at once)
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Action Buttons: Print, Export, Copy */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => printPracticePlan(activeSession, 'sheet')}
                  className="ui-btn touch-target"
                >
                  Print coaching sheet / PDF
                </button>
                <button
                  type="button"
                  onClick={() => printPracticePlan(activeSession, 'cards')}
                  className="ui-btn touch-target"
                >
                  Print cut-out cards
                </button>
                <button
                  type="button"
                  onClick={handleCopyClipboard}
                  className="ui-btn touch-target"
                >
                  {copyFeedback ? 'Copied' : 'Copy plan text'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="ui-btn touch-target"
                >
                  {copyMdFeedback ? 'Copied' : 'Copy as Markdown table'}
                </button>
                <button
                  type="button"
                  onClick={() => exportPracticePlanJson(activeSession)}
                  className="ui-btn touch-target"
                >
                  Export JSON
                </button>
              </div>

              <button
                type="button"
                onClick={handleDeleteActive}
                className="ui-btn ui-btn-danger touch-target"
              >
                Delete plan
              </button>
            </div>
          </>
        )}

        {/* Drill Picker Modal */}
        {isAddingDrill && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm safe-bottom">
            <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-2xl border border-app-border bg-[#0b1723] p-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-app-border pb-3">
                <h3 className="ui-title">Add drill to practice</h3>
                <button
                  type="button"
                  onClick={() => setIsAddingDrill(false)}
                  className="ui-btn touch-target"
                >
                  Close
                </button>
              </div>

              {/* Tabs: Playbook Templates vs Personal Drills */}
              <div className="mt-3 flex items-center gap-2 border-b border-app-border pb-2.5">
                <button
                  type="button"
                  onClick={() => setDrillPickerTab('templates')}
                  aria-pressed={drillPickerTab === 'templates'}
                  className="ui-chip touch-target rounded-xl"
                >
                  Playbook ({DRILL_TEMPLATES.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrillPickerTab('personal')}
                  aria-pressed={drillPickerTab === 'personal'}
                  className="ui-chip touch-target rounded-xl"
                >
                  My drills ({personalDrills.length})
                </button>
              </div>

              {/* Search & Category Filter */}
              <div className="mt-3 flex flex-col gap-2">
                <input
                  type="text"
                  placeholder={
                    drillPickerTab === 'templates'
                      ? 'Search the playbook by name or skill'
                      : 'Search your saved drills'
                  }
                  value={drillSearch}
                  onChange={e => setDrillSearch(e.target.value)}
                  className="ui-input"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {['all', 'warm-up', 'passing', 'small-area-game', 'transition', 'breakout', 'power-play'].map(
                    cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        aria-pressed={selectedCategory === cat}
                        className="ui-chip shrink-0 capitalize"
                      >
                        {cat.replace('-', ' ')}
                      </button>
                    )
                  )}
                </div>

                {/* Smart Recommendation Criteria Bar */}
                <div className="flex flex-col gap-2 rounded-xl border border-app-border bg-white/[0.03] p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="ui-subtitle">
                        Suggested for this plan
                      </span>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-white/80">
                      <input
                        type="checkbox"
                        checked={smartMatchEnabled}
                        onChange={e => setSmartMatchEnabled(e.target.checked)}
                        className="rounded accent-cyan-400"
                      />
                      Rank by fit
                    </label>
                  </div>

                  {smartMatchEnabled && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-app-border pt-2">
                      <span className="ui-label">Ice</span>
                      {(['all', 'full', 'half', 'station'] as const).map(area => (
                        <button
                          key={area}
                          type="button"
                          onClick={() => setCriteriaRinkArea(area)}
                          aria-pressed={criteriaRinkArea === area}
                          className="ui-chip min-h-[28px] px-2.5 capitalize"
                        >
                          {area === 'all' ? 'Any' : area}
                        </button>
                      ))}

                      <span className="ui-label ml-2">Goalies</span>
                      {(['all', 0, 1, 2] as const).map(g => (
                        <button
                          key={String(g)}
                          type="button"
                          onClick={() => setCriteriaGoalies(g)}
                          aria-pressed={criteriaGoalies === g}
                          className="ui-chip min-h-[28px] px-2.5"
                        >
                          {g === 'all' ? 'Any' : `${g} G`}
                        </button>
                      ))}

                      <span className="ui-label ml-2">Age</span>
                      {(['all', 'u9', 'u11', 'u13', 'u15', 'u18'] as const).map(age => (
                        <button
                          key={age}
                          type="button"
                          onClick={() => setCriteriaAgeBand(age)}
                          aria-pressed={criteriaAgeBand === age}
                          className="ui-chip min-h-[28px] px-2.5 uppercase"
                        >
                          {age === 'all' ? 'Any' : age}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Filtered / Scored Drill List */}
              <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
                {drillPickerTab === 'templates' ? (
                  smartMatchEnabled && scoredTemplates ? (
                    scoredTemplates.length === 0 ? (
                      <p className="ui-hint p-4 text-center">No playbook drills match these filters.</p>
                    ) : (
                      scoredTemplates.map(rec => {
                        const meta = rec.drill.metadata;
                        return (
                          <div
                            key={rec.drill.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-app-border bg-white/[0.03] p-3 transition-colors hover:border-app-cyan/40"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="ui-subtitle">{meta.title}</span>
                                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                  rec.matchPercentage >= 80
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                    : rec.matchPercentage >= 50
                                    ? 'border-app-cyan/40 bg-app-cyan/10 text-app-cyan'
                                    : 'border-app-border bg-white/5 text-white/70'
                                }`}>
                                  {rec.matchPercentage}% fit
                                </span>
                                <span className="rounded-full border border-app-border bg-white/5 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/70">
                                  {meta.rinkArea}
                                </span>
                                <span className="font-mono text-[12px] text-app-cyan">
                                  {meta.durationMinutes} min
                                </span>
                              </div>
                              <p className="ui-hint mt-1 line-clamp-1">
                                {meta.summary}
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {rec.factors.slice(0, 3).map((f, fi) => (
                                  <span
                                    key={fi}
                                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                      f.isPositive
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : 'bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {f.isPositive ? '✓' : '•'} {f.label}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddBlockFromTemplate(rec.drill.id)}
                              className="ui-btn touch-target shrink-0"
                            >
                              Add
                            </button>
                          </div>
                        );
                      })
                    )
                  ) : filteredTemplates.length === 0 ? (
                    <p className="ui-hint p-4 text-center">No playbook drills match.</p>
                  ) : (
                    filteredTemplates.map(tpl => {
                      const meta = tpl.document.metadata;
                      return (
                        <div
                          key={tpl.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-app-border bg-white/[0.03] p-3 transition-colors hover:border-app-cyan/40"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="ui-subtitle">{meta.title}</span>
                              <span className="rounded-full border border-app-border bg-white/5 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/70">
                                {meta.rinkArea}
                              </span>
                              <span className="font-mono text-[12px] text-app-cyan">
                                {meta.durationMinutes} min
                              </span>
                            </div>
                            <p className="ui-hint mt-1 line-clamp-2">
                              {meta.summary}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddBlockFromTemplate(tpl.id)}
                            className="ui-btn touch-target shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      );
                    })
                  )
                ) : filteredPersonalDrills.length === 0 ? (
                  <p className="ui-hint p-4 text-center">
                    {personalDrills.length === 0
                      ? 'No saved drills yet. Drills you save on the rink appear here.'
                      : 'None of your saved drills match.'}
                  </p>
                ) : smartMatchEnabled && scoredPersonal && scoredPersonal.length > 0 ? (
                  scoredPersonal.map(rec => {
                    const meta = rec.drill.metadata;
                    return (
                      <div
                        key={rec.drill.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-app-border bg-white/[0.03] p-3 transition-colors hover:border-app-cyan/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="ui-subtitle">{meta.title}</span>
                            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              rec.matchPercentage >= 80
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-app-cyan/40 bg-app-cyan/10 text-app-cyan'
                            }`}>
                              {rec.matchPercentage}% fit
                            </span>
                            <span className="rounded-full border border-app-border bg-white/5 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/70">
                              {meta.rinkArea}
                            </span>
                            <span className="font-mono text-[12px] text-app-cyan">
                              {meta.durationMinutes} min
                            </span>
                          </div>
                          <p className="ui-hint mt-1 line-clamp-1">
                            {meta.summary || 'Your saved drill.'}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {rec.factors.slice(0, 3).map((f, fi) => (
                              <span
                                key={fi}
                                className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                  f.isPositive
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {f.isPositive ? '✓' : '•'} {f.label}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddBlockFromPersonalDrill(rec.drill)}
                          className="ui-btn touch-target shrink-0"
                        >
                          Add
                        </button>
                      </div>
                    );
                  })
                ) : (
                  filteredPersonalDrills.map(drill => {
                    const meta = drill.metadata;
                    return (
                      <div
                        key={drill.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-app-border bg-white/[0.03] p-3 transition-colors hover:border-app-cyan/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="ui-subtitle">{meta.title}</span>
                            <span className="rounded-full border border-app-border bg-white/5 px-2 py-0.5 text-[11px] font-semibold capitalize text-white/70">
                              {meta.rinkArea}
                            </span>
                            <span className="font-mono text-[12px] text-app-cyan">
                              {meta.durationMinutes} min
                            </span>
                          </div>
                          <p className="ui-hint mt-1 line-clamp-2">
                            {meta.summary || 'Your saved drill.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddBlockFromPersonalDrill(drill)}
                          className="ui-btn touch-target shrink-0"
                        >
                          Add
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      </Sheet>

      {isRunnerOpen && activeSession && (
        <PracticeRunner
          session={activeSession}
          onClose={() => setIsRunnerOpen(false)}
          onOpenDrillOnIce={block => handleLoadDrillOnIce(block)}
          onLoopDrillOnIce={block => handleLoadDrillOnIce(block, { loopAndPlay: true })}
        />
      )}
    </>
  );
}
