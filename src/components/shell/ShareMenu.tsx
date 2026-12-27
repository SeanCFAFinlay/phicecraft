// ============================================================================
// SHARE MENU
//
// Everything that takes a drill out of the app, behind one button.
// ============================================================================

import { useAppState, useCommands } from '@/hooks/useAppState';
import { migrateV2ToV3 } from '@/domain/v3/migrateV2ToV3';
import { exportDrillImageFile } from '@/ui/exportImage';
import { printSingleDrillCard } from '@/ui/exportDrillCard';
import { ExportIcon, ImageIcon, PrintIcon, SaveIcon } from '@/ui/icons';
import { Popover } from './Popover';

export function ShareMenu({ showLabel }: { showLabel: boolean }) {
  const { state, dispatch } = useAppState();
  const commands = useCommands();

  return (
    <Popover
      label="Share or print"
      className="ui-btn"
      items={[
        {
          label: 'Print practice sheet',
          detail: 'Check the layout first',
          icon: <PrintIcon />,
          onSelect: () => dispatch({ type: 'OPEN_SHEET', sheet: 'print-preview' }),
        },
        {
          label: 'Print bench card',
          detail: 'Pocket size, cut out',
          icon: <PrintIcon />,
          onSelect: () => printSingleDrillCard(migrateV2ToV3(state.drill)),
        },
        {
          label: 'Save as picture',
          detail: 'PNG for messages and slides',
          icon: <ImageIcon />,
          onSelect: () => exportDrillImageFile(state.drill),
        },
        {
          label: 'Back up plays',
          detail: 'File you can import later',
          icon: <SaveIcon />,
          onSelect: () => void commands.exportDrills(),
        },
      ]}
    >
      <ExportIcon size={18} />
      {showLabel && <span>Share</span>}
    </Popover>
  );
}
