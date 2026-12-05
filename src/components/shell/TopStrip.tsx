// ============================================================================
// TOP STRIP
//
// Clean, pro-grade coaching workspace navigation header.
// Organizes the app into three clear zones:
// - Left: Menu, PHormation brand, play title & save status
// - Center: Direct Workspace Switcher (Rink, Practice plans, Playbook, Coach)
// - Right: Undo/Redo, Mode Switch & More
// ============================================================================

import { useAppState, useCommands } from '@/hooks/useAppState';
import { useResponsive } from '@/ui/useResponsive';
import { ModeSwitch, ModeSwitchTrigger } from './ModeSwitch';
import { SaveStatus } from './SaveStatus';
import { BookIcon, DrillIcon, PlannerIcon, RedoIcon, UndoIcon, WhistleIcon } from '@/ui/icons';

export function TopStrip() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { isPhone, isCompactLandscape, width } = useResponsive();
  // A landscape phone has the width for words on the workspace tabs but not
  // the height for a second row, so the rest of the strip gives way instead:
  // the save state becomes a dot, Redo moves to the keyboard/menu and the
  // mode switch folds into one button. Icons alone said nothing to a coach.
  const isTightLandscape = isCompactLandscape && !isPhone;
  const showTabLabels = isTightLandscape && width >= 740;
  const tabLabel = showTabLabels ? 'inline' : 'hidden lg:inline';

  const canUndo = state.undoStack.length > 0;
  const canRedo = state.redoStack.length > 0;
  const activeSheet = state.ui.openSheet;
  const isPractice = activeSheet === 'practice';
  const isLibrary = activeSheet === 'library';
  const isCoach = activeSheet === 'coach';
  const isRink = !isPractice && !isLibrary && !isCoach;

  return (
    <header
      className="app-chrome glass-bar safe-top safe-x z-[130] flex flex-shrink-0 items-center justify-between border-b border-slate-400/15 px-3 select-none"
      style={{ minHeight: 'calc(var(--top-strip-height) + var(--safe-top))' }}
    >
      {/* LEFT: Menu button, Brand Logo & Play Name */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_MENU' })}
          aria-label="Open main menu"
          aria-expanded={state.ui.showMenu}
          className="touch-target flex h-8 w-8 shrink-0 flex-col items-center justify-center gap-[3.5px] rounded-xl text-slate-300 hover:bg-white/[0.08] hover:text-white transition-all"
        >
          <span className="block h-[1.75px] w-[15px] rounded-full bg-current" />
          <span className="block h-[1.75px] w-[15px] rounded-full bg-current" />
          <span className="block h-[1.75px] w-[15px] rounded-full bg-current" />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <img
            src="/assets/ph-logo.webp"
            alt=""
            width={26}
            height={26}
            decoding="async"
            className="h-6 w-6 rounded-lg object-contain ring-1 ring-sky-400/25 shadow-[0_0_12px_rgba(56,189,248,0.18)]"
            draggable={false}
          />
          {!isCompactLandscape && (
            <span className="hidden text-[13px] font-extrabold tracking-[0.08em] text-white lg:inline">
              PH<span className="text-sky-400">ORMATION</span>
            </span>
          )}
        </div>

        <div className="h-4 w-px bg-slate-400/15 hidden sm:block shrink-0" />

        <button
          type="button"
          onClick={() => void commands.requestRename()}
          className={`touch-target truncate max-w-[120px] sm:max-w-[160px] ${isTightLandscape ? '' : 'md:max-w-[200px]'} rounded-xl px-2.5 py-0.5 text-left text-[13px] font-semibold tracking-tight text-slate-100 hover:bg-white/[0.07] hover:text-white transition-all`}
          aria-label={`Play name: ${state.drill.name}. Activate to rename.`}
        >
          {state.drill.name}
        </button>

        <SaveStatus compact={isPhone || isTightLandscape} />
      </div>

      {/* CENTER: Workspace Selector Segmented Pills. */}
      <nav aria-label="Workspaces" className="mx-2 hidden shrink-0 items-center gap-0.5 rounded-xl border border-slate-400/15 bg-slate-950/60 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] sm:flex">
        <button
          type="button"
          onClick={() => dispatch({ type: 'CLOSE_SHEET' })}
          aria-label="Rink board"
          aria-current={isRink ? 'page' : undefined}
          title="Rink"
          className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12.5px] font-semibold transition-all ${
            isRink
              ? 'bg-slate-800/95 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.35)]'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
          }`}
        >
          <DrillIcon size={15} />
          <span className={tabLabel}>Rink</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'practice' })}
          aria-label="Practice plans"
          title="Practice plans"
          className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12.5px] font-semibold transition-all ${
            isPractice
              ? 'bg-slate-800/95 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.35)]'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
          }`}
        >
          <PlannerIcon size={15} />
          <span className={tabLabel}>{showTabLabels ? 'Practice' : 'Practice plans'}</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'library' })}
          aria-label="Playbook"
          title="Playbook"
          className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12.5px] font-semibold transition-all ${
            isLibrary
              ? 'bg-slate-800/95 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.35)]'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
          }`}
        >
          <BookIcon size={15} />
          <span className={tabLabel}>Playbook</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'coach' })}
          aria-label="Coach workspace"
          title="Coach workspace"
          className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12.5px] font-semibold transition-all ${
            isCoach
              ? 'bg-slate-800/95 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.35)]'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05]'
          }`}
        >
          <WhistleIcon size={15} />
          <span className={tabLabel}>Coach</span>
        </button>
      </nav>

      {/* RIGHT: Undo/Redo, Mode Switch, More */}
      <div className="flex items-center gap-1 shrink-0">
        {state.ui.mode === 'build' && (
          <button
            type="button"
            onClick={commands.undo}
            disabled={!canUndo}
            aria-label="Undo"
            className="touch-target flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/[0.08] hover:text-white transition-colors disabled:opacity-25 disabled:pointer-events-none"
          >
            <UndoIcon size={18} />
          </button>
        )}

        {isPhone || isTightLandscape ? (
          <ModeSwitchTrigger />
        ) : (
          <>
            {state.ui.mode === 'build' && (
              <button
                type="button"
                onClick={commands.redo}
                disabled={!canRedo}
                aria-label="Redo"
                className="touch-target flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/[0.08] hover:text-white transition-colors disabled:opacity-25 disabled:pointer-events-none"
              >
                <RedoIcon size={18} />
              </button>
            )}
            <ModeSwitch />
          </>
        )}

        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'more' })}
          aria-label="More actions"
          aria-haspopup="dialog"
          className="touch-target flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/[0.08] hover:text-white transition-colors"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      </div>
    </header>
  );
}
