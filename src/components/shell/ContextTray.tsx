// ============================================================================
// CONTEXT TRAY
//
// The one bottom surface on a phone. Desktop and tablet use `EditorRail` and
// the context bar (`TacticalBar`) instead.
//
// A first tap selects a player or event and this extends upward from the dock
// to show it - the full inspector only opens from the explicit Details button,
// a second tap, or the keyboard, so selecting never throws a panel over the
// ice. It sits in the layout, not over the rink, because a control that can be
// mistaken for part of the ice is one a coach can tap through by accident.
//
// On a compact-landscape phone a second row leaves too little ice (667x375 and
// 844x390 - see e2e/viewports.spec.ts). There, Details and Delete replace Add
// and Play inside the dock's one row (`ToolDock`'s `compactSelection`), so the
// total chrome height never changes.
// ============================================================================

import { useResponsive } from '@/ui/useResponsive';
import { useSelection } from '@/hooks/useSelection';
import { SelectionActions } from './SelectionActions';
import { ToolDock } from './ToolDock';

export function ContextTray() {
  const { isCompactLandscape } = useResponsive();
  const selection = useSelection();

  return (
    <div className="shrink-0">
      {/* The row stays mounted while the inspector is open, so focus can
          return to the Details button that opened it. */}
      {selection.visible && !isCompactLandscape && (
        <div className="rail-scroll scrollbar-hide h-[var(--tool-dock-height)] overflow-x-auto border-t border-app-border bg-app-raised px-2">
          <SelectionActions compact />
        </div>
      )}
      <ToolDock
        compactSelection={
          selection.visible && isCompactLandscape
            ? { onDetails: selection.openDetails, onDelete: selection.remove }
            : null
        }
      />
    </div>
  );
}
