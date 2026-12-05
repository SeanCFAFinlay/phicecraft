// ============================================================================
// MENU SHEET
//
// The saved-plays library and view controls. It is conditionally mounted, so
// when it is closed there is nothing focusable off-screen for Tab to walk into.
// ============================================================================

import { useRef, type ChangeEvent } from 'react';
import {
  ShareIcon,
  ChartIcon,
  CopyIcon,
  DrillIcon,
  ExportIcon,
  HelpIcon,
  ImageIcon,
  ImportIcon,
  NewDrillIcon,
  PlannerIcon,
  PrintIcon,
  RecoveryIcon,
  RenameIcon,
  SaveIcon,
  SwapIcon,
} from '@/ui/icons';
import { exportDrillImageFile } from '@/ui/exportImage';
import { Sheet } from '../a11y/Sheet';
import { SheetItem, SheetSection } from './QuickSheets';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { JERSEY_COLORS, jerseyColor, type Team } from '@/core/types';

// Moved from RinkChips.tsx along with the workflow chip it used to label.
const STEP_NAMES = { setup: 'Setup', movement: 'Movement', puck: 'Puck actions', review: 'Review' } as const;
const STEP_ORDER = ['setup', 'movement', 'puck', 'review'] as const;

function JerseyRow({ team }: { team: Team }) {
  const { state } = useAppState();
  const commands = useCommands();
  const current = jerseyColor(team, state.drill.settings);

  return (
    <div className="px-3 py-2">
      <div className="ui-label mb-1.5">{team}</div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`${team} jersey colour`}>
        {JERSEY_COLORS.map(colour => {
          const active = current.toLowerCase() === colour.hex.toLowerCase();
          return (
            <button
              key={colour.hex}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={colour.name}
              onClick={() => commands.setJersey(team, colour.hex)}
              className={`h-9 w-9 rounded-full border-2 transition-all flex-shrink-0 ${
                active ? 'border-white ring-2 ring-app-cyan scale-105' : 'border-white/30 hover:border-white/70'
              }`}
              style={{ backgroundColor: colour.hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function MenuSheet() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const close = () => dispatch({ type: 'CLOSE_MENU' });
  const stepIndex = STEP_ORDER.indexOf(state.ui.editorStep);

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset immediately so picking the same file twice still fires a change.
    event.target.value = '';
    if (!file) return;
    await commands.prepareImport(await file.text());
  };

  return (
    <Sheet open={state.ui.showMenu} title="PHormation" side="left" onClose={close}>
      <SheetSection title="This play">
        <SheetItem icon={<SaveIcon />} label="Save play" onClick={() => void commands.saveDrill()} />
        <SheetItem
          icon={<CopyIcon />}
          label="Save as a new play…"
          detail="Keeps the original untouched"
          onClick={() => void commands.saveAsNewPlay()}
        />
        <SheetItem
          icon={<ShareIcon />}
          label="Share this play"
          detail="Send a link, save a video, or print"
          onClick={() => {
            dispatch({ type: 'CLOSE_MENU' });
            dispatch({ type: 'OPEN_SHEET', sheet: 'share' });
          }}
        />
        <SheetItem icon={<RenameIcon />} label="Rename play" onClick={() => void commands.requestRename()} />
        <SheetItem icon={<NewDrillIcon />} label="New drill" onClick={() => void commands.newDrill()} />
      </SheetSection>

      <SheetSection title="Go to">
        <SheetItem
          icon={<NewDrillIcon />}
          label="Drill Studio"
          detail="Describe a drill, stamp live plays, or auto-sync timing"
          onClick={() => {
            dispatch({ type: 'CLOSE_MENU' });
            dispatch({ type: 'OPEN_SHEET', sheet: 'drill-studio' });
          }}
        />
        <SheetItem
          icon={<DrillIcon />}
          label="Browse the playbook"
          detail="Ready-made drills by age group, rink area and length"
          onClick={() => {
            dispatch({ type: 'CLOSE_MENU' });
            dispatch({ type: 'OPEN_SHEET', sheet: 'library' });
          }}
        />
        <SheetItem
          icon={<PlannerIcon />}
          label="Practice plans"
          detail="Put drills together into a timed practice"
          onClick={() => {
            dispatch({ type: 'CLOSE_MENU' });
            dispatch({ type: 'OPEN_SHEET', sheet: 'practice' });
          }}
        />
        <SheetItem
          icon={<DrillIcon />}
          label="Coach workspace"
          detail="Explain the drill, rosters, and importing a sketch"
          onClick={() => { dispatch({ type: 'CLOSE_MENU' }); dispatch({ type: 'OPEN_SHEET', sheet: 'coach' }); }}
        />
      </SheetSection>

      <SheetSection title="Guide">
        <SheetItem
          icon={<ChartIcon />}
          label={`Guide · Step ${stepIndex + 1} of ${STEP_ORDER.length}`}
          detail={STEP_NAMES[state.ui.editorStep]}
          onClick={() => {
            close();
            dispatch({ type: 'OPEN_SHEET', sheet: 'workflow' });
          }}
        />
      </SheetSection>

      <SheetSection title="Jerseys">
        <JerseyRow team="home" />
        <JerseyRow team="away" />
        <SheetItem icon={<SwapIcon />} label="Swap team colours" onClick={commands.swapJerseys} />
      </SheetSection>

      <SheetSection title={`Saved plays (${state.drillList.length})`}>
        {state.drillList.length === 0 ? (
          <p className="px-4 py-2 text-[13px] italic text-white/45">
            Nothing saved yet — use “Save play” above.
          </p>
        ) : (
          state.drillList.map(drill => (
            <div key={drill.id} className="flex items-center gap-1 px-1">
              <div className="min-w-0 flex-1">
                <SheetItem
                  icon={<DrillIcon />}
                  label={drill.name}
                  selected={drill.id === state.drill.id}
                  onClick={() => void commands.loadDrill(drill.id)}
                />
              </div>
              <button
                type="button"
                onClick={() => void commands.deleteDrill(drill.id)}
                aria-label={`Delete ${drill.name}`}
                className="touch-target shrink-0 rounded-xl px-3 text-[13px] text-white/40 hover:bg-red-500/15 hover:text-red-300"
              >
                ✕
              </button>
            </div>
          ))
        )}
      </SheetSection>

      <SheetSection title="Files">
        <SheetItem
          icon={<ImageIcon />}
          label="Save as a picture"
          detail="PNG of the rink diagram"
          onClick={() => {
            exportDrillImageFile(state.drill);
            close();
          }}
        />
        <SheetItem
          icon={<PrintIcon />}
          label="Print…"
          detail="Bench card or practice sheet"
          onClick={() => {
            close();
            dispatch({ type: 'OPEN_SHEET', sheet: 'print-preview' });
          }}
        />
        <SheetItem icon={<ExportIcon />} label="Export all plays (JSON)" detail="A backup file of every saved play" onClick={() => void commands.exportDrills()} />
        <SheetItem
          icon={<ImportIcon />}
          label="Import from a file"
          detail="Imported as copies unless you confirm a replacement"
          onClick={() => fileInputRef.current?.click()}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />
        <SheetItem
          icon={<RecoveryIcon />}
          label="Download recovery data"
          detail="Anything that could not be read is kept here"
          onClick={() => void commands.downloadRecoveryBundle()}
        />
      </SheetSection>

      <SheetSection title="Help">
        <SheetItem
          icon={<HelpIcon />}
          label="How to use PHormation"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'help' })}
        />
        <p className="flex gap-4 px-4 pb-1 pt-2 text-[12px] text-white/45">
          <a href="/privacy.html" target="_blank" rel="noopener" className="underline-offset-2 hover:text-app-cyan hover:underline">
            Privacy policy
          </a>
          <a href="/terms.html" target="_blank" rel="noopener" className="underline-offset-2 hover:text-app-cyan hover:underline">
            Terms of use
          </a>
        </p>
      </SheetSection>
    </Sheet>
  );
}
