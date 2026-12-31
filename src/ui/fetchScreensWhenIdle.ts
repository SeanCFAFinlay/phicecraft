// ============================================================================
// SCREENS READY BEFORE THEY ARE ASKED FOR
//
// The menu, playbook and planner are separate downloads, so the rink itself
// starts quickly. Fetching them once the app has gone quiet means the first
// tap on each opens it, instead of starting a download.
//
// One at a time, each waiting for its own quiet moment, so a coach who starts
// drawing straight away is never competing with it.
// ============================================================================

const SCREENS: (() => Promise<unknown>)[] = [
  () => import('@/components/sheets/MoreSheet'),
  () => import('@/components/sheets/MenuSheet'),
  () => import('@/features/library/LibraryPage'),
  () => import('@/features/practice/PracticePage'),
];

/** Leave the first seconds to the rink. */
const SETTLE_MS = 2500;

export function fetchScreensWhenIdle(): () => void {
  // Safari has no idle callback; there the screens load when they are opened.
  if (typeof requestIdleCallback !== 'function') return () => undefined;
  const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return () => undefined;

  let stopped = false;
  const next = (index: number) => {
    if (stopped || index >= SCREENS.length) return;
    requestIdleCallback(() => {
      if (stopped) return;
      // Offline or a newer version just went live: the tap itself will retry.
      SCREENS[index]().then(() => next(index + 1), () => undefined);
    });
  };
  const timer = setTimeout(() => next(0), SETTLE_MS);

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
