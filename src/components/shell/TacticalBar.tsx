// ============================================================================
// TACTICAL BAR
//
// The one row of drawing tools above the rink, on tablets and desktops.
//
//   Add       skater, opponent, goalie, coach, cone, tire, net, divider
//   Setups    formations, coach-fed starts and opponent movement
//   Flip      mirror the drill
//   Clear     remove routes, passes, gear, opponents, or start again
//   Export    share, print, picture, backup file
//   View      which part of the ice fills the screen
//
// Moving, skating and passing are in the dock below the rink, and what can be
// done with a selected player is in the tray that appears when one is
// selected. Each action lives in exactly one place.
//
// Phones get the same tools from the dock's Add sheet and the menu, so this
// row is not shown there.
// ============================================================================

import { useState, useRef, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useViewActions } from './useViewActions';
import { useResponsive } from '@/ui/useResponsive';
import type { PlayFormationPreset } from '@/engine/formations';
import { DEFAULT_JERSEYS, type Tool } from '@/core/types';
import {
  BarrierIcon,
  CoachIcon,
  ConeIcon,
  DeleteIcon,
  ExportIcon,
  FitIcon,
  FormationIcon,
  GoalieIcon,
  HelpIcon,
  MiniNetIcon,
  SwapIcon,
  TireIcon,
} from '@/ui/icons';

type MenuName = 'setups' | 'flip' | 'clear' | 'export';
type PlaceTool = Exclude<Tool, 'move'>;

const BUTTON =
  'flex h-7 min-w-0 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[12px] font-semibold text-slate-300 transition-all hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400';

const CLUSTER =
  'flex items-center gap-0.5 rounded-xl border border-slate-400/15 bg-slate-950/50 p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]';

function Divider() {
  return <div className="mx-1.5 h-4 w-px shrink-0 bg-slate-400/15" aria-hidden="true" />;
}

interface FlyoutProps {
  label: string;
  icon?: ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  children: ReactNode;
  align?: 'left' | 'right';
}

function FlyoutMenu({ label, icon, isOpen, onToggle, onClose, children, align = 'left' }: FlyoutProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!isOpen || !buttonRef.current) return;
    const updatePosition = () => {
      if (!buttonRef.current) return;
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 264;
      const wanted = align === 'right' ? rect.right - menuWidth : rect.left;
      const left = Math.max(8, Math.min(wanted, window.innerWidth - menuWidth - 8));
      setCoords({ top: rect.bottom + 6, left });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, align]);

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target) && buttonRef.current && !buttonRef.current.contains(target)) onClose();
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        buttonRef.current?.focus();
      }
    }
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div className="relative inline-block shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={onToggle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={`${BUTTON} ${isOpen ? 'bg-white/[0.09] text-white' : ''}`}
      >
        {icon}
        <span>{label}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="text-white/40">
          <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen && coords && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          style={{ position: 'fixed', top: `${coords.top}px`, left: `${coords.left}px`, zIndex: 9999 }}
          className="glass-pill w-[272px] max-h-[75vh] overflow-y-auto rounded-2xl p-1.5"
        >
          {children}
        </div>,
        document.body
      )}
    </div>
  );
}

function MenuHeading({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold text-white/45">{children}</div>;
}

function MenuSeparator() {
  return <div className="my-1 h-px bg-white/[0.08]" role="separator" />;
}

function MenuItem({
  label,
  detail,
  onClick,
  tone = 'default',
}: {
  label: string;
  detail?: string;
  onClick: () => void;
  tone?: 'default' | 'danger';
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-white/[0.07] focus-visible:bg-white/[0.07] focus-visible:outline-none ${
        tone === 'danger' ? 'text-red-300' : 'text-white/90'
      }`}
    >
      <span className="text-[13px] font-medium">{label}</span>
      {detail && <span className="text-[11px] text-white/45">{detail}</span>}
    </button>
  );
}

function TeamDot({ color }: { color: string }) {
  return <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/25" style={{ background: color }} aria-hidden="true" />;
}

export function TacticalBar() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { isCompactLandscape, isPhone } = useResponsive();
  const { fit, zoomToZone } = useViewActions();
  const [openMenu, setOpenMenu] = useState<MenuName | null>(null);

  if (state.ui.mode !== 'build' || isCompactLandscape || isPhone) return null;

  const jerseys = state.drill.settings?.jerseys ?? DEFAULT_JERSEYS;
  const closeMenu = () => setOpenMenu(null);
  const toggleMenu = (menu: MenuName) => setOpenMenu(prev => (prev === menu ? null : menu));
  const run = (action: () => unknown) => () => {
    closeMenu();
    void action();
  };

  // Each Add button arms placement: the next tap on the ice puts the item
  // exactly there, then the tool returns to Move. Pressing the armed button
  // again, Cancel on the rink chip, or Escape backs out. Dropping items at a
  // fixed spot in the middle of the ice meant dragging every one of them
  // across the rink afterwards.
  const tool = state.ui.currentTool;
  const arm = (next: PlaceTool) => () => {
    commands.cancelPendingAction();
    commands.setTool(tool === next ? 'move' : next);
  };
  const addButton = (next: PlaceTool) =>
    `${BUTTON} ${tool === next ? 'bg-app-cyan/15 text-white ring-1 ring-inset ring-app-cyan/50' : ''}`;

  const formation = (preset: PlayFormationPreset) => run(() => commands.loadFormation(preset, true));

  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="app-chrome safe-x z-20 flex h-11 flex-shrink-0 items-center justify-between gap-2 border-b border-slate-400/15 bg-[#08101a]/95 px-2.5 select-none"
    >
      <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto scrollbar-hide">
        <div className={CLUSTER} role="group" aria-label="Add players">
          <button type="button" onClick={arm('home')} aria-pressed={tool === 'home'} aria-label="Add a skater" title="Add a skater to your team, then tap the ice" className={addButton('home')}>
            <TeamDot color={jerseys.home} />
            <span className="hidden lg:inline">Skater</span>
          </button>
          <button type="button" onClick={arm('away')} aria-pressed={tool === 'away'} aria-label="Add an opponent" title="Add an opposing skater, then tap the ice" className={addButton('away')}>
            <TeamDot color={jerseys.away} />
            <span className="hidden lg:inline">Opponent</span>
          </button>
          <button type="button" onClick={arm('goalie')} aria-pressed={tool === 'goalie'} aria-label="Add a goalie" title="Add a goalie, then tap near a net" className={addButton('goalie')}>
            <GoalieIcon size={15} />
            <span className="hidden lg:inline">Goalie</span>
          </button>
          <button type="button" onClick={arm('coach')} aria-pressed={tool === 'coach'} aria-label="Add a coach" title="Add a coach, then tap the ice" className={addButton('coach')}>
            <CoachIcon size={15} />
            <span className="hidden lg:inline">Coach</span>
          </button>
        </div>

        <div className={CLUSTER} role="group" aria-label="Add equipment">
          <button type="button" onClick={arm('cone')} aria-pressed={tool === 'cone'} aria-label="Add a cone" title="Add a cone, then tap the ice" className={addButton('cone')}>
            <ConeIcon size={15} />
            <span className="hidden 2xl:inline">Cone</span>
          </button>
          <button type="button" onClick={arm('tire')} aria-pressed={tool === 'tire'} aria-label="Add a tire" title="Add a tire, then tap the ice" className={addButton('tire')}>
            <TireIcon size={15} />
            <span className="hidden 2xl:inline">Tire</span>
          </button>
          <button type="button" onClick={arm('mini-net')} aria-pressed={tool === 'mini-net'} aria-label="Add a mini net" title="Add a mini net, then tap the ice" className={addButton('mini-net')}>
            <MiniNetIcon size={15} />
            <span className="hidden 2xl:inline">Net</span>
          </button>
          <button type="button" onClick={arm('barrier')} aria-pressed={tool === 'barrier'} aria-label="Add a divider" title="Add a cross-ice divider, then tap the ice" className={addButton('barrier')}>
            <BarrierIcon size={15} />
            <span className="hidden 2xl:inline">Divider</span>
          </button>
        </div>

        <Divider />

        <button
          type="button"
          onClick={() => {
            closeMenu();
            dispatch({ type: 'OPEN_SHEET', sheet: 'drill-studio' });
          }}
          aria-label="Open Drill Studio"
          title="Generate a drill from text, stamp live plays, or polish timing"
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-400/15 px-2.5 text-[12px] font-bold text-sky-200 transition-all hover:border-sky-300/50 hover:bg-sky-400/25 hover:text-white"
        >
          <span aria-hidden="true">✦</span>
          <span>Studio</span>
        </button>

        <FlyoutMenu label="Setups" icon={<FormationIcon size={16} />} isOpen={openMenu === 'setups'} onToggle={() => toggleMenu('setups')} onClose={closeMenu}>
          <MenuItem
            label="Drill Studio…"
            detail="Generate from prompt, stamp plays, or polish"
            onClick={run(() => dispatch({ type: 'OPEN_SHEET', sheet: 'drill-studio' }))}
          />
          <MenuSeparator />
          <MenuHeading>Formations</MenuHeading>
          <MenuItem label="Centre faceoff" detail="5 on 5 with both goalies" onClick={formation('faceoff-center')} />
          <MenuItem label="Breakout" detail="5 on 5 from your own zone" onClick={formation('breakout-5v5')} />
          <MenuItem label="3 on 2 rush" onClick={formation('rush-3v2')} />
          <MenuItem label="2 on 1 rush" onClick={formation('rush-2v1')} />
          <MenuItem label="Power play, 1-3-1" onClick={formation('pp-131')} />
          <MenuItem label="Penalty kill box" onClick={formation('pk-box')} />
          <MenuItem label="2-1-2 forecheck" onClick={formation('forecheck-212')} />
          <MenuItem label="1-2-2 neutral zone trap" onClick={formation('trap-122')} />
          <MenuItem label="All formations…" onClick={run(() => dispatch({ type: 'OPEN_SHEET', sheet: 'formations' }))} />
          <MenuSeparator />
          <MenuHeading>Coach starts the play</MenuHeading>
          <MenuItem label="Dump in and chase" detail="Puck goes deep, two forwards go after it" onClick={run(commands.generateDumpAndChase)} />
          <MenuItem label="Rim it around the boards" onClick={run(commands.generateCoachRim)} />
          <MenuItem label="Feed the slot for a shot" onClick={run(commands.generateCoachFeed)} />
          <MenuSeparator />
          <MenuHeading>Give the opponents something to do</MenuHeading>
          <MenuItem label="Defence back off and close the gap" onClick={run(() => commands.generateOpposingDefense('gap'))} />
          <MenuItem label="Forecheck the puck" onClick={run(() => commands.generateOpposingDefense('forecheck'))} />
          <MenuItem label="Penalty kill box shifts" onClick={run(() => commands.generateOpposingDefense('box-shift'))} />
          <MenuItem label="Backcheck through the middle" onClick={run(() => commands.generateOpposingDefense('backcheck'))} />
          <MenuSeparator />
          <MenuItem label="Browse the playbook…" onClick={run(() => dispatch({ type: 'OPEN_SHEET', sheet: 'library' }))} />
        </FlyoutMenu>

        <FlyoutMenu label="Flip" icon={<SwapIcon size={16} />} isOpen={openMenu === 'flip'} onToggle={() => toggleMenu('flip')} onClose={closeMenu}>
          <MenuItem label="Flip top to bottom" detail="Run it down the other wing" onClick={run(() => commands.mirrorDrill('horizontal'))} />
          <MenuItem label="Flip end to end" detail="Run it at the other net" onClick={run(() => commands.mirrorDrill('vertical'))} />
        </FlyoutMenu>

        <FlyoutMenu label="Clear" icon={<DeleteIcon size={16} />} isOpen={openMenu === 'clear'} onToggle={() => toggleMenu('clear')} onClose={closeMenu}>
          <MenuItem label="Skating routes" detail="Players stay where they are" onClick={run(commands.clearMovementRoutes)} />
          <MenuItem label="Passes and shots" onClick={run(commands.clearPuckActions)} />
          <MenuItem label="Equipment" detail="Cones, tires, nets and dividers" onClick={run(commands.clearEquipment)} />
          <MenuItem label="Opponents' routes" onClick={run(commands.clearOpposingRoutes)} />
          <MenuItem label="Opponents" detail="Removes the other team" onClick={run(commands.clearOpponents)} />
          <MenuSeparator />
          <MenuItem label="Start again from a blank lineup" tone="danger" onClick={run(commands.resetBoard)} />
        </FlyoutMenu>

        <FlyoutMenu label="Export" icon={<ExportIcon size={16} />} isOpen={openMenu === 'export'} onToggle={() => toggleMenu('export')} onClose={closeMenu}>
          <MenuItem label="Share a link or video" onClick={run(() => dispatch({ type: 'OPEN_SHEET', sheet: 'share' }))} />
          <MenuItem label="Print…" detail="Bench card or practice sheet" onClick={run(() => dispatch({ type: 'OPEN_SHEET', sheet: 'print-preview' }))} />
          <MenuItem
            label="Save as a picture"
            detail="PNG of the rink diagram"
            onClick={run(async () => {
              const { exportDrillImageFile } = await import('@/ui/exportImage');
              exportDrillImageFile(state.drill);
            })}
          />
          <MenuItem label="Save a backup file" detail="Opens again in PHormation" onClick={run(commands.exportDrills)} />
        </FlyoutMenu>
      </div>

      <div className="hidden shrink-0 items-center gap-1 md:flex" role="group" aria-label="Rink view">
        <div className={CLUSTER}>
          {([
            ['full', 'Full', 'Full sheet view'],
            ['defensive', 'D zone', 'Defensive zone view'],
            ['neutral', 'Neutral', 'Neutral zone view'],
            ['offensive', 'O zone', 'Offensive zone view'],
          ] as const).map(([zone, label, aria]) => (
            <button
              key={zone}
              type="button"
              onClick={() => zoomToZone(zone)}
              aria-label={aria}
              className="h-7 rounded-lg px-2.5 text-[12px] font-semibold text-slate-400 transition-all hover:bg-white/[0.08] hover:text-white"
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={fit} aria-label="Fit whole rink in view" title="Fit the whole rink" className={BUTTON}>
          <FitIcon size={16} />
        </button>
        <button type="button" onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'help' })} aria-label="How to use the whiteboard" title="Help and shortcuts" className={BUTTON}>
          <HelpIcon size={16} />
        </button>
      </div>
    </div>
  );
}
