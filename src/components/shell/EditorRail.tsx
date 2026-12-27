// ============================================================================
// EDITOR RAIL
//
// The desktop and tablet tool palette: everything that goes on the ice, in one
// place, always visible. Phones use `ToolDock` instead.
//
// Choosing a player or a piece of gear ARMS it; each tap on the ice then drops
// one, until Done, Escape or another tool. Nothing is placed by the button
// itself, so a coach never has to hunt for an object that landed by itself.
// ============================================================================

import type { ReactNode } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useDrawActions } from '@/hooks/useDrawActions';
import { jerseyColor, type Tool } from '@/core/types';
import {
  BarrierIcon,
  CoachIcon,
  ConeIcon,
  FormationIcon,
  GoalieIcon,
  MiniNetIcon,
  MoveIcon,
  PassIcon,
  ShootIcon,
  SkateIcon,
  TireIcon,
} from '@/ui/icons';
import { Popover } from './Popover';

function Tile({
  icon,
  label,
  hint,
  active = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} title={hint} className="ui-tile">
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="px-1 pb-1 text-[12px] font-semibold text-app-muted">{title}</h2>
      <div className="grid grid-cols-2 gap-1">{children}</div>
    </section>
  );
}

/** A token in the team's real jersey colour, so the button matches the ice. */
function JerseyDot({ color }: { color: string }) {
  return (
    <span aria-hidden="true" className="h-5 w-5 rounded-full border-2 border-white" style={{ backgroundColor: color }} />
  );
}

export function EditorRail() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const draw = useDrawActions();

  const tool = state.ui.currentTool;
  const pending = state.pendingAction.kind;
  const settings = state.drill.settings;

  const place = (next: Tool) => () => {
    commands.cancelPendingAction();
    commands.setTool(tool === next ? 'move' : next);
  };

  const drawOpponent = () => {
    const opponent = state.drill.players.find(p => p.team === 'away' && p.role !== 'G');
    if (!opponent) return commands.guide('Place an away player first.');
    commands.selectPlayer(opponent.id);
    commands.setTool('move');
    commands.setPendingAction({ kind: 'draw-route', playerId: opponent.id });
  };

  return (
    <nav
      aria-label="Editing tools"
      className="app-chrome safe-x safe-bottom sheet-scroll w-[152px] shrink-0 overflow-y-auto border-r border-app-border bg-app-surface"
    >
      <div className="flex flex-col gap-2.5 p-2">
        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'formations' })}
          aria-haspopup="dialog"
          title="Choose a starting setup (F)"
          className="ui-btn ui-btn-primary w-full"
        >
          <FormationIcon size={18} />
          Set up drill
        </button>

        <Group title="Draw">
          <Tile icon={<MoveIcon />} label="Move" hint="Select and move (V)" active={tool === 'move' && pending === 'none'} onClick={draw.move} />
          <Tile icon={<SkateIcon />} label="Skate" hint="Draw a skating route (R)" active={pending === 'draw-route'} onClick={draw.skate} />
          <Tile icon={<PassIcon />} label="Pass" hint="Pass to a teammate (P)" active={pending === 'pass'} onClick={draw.pass} />
          <Tile icon={<ShootIcon />} label="Shoot" hint="Shoot on net (S)" onClick={draw.shoot} />
        </Group>

        <Group title="Players">
          <Tile icon={<JerseyDot color={jerseyColor('home', settings)} />} label="Home" hint="Place home players (H)" active={tool === 'home'} onClick={place('home')} />
          <Tile icon={<JerseyDot color={jerseyColor('away', settings)} />} label="Away" hint="Place away players (A)" active={tool === 'away'} onClick={place('away')} />
          <Tile icon={<GoalieIcon />} label="Goalie" hint="Place a goalie (G)" active={tool === 'goalie'} onClick={place('goalie')} />
          <Tile icon={<CoachIcon />} label="Coach" hint="Place a coach" active={tool === 'coach'} onClick={place('coach')} />
        </Group>

        <Group title="Equipment">
          <Tile icon={<ConeIcon />} label="Cone" hint="Place cones (C)" active={tool === 'cone'} onClick={place('cone')} />
          <Tile icon={<TireIcon />} label="Tire" hint="Place tires" active={tool === 'tire'} onClick={place('tire')} />
          <Tile icon={<MiniNetIcon />} label="Mini net" hint="Place mini nets (N)" active={tool === 'mini-net'} onClick={place('mini-net')} />
          <Tile icon={<BarrierIcon />} label="Divider" hint="Place divider pads" active={tool === 'barrier'} onClick={place('barrier')} />
        </Group>

        <Popover
          label="Auto-defend"
          placement="right"
          className="ui-btn w-full"
          items={[
            { label: 'Gap control', detail: 'Defence pair retreats to the slot', onSelect: () => commands.generateOpposingDefense('gap') },
            { label: 'Forecheck pressure', detail: 'First two forwards hunt the puck', onSelect: () => commands.generateOpposingDefense('forecheck') },
            { label: 'Penalty kill box', detail: 'Box slides toward the puck', onSelect: () => commands.generateOpposingDefense('box-shift') },
            { label: 'Backcheck', detail: 'Forwards sprint back to the slot', onSelect: () => commands.generateOpposingDefense('backcheck') },
            { label: 'Draw an opponent route', detail: 'Sketch one yourself', onSelect: drawOpponent },
            { label: 'Clear opponent routes', tone: 'danger', onSelect: () => commands.clearOpposingRoutes() },
          ]}
        >
          Auto-defend
        </Popover>
      </div>
    </nav>
  );
}
