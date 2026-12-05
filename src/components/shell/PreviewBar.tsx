// ============================================================================
// PREVIEW BAR
//
// Replaces the tool dock and transport in Preview mode. Preview is read-only:
// nothing here arms an edit, so the bar offers exactly what watching a drill
// needs - play it back, change its speed, and see in plain language what
// keeps it from validating clean.
// ============================================================================

import { useDrillValidation } from '@/editor/useDrillValidation';
import { useDrillSteps } from '@/features/coaching/useDrillSteps';
import { Transport } from './Transport';
import { SpeedControl } from './SpeedControl';

export function PreviewBar() {
  const issues = useDrillValidation();
  const { story, current, goToStep } = useDrillSteps();
  const steps = story.steps;
  const currentIndex = current ? steps.indexOf(current) : -1;

  const stepBy = (delta: number) => {
    if (steps.length === 0) return;
    const nextIdx = Math.max(0, Math.min(steps.length - 1, (currentIndex < 0 ? 0 : currentIndex) + delta));
    const target = steps[nextIdx];
    if (target) goToStep(target);
  };

  return (
    <div
      role="region"
      aria-label="Preview"
      className="app-chrome glass-bar safe-bottom safe-x flex flex-shrink-0 flex-col gap-2 border-t border-slate-400/15 px-2.5 pb-2.5 pt-1.5"
    >
      <Transport />

      {steps.length > 1 && (
        <div className="flex items-center gap-1.5 px-1">
          <button
            type="button"
            onClick={() => stepBy(-1)}
            disabled={currentIndex <= 0}
            aria-label="Previous step"
            className="flex h-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-[12px] font-semibold text-white/85 hover:bg-white/[0.1] disabled:opacity-35"
          >
            ‹ Prev
          </button>
          <div className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-black/25 px-2.5 py-1 text-center text-[12px] text-white/85">
            {current ? (
              <>
                <span className="font-bold text-app-cyan">Step {current.number}/{steps.length}</span>
                <span className="text-white/50"> · </span>
                <span>{current.title}</span>
              </>
            ) : (
              <span>{steps.length} steps</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => stepBy(1)}
            disabled={currentIndex >= steps.length - 1}
            aria-label="Next step"
            className="flex h-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-[12px] font-semibold text-white/85 hover:bg-white/[0.1] disabled:opacity-35"
          >
            Next ›
          </button>
        </div>
      )}

      <div className="px-1">
        <SpeedControl />
      </div>

      <div role="status" className="px-1 text-[12px] leading-snug text-white/70">
        {issues.length === 0 ? (
          <p>This drill has no validation issues.</p>
        ) : (
          issues.map((issue, index) => <p key={`${issue.message}-${index}`}>{issue.message}</p>)
        )}
      </div>
    </div>
  );
}
