// ============================================================================
// TOOL DOCK
//
// Three verbs, and nothing else: MOVE, PASS, SKATE. Plus Add, to put players on
// the ice, and Play.
//
// Only Move is a persistent mode. Pass and Skate arm one action and then
// finish, which is why neither is a `Tool` - a sticky Pass mode is exactly how
// the old Route/Pass/Shoot tools became invisible states you could get stuck
// in with no way of telling.
//
// Gone from here: Shoot, because the shot at the end of a play is derived from
// whoever ends up with the puck rather than authored; and Erase, because
// deleting is done from the selection chip and from Details, where you can see
// what you are about to remove before you remove it.
//
// On a compact-landscape phone WITH a selection, `compactSelection` swaps Add
// and Play for Details and Delete: stacking the tray's usual selection row
// above this dock, on top of the row it already costs, measured short of the
// 667x375 and 844x390 rink-height floors in the real browser (see
// ContextTray). Replacing two dock buttons in place keeps the row's total
// height fixed instead of adding a second one.
// ============================================================================

import type { ReactNode } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useResponsive } from '@/ui/useResponsive';
import { usePuckActions } from '@/hooks/usePuckActions';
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
  accent?: string;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  ariaHasPopup?: boolean;
  ariaExpanded?: boolean;
}

function DockButton({
  icon,
  label,
  active,
  accent,
  disabled,
  title,
  onClick,
  ariaHasPopup,
  ariaExpanded,
}: DockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={ariaHasPopup ? undefined : active}
      aria-haspopup={ariaHasPopup ? 'dialog' : undefined}
      aria-expanded={ariaHasPopup ? ariaExpanded : undefined}
      style={active && accent ? { borderColor: accent, color: accent, backgroundColor: `${accent}22` } : undefined}
      className={`touch-target flex flex-1 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 rounded-xl border px-3 py-1 sm:py-1.5 transition-all duration-150 active:scale-[0.98] disabled:opacity-35 lg:max-w-36 ${
        active && !accent
          ? 'border-sky-400/55 bg-sky-400/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_16px_rgba(56,189,248,0.15)]'
          : active
            ? ''
            : 'border-slate-400/15 bg-slate-800/45 text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] hover:border-slate-300/25 hover:bg-slate-700/60 hover:text-white disabled:hover:bg-slate-800/45'
      }`}
    >
      <span className="flex h-5 items-center justify-center leading-none">{icon}</span>
      <span className="text-[12.5px] font-semibold">{label}</span>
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
  const { carrier, passBlockedReason } = usePuckActions();

  const tool = state.ui.currentTool;
  const pending = state.pendingAction;
  const isPlacing = tool === 'home' || tool === 'away' || tool === 'goalie' || tool === 'coach';
  const isPlaying = state.playback.isPlaying;

  // Skate applies to the selected player. Anyone can be given a route,
  // including the carrier - who could not be, because dragging a carrier is
  // always read as a pass.
  const selectedId = state.selection.selectedPlayerId;
  const selected = selectedId
    ? state.drill.players.find(player => player.id === selectedId) ?? null
    : null;

  return (
    <nav
      aria-label="Editing tools"
      className="app-chrome glass-bar safe-bottom safe-x flex flex-shrink-0 items-stretch justify-center gap-2 border-t border-slate-400/15 px-3 py-1.5"
      style={{ minHeight: 'calc(var(--tool-dock-height) + var(--safe-bottom))' }}
    >
      <DockButton
        icon={<MoveIcon />}
        label="Move"
        active={tool === 'move' && pending.kind === 'none'}
        onClick={() => {
          commands.cancelPendingAction();
          commands.setTool('move');
        }}
      />

      <DockButton
        icon={<PassIcon />}
        label="Pass"
        active={pending.kind === 'pass'}
        accent="#ffd60a"
        title={passBlockedReason ?? (carrier ? `Pass from #${carrier.number}` : 'Pass puck')}
        onClick={() => {
          const targetCarrier =
            carrier ??
            state.drill.players.find(p => p.hasPuck) ??
            selected ??
            state.drill.players.find(p => p.role !== 'G') ??
            state.drill.players[0];
          if (targetCarrier) {
            // `hasPuck` marks who STARTS with the puck; after a pass the
            // current holder is someone else, and re-assigning the start
            // would offer to clear every puck action.
            if (targetCarrier.id !== carrier?.id) void commands.setPuckCarrier(targetCarrier.id);
            commands.setTool('move');
            commands.setPendingAction({ kind: 'pass', playerId: targetCarrier.id });
          }
        }}
      />

      <DockButton
        icon={<SkateIcon />}
        label="Skate"
        active={pending.kind === 'draw-route'}
        accent="#22d3ee"
        title={selected ? `Draw #${selected.number}'s route` : 'Draw skate route'}
        onClick={() => {
          const targetPlayer =
            selected ??
            carrier ??
            state.drill.players.find(p => p.role !== 'G') ??
            state.drill.players[0];
          if (targetPlayer) {
            commands.selectPlayer(targetPlayer.id);
            commands.setTool('move');
            commands.setPendingAction({ kind: 'draw-route', playerId: targetPlayer.id });
          }
        }}
      />

      {compactSelection ? (
        <DockButton icon={<DetailsIcon />} label="Details" onClick={compactSelection.onDetails} />
      ) : (
        <DockButton
          icon={<AddIcon />}
          label="Add"
          active={isPlacing}
          accent="#34d399"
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
          className="touch-target flex flex-1 items-center justify-center rounded-lg border border-red-400/25 bg-transparent px-2 py-1.5 text-red-300 transition-colors hover:bg-red-500/10"
        >
          <DeleteIcon />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => (isPlaying ? commands.stopPlayback() : commands.requestPlaybackStart())}
          aria-label={isPlaying ? 'Stop playback' : 'Play drill'}
          className={`touch-target flex flex-1 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 rounded-xl border px-3.5 py-1 sm:py-1.5 font-bold transition-all duration-150 active:scale-[0.98] lg:max-w-40 ${
            isPlaying
              ? 'border-red-400/60 bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_18px_rgba(239,68,68,0.35)] hover:brightness-110'
              : 'border-sky-300/45 bg-gradient-to-b from-sky-400 to-sky-500 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_6px_18px_rgba(56,189,248,0.28)] hover:brightness-110'
          }`}
        >
          <span className="flex h-5 items-center justify-center leading-none">
            {isPlaying ? <StopIcon /> : <PlayIcon />}
          </span>
          {!isCompactLandscape && (
            <span className="text-[12px] tracking-tight">{isPlaying ? 'Stop' : 'Play'}</span>
          )}
        </button>
      )}
    </nav>
  );
}
