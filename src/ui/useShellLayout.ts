// Where the editing tools live. One rule, so the rail, the dock, the context
// bar and the transport can never disagree and show the same control twice.

import { useResponsive } from './useResponsive';

export function useShellLayout(): { hasRail: boolean } {
  const { isPhone, isCompactLandscape } = useResponsive();
  return { hasRail: !isPhone && !isCompactLandscape };
}
