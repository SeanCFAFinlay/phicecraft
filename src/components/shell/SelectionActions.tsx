// ============================================================================
// SELECTION ACTIONS
//
// The buttons for whatever is selected. The phone tray and the desktop context
// bar render this same row, so neither can offer something the other lacks.
// ============================================================================

import { useCommands } from '@/hooks/useAppState';
import { useHoldProgress } from '@/hooks/useEditorRuntime';
import { usePuckActions } from '@/hooks/usePuckActions';
import { useSelection } from '@/hooks/useSelection';
import { CopyIcon, DeleteIcon, DetailsIcon, MoveIcon, PuckIcon } from '@/ui/icons';
import { PuckActionButtons } from './PuckActions';

export function SelectionActions({ compact }: { compact: boolean }) {
  const commands = useCommands();
  const hold = useHoldProgress();
  const { carrier } = usePuckActions();
  const selection = useSelection();
  const { player } = selection;

  if (!selection.visible) return null;

  const text = (label: string) => (compact ? null : <span>{label}</span>);

  return (
    <div role="group" aria-label="Selection" className="flex h-full items-center gap-1.5">
      <span className="max-w-[160px] shrink-0 truncate px-1 text-[14px] font-bold text-app-text">
        {selection.label}
        {player?.name && !compact ? ` ${player.name}` : ''}
      </span>

      {player && (
        <>
          <button
            type="button"
            onClick={() => commands.beginPlayerMove(player.id)}
            // Named for its player: the tools have a Move button too, and two
            // controls reading just "Move" cannot be told apart by ear.
            aria-label={`Move #${player.number}`}
            title="Move"
            className="ui-btn relative overflow-hidden"
          >
            {/* Hold-to-move progress, when that shortcut is being used. */}
            {hold.playerId === player.id && hold.fraction > 0 && (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-app-cyan/25"
                style={{ width: `${hold.fraction * 100}%` }}
              />
            )}
            <MoveIcon size={16} />
            {text('Move')}
          </button>
          {/* No Skate here: the tool itself already acts on the selection.
              The player with the puck can pass or shoot from here, so a chain
              of passes is one tap each: a pass selects its receiver. */}
          <PuckActionButtons onlyFor={player.id} compact={compact} />
          {carrier?.id !== player.id && (
            <button
              type="button"
              onClick={() => void commands.setPuckCarrier(player.id)}
              aria-label={`Give puck to #${player.number}`}
              title="Give puck"
              className="ui-btn"
            >
              <PuckIcon size={16} />
              {text('Give puck')}
            </button>
          )}
        </>
      )}

      {selection.canDuplicate && (
        <button type="button" onClick={selection.duplicate} aria-label="Duplicate" title="Duplicate (Ctrl D)" className="ui-btn">
          <CopyIcon size={16} />
          {text('Duplicate')}
        </button>
      )}

      {(player || selection.event) && (
        <button type="button" onClick={selection.openDetails} aria-label="Details" title="Details (Enter)" className="ui-btn">
          <DetailsIcon size={16} />
          {text('Details')}
        </button>
      )}

      <button type="button" onClick={selection.remove} aria-label="Delete" title="Delete" className="ui-btn ui-btn-danger">
        <DeleteIcon size={16} />
        {text('Delete')}
      </button>
    </div>
  );
}
