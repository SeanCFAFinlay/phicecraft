// ============================================================================
// TOP STRIP
//
//   left     menu, play name, save status
//   centre   workspaces (desktop and tablet; on a phone they are in the menu)
//   right    undo, redo, share, mode, more
//
// A phone gets only what fits at 320px. Everything dropped from the strip there
// is in the menu or in More, never lost.
// ============================================================================

import type { ReactElement } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import type { SheetKind } from '@/core/types';
import { useResponsive } from '@/ui/useResponsive';
import {
  BuildIcon,
  CoachIcon,
  DrillIcon,
  MenuIcon,
  MoreIcon,
  PlannerIcon,
  RedoIcon,
  UndoIcon,
} from '@/ui/icons';
import { ModeSwitch, ModeSwitchTrigger } from './ModeSwitch';
import { SaveStatus } from './SaveStatus';
import { ShareMenu } from './ShareMenu';

const WORKSPACES: { sheet: SheetKind; label: string; name: string; icon: ReactElement }[] = [
  { sheet: 'none', label: 'Rink', name: 'Rink', icon: <BuildIcon size={18} /> },
  { sheet: 'library', label: 'Drills', name: 'Drills library', icon: <DrillIcon size={18} /> },
  { sheet: 'practice', label: 'Practice', name: 'Practice planner', icon: <PlannerIcon size={18} /> },
  { sheet: 'coach', label: 'Teach', name: 'Teach: coach workspace', icon: <CoachIcon size={18} /> },
];

export function TopStrip() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { isPhone, isDesktop, isCompactLandscape } = useResponsive();
  const isBuild = state.ui.mode === 'build';

  return (
    <header
      className="app-chrome safe-top safe-x z-30 flex shrink-0 items-center gap-2 border-b border-app-border bg-app-surface px-2"
      style={{ minHeight: 'calc(var(--top-strip-height) + var(--safe-top))' }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_MENU' })}
          aria-label="Open main menu"
          aria-expanded={state.ui.showMenu}
          className="ui-btn ui-btn-quiet"
        >
          <MenuIcon />
        </button>

        {isDesktop && (
          <img
            src="/assets/ph-logo.webp"
            alt=""
            width={28}
            height={28}
            decoding="async"
            draggable={false}
            className="h-7 w-7 shrink-0 rounded-md object-contain"
          />
        )}

        <button
          type="button"
          onClick={() => void commands.requestRename()}
          title={state.drill.name}
          className="touch-target truncate rounded-lg px-2 text-left text-[15px] font-semibold text-app-text transition-colors hover:bg-white/[0.06]"
          aria-label={`Play name: ${state.drill.name}. Activate to rename.`}
        >
          {state.drill.name}
        </button>

        <SaveStatus compact={!isDesktop} />
      </div>

      {!isPhone && (
        <nav aria-label="Workspaces" className="ui-segment">
          {WORKSPACES.map(({ sheet, label, name, icon }) => (
            <button
              key={sheet}
              type="button"
              aria-label={name}
              title={name}
              aria-current={state.ui.openSheet === sheet ? 'page' : undefined}
              onClick={() => dispatch(sheet === 'none' ? { type: 'CLOSE_SHEET' } : { type: 'OPEN_SHEET', sheet })}
              className="ui-segment-item"
            >
              {icon}
              {isDesktop && <span>{label}</span>}
            </button>
          ))}
        </nav>
      )}

      <div className="flex shrink-0 items-center justify-end gap-1 lg:flex-1">
        {isBuild && (
          <button
            type="button"
            onClick={commands.undo}
            disabled={state.undoStack.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl Z)"
            className="ui-btn ui-btn-quiet"
          >
            <UndoIcon size={18} />
          </button>
        )}
        {isBuild && !isPhone && (
          <button
            type="button"
            onClick={commands.redo}
            disabled={state.redoStack.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl Shift Z)"
            className="ui-btn ui-btn-quiet"
          >
            <RedoIcon size={18} />
          </button>
        )}
        {!isPhone && !isCompactLandscape && <ShareMenu showLabel={isDesktop} />}
        {isPhone ? <ModeSwitchTrigger /> : <ModeSwitch />}
        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'more' })}
          aria-label="More actions"
          aria-haspopup="dialog"
          className="ui-btn ui-btn-quiet"
        >
          <MoreIcon />
        </button>
      </div>
    </header>
  );
}
