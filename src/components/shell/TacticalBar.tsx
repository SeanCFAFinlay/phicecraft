// ============================================================================
// CONTEXT BAR
//
// One fixed-height row above the rink on desktop and tablet. The left side is
// about what is selected; the right side is about how much ice is showing.
//
// The row is always there, with or without a selection, so selecting a player
// never resizes the rink under the pointer.
// ============================================================================

import { useAppState } from '@/hooks/useAppState';
import { useSelection } from '@/hooks/useSelection';
import { useResponsive } from '@/ui/useResponsive';
import type { Zone } from '@/camera/cameraMath';
import { FitIcon, HelpIcon } from '@/ui/icons';
import { SelectionActions } from './SelectionActions';
import { useViewActions, VIEW_AREAS } from './useViewActions';

const AREA_LABEL: Partial<Record<Zone, string>> = {
  full: 'Full ice',
  defensive: 'D zone',
  offensive: 'O zone',
};

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export function TacticalBar() {
  const { state, dispatch } = useAppState();
  const { isDesktop } = useResponsive();
  const { visible } = useSelection();
  const { is3D, currentArea, fit, zoomToZone } = useViewActions();
  const { players, skatePaths, events } = state.drill;

  return (
    <div className="app-chrome safe-x flex h-[52px] shrink-0 items-center gap-2 border-b border-app-border bg-app-surface px-2">
      <div className="rail-scroll scrollbar-hide h-full min-w-0 flex-1 overflow-x-auto">
        {visible ? (
          <SelectionActions compact={!isDesktop} />
        ) : (
          <p className="flex h-full items-center whitespace-nowrap px-1 text-[13px] text-app-muted">
            {players.length === 0
              ? 'Blank ice'
              : [count(players.length, 'player'), count(skatePaths.length, 'route'), count(events.length, 'puck action')].join(' · ')}
          </p>
        )}
      </div>

      {!is3D && (
        <div role="group" aria-label="Ice area" className="ui-segment">
          {VIEW_AREAS.map(area => (
            <button
              key={area.zone}
              type="button"
              aria-pressed={currentArea.label === area.label}
              onClick={() => zoomToZone(area.zone)}
              className="ui-segment-item"
            >
              {AREA_LABEL[area.zone] ?? area.label}
            </button>
          ))}
          <button type="button" onClick={fit} aria-label="Fit whole rink in view" title="Fit" className="ui-segment-item">
            <FitIcon size={16} />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'help' })}
        aria-label="Help and shortcuts"
        title="Help and shortcuts"
        className="ui-btn ui-btn-quiet"
      >
        <HelpIcon size={18} />
      </button>
    </div>
  );
}
