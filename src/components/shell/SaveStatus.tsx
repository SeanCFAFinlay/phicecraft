// ============================================================================
// SAVE STATUS
//
// A compact, always-visible statement of whether the user's work is safe.
//
// A failure is NOT a toast that disappears. It stays in the top strip until it
// is resolved, with Retry and Export next to it, because "Play saved" flashing
// past while the write actually failed is how work gets lost.
// ============================================================================

import { useSyncExternalStore } from 'react';
import { useAppServices, useCommands } from '@/hooks/useAppState';
import { describePersistenceError } from '@/persistence';
import { useResponsive } from '@/ui/useResponsive';

export function SaveStatus({ compact = false }: { compact?: boolean }) {
  const { coordinator } = useAppServices();
  const commands = useCommands();
  const { width } = useResponsive();
  const narrow = width < 640;
  const status = useSyncExternalStore(
    coordinator.subscribe,
    coordinator.getSnapshot,
    coordinator.getSnapshot
  );

  if (status.state === 'error' && status.error) {
    return (
      <div
        role="alert"
        className="flex min-w-0 items-center rounded-lg bg-red-500/15 px-1"
      >
        {/* A phone held upright has no room for the words, only for a mark. */}
        <span className="px-1 text-[12px] font-black text-red-200" aria-hidden={narrow}>
          {narrow ? '!' : 'Save failed'}
        </span>
        {narrow && <span className="sr-only">Save failed</span>}
        <span className="sr-only">{describePersistenceError(status.error)}</span>
        <button
          type="button"
          onClick={() => void commands.retrySave()}
          className="max-[359px]:hidden touch-target shrink-0 rounded-lg px-1 text-[12px] font-semibold text-red-100 hover:bg-red-400/20"
        >
          Retry
        </button>
        <button
          type="button"
          onClick={() => void commands.exportUnsavedData()}
          className="touch-target shrink-0 rounded-lg px-1 text-[12px] font-semibold text-red-100 hover:bg-red-400/20"
        >
          Export
        </button>
      </div>
    );
  }

  const label =
    status.state === 'saving'
      ? 'Saving…'
      : status.state === 'dirty'
        ? 'Unsaved changes'
        : 'Saved';

  const tone =
    status.state === 'saving'
      ? 'text-cyan-200'
      : status.state === 'dirty'
        ? 'text-amber-200'
        : 'text-app-muted';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Save status: ${label}`}
      className={`flex shrink-0 items-center gap-1.5 px-1.5 ${tone}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          status.state === 'saving'
            ? 'bg-cyan-300'
            : status.state === 'dirty'
              ? 'bg-amber-300'
              : 'bg-emerald-300'
        }`}
      />
      <span className={compact ? 'sr-only' : 'text-[12px]'}>{label}</span>
    </div>
  );
}
