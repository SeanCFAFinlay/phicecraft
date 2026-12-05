// ============================================================================
// INTELLIGENCE BADGE
//
// Floating actionable badge on the ice canvas indicating tactical health.
// Clicking toggles the Play check drawer.
// ============================================================================

import { useState, useEffect } from 'react';
import { useAppState } from '@/hooks/useAppState';
import { useResponsive } from '@/ui/useResponsive';
import type { DrillValidationReport } from '@/domain/validation/coachIntelligence';

export function IntelligenceBadge({
  isOpen = false,
  onToggle,
}: {
  isOpen?: boolean;
  onToggle?: () => void;
} = {}) {
  const { state } = useAppState();
  const { prefersReducedMotion, isPhone, isCompactLandscape } = useResponsive();
  // On a phone the full sentence sat over the corner of the rink; the icon
  // and a tick or a count say the same thing in a third of the space.
  const isCompact = isPhone || isCompactLandscape;
  const [report, setReport] = useState<DrillValidationReport | null>(null);

  useEffect(() => {
    let cancelled = false;

    const runValidation = async () => {
      try {
        const { getCachedDrillIntelligence } = await import('./intelligenceCache');
        if (cancelled) return;
        const { report: rep } = getCachedDrillIntelligence(state.drill, state.documentRevision);
        if (!cancelled) {
          setReport(rep);
        }
      } catch (err) {
        console.warn('Intelligence evaluation deferred error:', err);
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const handle = (
        window as unknown as {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback: (id: number) => void;
        }
      ).requestIdleCallback(
        () => {
          void runValidation();
        },
        { timeout: 500 }
      );
      return () => {
        cancelled = true;
        (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(
          handle
        );
      };
    } else {
      const timer = setTimeout(() => {
        void runValidation();
      }, 50);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
  }, [state.drill, state.documentRevision]);

  const hasErrors = report !== null && report.errorCount > 0;
  const hasIssues = report !== null && report.issues.length > 0;
  const issueCount = report ? report.issues.length : 0;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle play check"
      aria-expanded={isOpen}
      className={`glass-pill touch-target absolute right-3 bottom-3 z-20 flex h-9 sm:h-8 items-center gap-2 rounded-full ${isCompact ? 'px-2.5' : 'px-3.5'} py-1 text-[12px] font-semibold transition-all hover:brightness-110 active:scale-95 ${
        isOpen
          ? 'border-sky-400/50 text-white'
          : hasErrors
            ? 'border-red-400/50 text-red-200'
            : hasIssues
              ? 'border-amber-400/45 text-amber-200'
              : 'text-slate-200/90 hover:text-white'
      }`}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${hasErrors ? 'bg-red-400' : hasIssues ? 'bg-amber-400' : 'bg-emerald-400'} ${hasIssues && !prefersReducedMotion ? 'animate-pulse' : ''}`}
        aria-hidden="true"
      />
      {isCompact ? (
        <span>{hasIssues ? `Check: ${issueCount}` : 'Check: OK'}</span>
      ) : (
        <span>
          {hasIssues
            ? `${issueCount} thing${issueCount > 1 ? 's' : ''} to check`
            : 'Play check: all good'}
        </span>
      )}
    </button>
  );
}
