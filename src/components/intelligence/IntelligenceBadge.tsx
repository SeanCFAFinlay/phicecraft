// ============================================================================
// INTELLIGENCE BADGE
//
// Floating actionable badge on the ice canvas indicating tactical health.
// Clicking toggles the Coaching Intelligence drawer.
// ============================================================================

import { useMemo } from 'react';
import { useAppState } from '@/hooks/useAppState';
import { migrateV2ToV3 } from '@/domain/v3/migrateV2ToV3';
import { validateDrillIntelligence } from '@/domain/validation/coachIntelligence';

export function IntelligenceBadge({
  isOpen = false,
  onToggle,
}: {
  isOpen?: boolean;
  onToggle?: () => void;
} = {}) {
  const { state } = useAppState();

  const report = useMemo(() => {
    const v3 = migrateV2ToV3(state.drill);
    return validateDrillIntelligence(v3);
  }, [state.drill]);

  const hasIssues = report.issues.length > 0;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle coaching intelligence"
      aria-expanded={isOpen}
      className={`absolute bottom-3 right-3 z-20 flex min-h-[36px] items-center gap-2 rounded-lg border bg-app-raised px-3 text-[13px] font-semibold text-app-text transition-colors hover:bg-[#263140] ${
        isOpen ? 'border-app-cyan' : 'border-app-border'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${hasIssues ? 'bg-amber-400' : 'bg-emerald-400'}`}
      />
      {hasIssues
        ? `${report.issues.length} coaching ${report.issues.length > 1 ? 'tips' : 'tip'}`
        : 'Drill check: OK'}
    </button>
  );
}
