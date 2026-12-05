// ============================================================================
// MODE SWITCH
//
// Build, Preview and Present are not screens to navigate between - they are
// the same drill, viewed for a different purpose. A radio group says that:
// exactly one is active, and any of the three is one tap from any other.
//
// Three 44px touch targets side by side do not fit a phone-width top strip
// alongside the menu, play name, undo and more buttons it already has to
// share room with - at every required portrait width (320-390) the total is
// over budget even before the play name gets a usable share of it. There,
// `ModeSwitchTrigger` stands in for this component: one 44px button showing
// the current mode, opening `ModeSheet` (in QuickSheets.tsx), which renders
// this same radiogroup full-sized and unconstrained.
// ============================================================================

import type { ReactElement } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { BuildIcon, PresentIcon, PreviewIcon } from '@/ui/icons';
import type { AppMode } from '@/core/types';

const MODES: { mode: AppMode; label: string; icon: ReactElement }[] = [
  { mode: 'build', label: 'Build', icon: <BuildIcon size={16} /> },
  { mode: 'preview', label: 'Preview', icon: <PreviewIcon size={16} /> },
  { mode: 'present', label: 'Present', icon: <PresentIcon size={16} /> },
];

export function ModeSwitch({ onSelect }: { onSelect?: () => void } = {}) {
  const { state } = useAppState();
  const commands = useCommands();

  return (
    <div
      role="radiogroup"
      aria-label="Mode"
      className="flex flex-shrink-0 items-center gap-0.5 rounded-xl border border-slate-400/15 bg-slate-950/60 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]"
    >
      {MODES.map(({ mode, label, icon }) => {
        const checked = state.ui.mode === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={label}
            title={label}
            onClick={() => {
              commands.setMode(mode);
              onSelect?.();
            }}
            className={`touch-target flex items-center justify-center gap-1.5 rounded-lg px-2.5 text-[15px] transition-all ${
              checked
                ? 'bg-sky-400/20 text-sky-300 ring-1 ring-inset ring-sky-400/40 shadow-[0_0_14px_rgba(56,189,248,0.16)]'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
            }`}
          >
            {icon}
            <span className="hidden text-[12px] font-bold lg:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The phone-width stand-in for `ModeSwitch` - see the note above. */
export function ModeSwitchTrigger() {
  const { state, dispatch } = useAppState();
  const current = MODES.find(({ mode }) => mode === state.ui.mode) ?? MODES[0];

  return (
    <button
      type="button"
      onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'mode' })}
      aria-haspopup="dialog"
      aria-label={`Mode: ${current.label}. Activate to switch.`}
      className="touch-target flex flex-shrink-0 items-center justify-center rounded-xl border border-slate-400/15 bg-slate-900/80 text-sky-300 hover:border-sky-400/35 hover:bg-sky-400/15 transition-all"
    >
      {current.icon}
    </button>
  );
}
