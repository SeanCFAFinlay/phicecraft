// ============================================================================
// SHARED PRACTICE - what someone sees when they open a practice link.
//
// Read-only: assistants, parents and players can read the plan and watch the
// drills straight away. Nothing is stored unless they choose to save it.
// ============================================================================

import { useMemo, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { findTemplate } from '@/data/templates/registry';
import { createPracticeBundle, restorePracticeBundle } from '@/domain/practice/practiceBundle';
import { getPracticeSession } from '@/domain/practice/practiceStore';
import { videoForBlock, videoSiteName } from '@/domain/practice/drillVideos';
import type { PracticeBlock, PracticeSession } from '@/domain/practice/types';
import { projectToV2 } from '@/domain/v3/projectToV2';
import { cachedThumbnail } from '@/features/library/thumbnailRenderer';
import { receivedPractice } from '@/features/share/practiceLink';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { buildExportPayload } from '@/persistence/exportService';
import { printPracticePlan } from '@/ui/exportPracticePlan';

function Diagram({ block }: { block: PracticeBlock }) {
  const image = useMemo(() => {
    if (!block.pinnedRevision) return null;
    try {
      return cachedThumbnail(`shared-${block.id}`, projectToV2(block.pinnedRevision).drill, {
        width: 500,
        height: 215,
      });
    } catch {
      return null;
    }
  }, [block]);
  return image ? (
    <img src={image} alt={`Diagram of ${block.title}`} className="mt-2 w-full max-w-lg rounded-lg bg-white" />
  ) : null;
}

export function SharedPracticeSheet({ onClose }: { onClose: () => void }) {
  const { dispatch } = useAppState();
  const commands = useCommands();
  const [session] = useState<PracticeSession | null>(() => receivedPractice.get());
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);

  if (!session) return null;
  const total = session.blocks.reduce((sum, block) => sum + block.durationMinutes, 0);

  const save = () => {
    const restored = restorePracticeBundle(createPracticeBundle(session));
    // Read it back: storage can be full or switched off.
    const ok = getPracticeSession(restored.session.id) !== null;
    setSaved(ok);
    setMessage(
      ok ? 'Saved to your practice plans.' : 'Could not be saved on this device. Free some space and try again.'
    );
  };

  const watch = async (block: PracticeBlock) => {
    onClose();
    if (block.drillId && findTemplate(block.drillId)) {
      await commands.useTemplate(block.drillId);
      commands.requestPlaybackStart();
    } else if (block.pinnedRevision) {
      await commands.prepareImport(JSON.stringify(buildExportPayload([block.pinnedRevision], false, Date.now())));
    }
  };

  let clock = 0;
  return (
    <Sheet
      open
      size="full"
      title={session.title}
      description={[session.team, session.date, session.startTime, `${total} min`].filter(Boolean).join(' · ')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-2 px-3 py-2">
          <button type="button" className="ui-btn touch-target" onClick={() => printPracticePlan(session, 'sheet')}>
            Print
          </button>
          {saved ? (
            <button
              type="button"
              className="ui-btn ui-btn-primary touch-target flex-1"
              onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'practice' })}
            >
              Open my plans
            </button>
          ) : (
            <button type="button" className="ui-btn ui-btn-primary touch-target flex-1" onClick={save}>
              Save to my plans
            </button>
          )}
        </div>
      }
    >
      <div className="mx-auto w-full max-w-3xl space-y-3 px-3 pb-6">
        {message && (
          <p role="status" className="ui-card text-[13px] font-semibold text-emerald-300">
            {message}
          </p>
        )}
        {session.focus && (
          <p className="ui-hint">
            <strong className="text-white">Focus:</strong> {session.focus}
          </p>
        )}
        <ol className="space-y-3">
          {session.blocks.map((block, index) => {
            const start = clock;
            clock += block.durationMinutes;
            const video = videoForBlock(block, {});
            const canWatch = block.pinnedRevision || (block.drillId && findTemplate(block.drillId));
            return (
              <li key={block.id} className="ui-card">
                <span className="font-mono text-[12px] font-semibold text-app-cyan">
                  {start}-{clock} min
                </span>
                <h3 className="ui-title">
                  {index + 1}. {block.title}
                </h3>
                {block.drillSummary && <p className="ui-hint mt-1">{block.drillSummary}</p>}
                <Diagram block={block} />
                {block.coachingPoints.length > 0 && (
                  <ul className="ui-hint mt-2 list-disc space-y-1 pl-5">
                    {block.coachingPoints.map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {canWatch && (
                    <button
                      type="button"
                      className="ui-btn touch-target"
                      aria-label={`Watch on the ice: ${block.title}`}
                      onClick={() => void watch(block)}
                    >
                      Watch on the ice
                    </button>
                  )}
                  {video && (
                    <a
                      className="ui-btn touch-target"
                      href={video}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Video (${videoSiteName(video)}): ${block.title}`}
                    >
                      Video ({videoSiteName(video)})
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Sheet>
  );
}
