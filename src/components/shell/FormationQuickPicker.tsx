// ============================================================================
// DRILL SETUP
//
// Where a drill starts. A coach picks a picture of the ice they want, in one
// tap, instead of clearing a default lineup by hand: blank ice, a full lineup,
// a situation, a team system, or a finished drill from the library.
//
// Zone faceoffs, corners, battles and dump-ins exist in four mirrored copies.
// They are one card each here, with the end and side chosen once above them.
// ============================================================================

import { useMemo, useRef, useState } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useDemoLauncher } from '@/hooks/useDemoLauncher';
import { useFocusTrap } from '@/components/a11y/useFocusTrap';
import { jerseyColor, type DrillSettings } from '@/core/types';
import { FORMATION_PRESETS, type FormationPresetDefinition } from '@/engine/formations';
import { DrillIcon, FormationIcon, NewDrillIcon, PlayIcon } from '@/ui/icons';

type Category = 'All' | FormationPresetDefinition['category'];
const CATEGORIES: Category[] = ['All', 'Quick Drills', 'Rush & Set Plays', 'Special Teams', 'Systems'];

/** The mirrored presets, whose id ends in the end and side they are set at. */
const SPOT = /-(left|right)-(top|bottom)$/;

/** A small rink with the setup on it, drawn from the preset's own players. */
function SetupPreview({ preset, settings }: { preset: FormationPresetDefinition; settings?: DrillSettings }) {
  const { players, paths } = useMemo(() => {
    const placed = preset.players();
    return { players: placed, paths: preset.sequence?.(placed).skatePaths ?? [] };
  }, [preset]);
  const carrier = players.find(player => player.hasPuck);
  const puck = preset.initialPuck ?? (carrier && { x: carrier.x, y: carrier.y + 30 });

  return (
    <svg viewBox="0 0 1000 425" aria-hidden="true" className="block w-full">
      <rect x="4" y="4" width="992" height="417" rx="130" fill="#f4f8fb" stroke="#8fa1b3" strokeWidth="8" />
      <g fill="none" stroke="#d5606b" strokeWidth="4">
        <path d="M500 8V417" strokeWidth="6" strokeDasharray="22 14" />
        <path d="M55 45V380M945 45V380" />
        <circle cx="155" cy="102" r="68" />
        <circle cx="155" cy="323" r="68" />
        <circle cx="845" cy="102" r="68" />
        <circle cx="845" cy="323" r="68" />
      </g>
      <path d="M375 8V417M625 8V417" stroke="#4a78c4" strokeWidth="9" />
      {paths.map(path => (
        <polyline
          key={path.id}
          points={path.points.map(point => `${point.x},${point.y}`).join(' ')}
          fill="none"
          stroke="#1f2937"
          strokeWidth="6"
        />
      ))}
      {players.map(player => (
        <circle
          key={player.id}
          cx={player.x}
          cy={player.y}
          r="22"
          fill={jerseyColor(player.team, settings)}
          stroke={player.role === 'G' ? '#111827' : '#ffffff'}
          strokeWidth="6"
        />
      ))}
      {puck && <circle cx={puck.x} cy={puck.y} r="11" fill="#0b0f14" />}
    </svg>
  );
}

function describe(preset: FormationPresetDefinition): string {
  const skaters = preset.players().filter(player => player.role !== 'G');
  const home = skaters.filter(player => player.team === 'home').length;
  return `${home} home, ${skaters.length - home} away`;
}

/** Always mounted, so the demo can start after this has closed. */
export function DrillSetup() {
  const { state, dispatch } = useAppState();
  const close = () => dispatch({ type: 'CLOSE_SHEET' });
  const demo = useDemoLauncher(close);

  if (state.ui.openSheet !== 'formations') return null;
  return <DrillSetupDialog onClose={close} demo={demo} />;
}

function DrillSetupDialog({
  onClose,
  demo,
}: {
  onClose: () => void;
  demo: ReturnType<typeof useDemoLauncher>;
}) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const [category, setCategory] = useState<Category>('All');
  const [query, setQuery] = useState('');
  const [end, setEnd] = useState('right');
  const [side, setSide] = useState('bottom');
  const closeRef = useRef<HTMLButtonElement>(null);
  const containerRef = useFocusTrap<HTMLDivElement>({
    active: true,
    onEscape: onClose,
    initialFocus: closeRef,
  });

  const presets = useMemo(() => {
    const wanted = query.toLowerCase().trim();
    return FORMATION_PRESETS.filter(preset => {
      const spot = SPOT.exec(preset.id);
      if (spot && (spot[1] !== end || spot[2] !== side)) return false;
      if (category !== 'All' && preset.category !== category) return false;
      return `${preset.title} ${preset.subtitle} ${preset.category}`.toLowerCase().includes(wanted);
    });
  }, [category, query, end, side]);

  const blankIce = async () => {
    onClose();
    const result = await commands.clearIce();
    // Armed and ready: the next tap on the ice places the first player.
    if (result.status === 'done') commands.setTool('home');
  };

  const disabled = state.ui.mode !== 'build';
  const field = 'min-h-[44px] rounded-lg border border-app-border bg-app-raised px-3 text-[14px] text-app-text';

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" onPointerDown={onClose} aria-hidden="true" />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Set up drill"
        tabIndex={-1}
        className="sheet-enter safe-bottom relative flex max-h-[94dvh] w-full max-w-5xl flex-col rounded-t-2xl border border-app-border bg-app-surface shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center gap-3 px-4 pb-2 pt-3">
          <h2 className="flex-1 text-[18px] font-bold text-app-text">Set up drill</h2>
          <button ref={closeRef} type="button" onClick={onClose} className="ui-btn">
            Close
          </button>
        </div>

        <div className="sheet-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4" tabIndex={0}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button type="button" disabled={disabled} onClick={() => void blankIce()} className="ui-btn">
              <NewDrillIcon size={18} /> Blank ice
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onClose();
                void commands.resetBoard();
              }}
              className="ui-btn"
            >
              <FormationIcon size={18} /> Full lineup
            </button>
            <button type="button" onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'library' })} className="ui-btn">
              <DrillIcon size={18} /> Drill library
            </button>
            <button
              type="button"
              disabled={disabled || demo.loading}
              onClick={() => void demo.watch()}
              className="ui-btn"
            >
              <PlayIcon size={18} /> {demo.loading ? 'Loading demo…' : 'Watch 3D demo'}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              aria-label="Search setups"
              placeholder="Search setups"
              className={`${field} min-w-[180px] flex-1 placeholder:text-app-muted`}
            />
            <label className="flex items-center gap-2 text-[13px] text-app-muted">
              Rink end
              <select value={end} onChange={event => setEnd(event.target.value)} className={field}>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-app-muted">
              Board side
              <select value={side} onChange={event => setSide(event.target.value)} className={field}>
                <option value="top">Upper</option>
                <option value="bottom">Lower</option>
              </select>
            </label>
          </div>

          <div role="group" aria-label="Setup type" className="mt-2 flex flex-wrap gap-1">
            {CATEGORIES.map(name => (
              <button
                key={name}
                type="button"
                aria-pressed={category === name}
                onClick={() => setCategory(name)}
                className="ui-segment-item"
              >
                {name}
              </button>
            ))}
          </div>

          {presets.length === 0 ? (
            <p className="py-10 text-center text-[14px] text-app-muted">
              No setup matches “{query}”. Try “faceoff”, “rush” or “power play”.
            </p>
          ) : (
            <ul className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {presets.map(preset => (
                <li key={preset.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    title={preset.subtitle}
                    onClick={() => {
                      onClose();
                      void commands.loadFormation(preset.id);
                    }}
                    className="flex h-full w-full flex-col gap-2 rounded-xl border border-app-border bg-app-raised p-2 text-left transition-colors hover:border-app-cyan disabled:opacity-40"
                  >
                    <SetupPreview preset={preset} settings={state.drill.settings} />
                    <span className="px-1 pb-1">
                      <span className="block text-[14px] font-semibold leading-tight text-app-text">
                        {preset.title.replace(/ · (left|right) (upper|lower)$/, '')}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-app-muted">{describe(preset)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
