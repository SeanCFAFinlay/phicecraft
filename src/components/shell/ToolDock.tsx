// ============================================================================
// TOOL DOCK
//
// The phone's tools: MOVE, PASS, SKATE, plus Add, to put players on the ice,
// and Play. Desktop and tablet use `EditorRail` instead.
//
// Only Move is a persistent mode. Pass and Skate arm one action and then
// finish, which is why neither is a `Tool` - a sticky Pass mode is exactly how
// the old Route/Pass/Shoot tools became invisible states you could get stuck
// in with no way of telling.
//
// Not here: Shoot, because the shot at the end of a play is derived from
// whoever ends up with the puck; and Erase, because deleting is done from the
// selection row and from Details, where you can see what you are about to
// remove before you remove it.
//
// On a compact-landscape phone WITH a selection, `compactSelection` swaps Add
// and Play for Details and Delete: a second row there measured short of the
// 667x375 and 844x390 rink-height floors in the real browser (see
// ContextTray). Replacing two dock buttons in place keeps the height fixed.
// ============================================================================

import type { ReactNode } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useDrawActions } from '@/hooks/useDrawActions';
import { useResponsive } from '@/ui/useResponsive';
import { AddIcon, DeleteIcon, DetailsIcon, MoveIcon, PassIcon, PlayIcon, SkateIcon, StopIcon } from '@/ui/icons';
import { Transport } from './Transport';

export interface CompactSelectionActions {
  onDetails: () => void;
  onDelete: () => void;
}

interface DockButtonProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  title?: string;
  onClick: () => void;
  ariaHasPopup?: boolean;
  ariaExpanded?: boolean;
}

const DOCK_BUTTON =
  'touch-target flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[12px] font-semibold transition-colors';

function DockButton({ icon, label, active, title, onClick, ariaHasPopup, ariaExpanded }: DockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={ariaHasPopup ? undefined : active}
      aria-haspopup={ariaHasPopup ? 'dialog' : undefined}
      aria-expanded={ariaHasPopup ? ariaExpanded : undefined}
      className={`${DOCK_BUTTON} ${
        active ? 'bg-app-cyan/15 text-app-cyan' : 'text-app-text hover:bg-white/[0.06]'
      }`}
    >
      <span className="flex h-5 items-center justify-center leading-none">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

export function ToolDock({
  compactSelection,
}: {
  /** Set only in the compact-landscape tray, only while something is selected. */
  compactSelection?: CompactSelectionActions | null;
} = {}) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { isCompactLandscape } = useResponsive();
  const draw = useDrawActions();

  const tool = state.ui.currentTool;
  const pending = state.pendingAction;
  const isPlaying = state.playback.isPlaying;

  return (
    <nav
      aria-label="Editing tools"
      className="app-chrome safe-bottom safe-x flex flex-shrink-0 items-stretch justify-center gap-1 border-t border-app-border bg-app-surface px-2 py-1.5"
      style={{ minHeight: 'calc(var(--tool-dock-height) + var(--safe-bottom))' }}
    >
      <DockButton
        icon={<MoveIcon />}
        label="Move"
        active={tool === 'move' && pending.kind === 'none'}
        onClick={draw.move}
      />

      <DockButton
        icon={<PassIcon />}
        label="Pass"
        active={pending.kind === 'pass'}
        title={draw.passBlockedReason ?? (draw.carrier ? `Pass from #${draw.carrier.number}` : 'Pass puck')}
        onClick={draw.pass}
      />

      <DockButton
        icon={<SkateIcon />}
        label="Skate"
        active={pending.kind === 'draw-route'}
        title={draw.selected ? `Draw #${draw.selected.number}'s route` : 'Draw skate route'}
        onClick={draw.skate}
      />

      {compactSelection ? (
        <DockButton icon={<DetailsIcon />} label="Details" onClick={compactSelection.onDetails} />
      ) : (
        <DockButton
          icon={<AddIcon />}
          label="Add"
          active={tool !== 'move'}
          ariaHasPopup
          ariaExpanded={state.ui.openSheet === 'add'}
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'add' })}
        />
      )}

      {/* Landscape phone: the transport folds in here rather than costing a
          second 44px row, which is the difference between a usable rink and
          a strip. Play (or, with a selection, Delete) is immediately to its
          right either way. */}
      {isCompactLandscape && <Transport inline />}

      {compactSelection ? (
        // Only ever rendered while isCompactLandscape is true (see
        // ContextTray), so - like the inline Transport above - there is no
        // room to spare for a text label here, just the icon.
        <button
          type="button"
          onClick={compactSelection.onDelete}
          aria-label="Delete"
          className={`${DOCK_BUTTON} bg-red-500/10 text-red-300`}
        >
          <DeleteIcon />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => (isPlaying ? commands.stopPlayback() : commands.requestPlaybackStart())}
          aria-label={isPlaying ? 'Stop playback' : 'Play drill'}
          className={`${DOCK_BUTTON} ${
            isPlaying ? 'bg-red-600 text-white' : 'bg-app-cyan text-app-ink hover:bg-sky-300'
          }`}
        >
          <span className="flex h-5 items-center justify-center leading-none">
            {isPlaying ? <StopIcon /> : <PlayIcon />}
          </span>
          {!isCompactLandscape && <span>{isPlaying ? 'Stop' : 'Play'}</span>}
        </button>
      )}
    </nav>
  );
}
