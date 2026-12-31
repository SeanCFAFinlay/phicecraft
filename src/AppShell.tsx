// ============================================================================
// APP SHELL
//
// Mobile-first shell:
//
//   top strip   (menu · brand · name · save status · undo · more)
//   rink        (flex-1, everything else floats over it as a chip)
//   transport   (compact playback)
//   tool dock   (Select · Add · Action · Erase · Play)
//
// Everything else is a sheet, opened on demand. Secondary surfaces are
// lazy-loaded so none of them are on the path to first interaction.
// ============================================================================

import { Suspense, lazy, useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { IntelligenceBadge } from '@/components/intelligence/IntelligenceBadge';
import type { RenderQuality } from '@/render/quality';
import { useAppServices, useAppState } from '@/hooks/useAppState';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import { TABLETOP_MIN_TILT } from '@/core/constants';
import { loadBoard3D } from '@/render3d/loadBoard3D';
import { fetchScreensWhenIdle } from '@/ui/fetchScreensWhenIdle';
import { setCentreIceLogo } from '@/render/teamLogo';
import { CanvasSurface } from '@/components/canvas/CanvasSurface';
import { TopStrip } from '@/components/shell/TopStrip';
import { TacticalBar } from '@/components/shell/TacticalBar';
import { ContextTray } from '@/components/shell/ContextTray';
import { Transport } from '@/components/shell/Transport';
import { PreviewBar } from '@/components/shell/PreviewBar';
import { PresentOverlay } from '@/components/shell/PresentOverlay';
import { ActionChip } from '@/components/shell/RinkChips';
import { WelcomeScreen } from '@/components/shell/WelcomeScreen';
import { useKeyboardShortcuts } from '@/components/shell/useKeyboardShortcuts';
import { ToastHost } from '@/components/Toast';
import { DialogHost } from '@/components/DialogHost';
import { SheetLoading } from '@/components/SheetLoading';
import { LiveRegion } from '@/components/a11y/LiveRegion';
import { ViewControls } from '@/components/ViewControls';
import { ValidationPanel } from '@/components/ValidationPanel';
import { AddSheet, ModeSheet, PossessionSheet, ViewSheet, WorkflowSheet } from '@/components/sheets/QuickSheets';
import { UpdateBanner } from '@/pwa/UpdateBanner';
import { useResponsive } from '@/ui/useResponsive';
import { SketchReference } from '@/features/coaching/SketchReference';
import { ReplayHud } from '@/components/shell/ReplayHud';

// Secondary surfaces: none of these are needed to draw the rink, select a
// player, or recover from an error, so they are not in the initial bundle.
// The library carries the whole drill catalogue with it. A coach who never
// opens it should not pay for 24 drill documents on the way to first paint.
const CoachWorkspace = lazy(() => import('@/features/coaching/CoachWorkspace').then(module => ({ default: module.CoachWorkspace })));
const SharedPracticeSheet = lazy(() =>
  import('@/features/practice/SharedPracticeSheet').then(module => ({ default: module.SharedPracticeSheet }))
);
const LineupSheet = lazy(() =>
  import('@/features/lineup/LineupSheet').then(module => ({ default: module.LineupSheet }))
);
const PracticePage = lazy(() =>
  import('@/features/practice/PracticePage').then(module => ({ default: module.PracticePage }))
);
const LibraryPage = lazy(() =>
  import('@/features/library/LibraryPage').then(module => ({ default: module.LibraryPage }))
);
const ShareSheet = lazy(() =>
  import('@/features/share/ShareSheet').then(module => ({ default: module.ShareSheet }))
);
const MenuSheet = lazy(() =>
  import('@/components/sheets/MenuSheet').then(module => ({ default: module.MenuSheet }))
);
const MoreSheet = lazy(() =>
  import('@/components/sheets/MoreSheet').then(module => ({ default: module.MoreSheet }))
);
const PlaybackSheet = lazy(() =>
  import('@/components/sheets/PlaybackSheet').then(module => ({ default: module.PlaybackSheet }))
);
const HelpSheet = lazy(() =>
  import('@/components/sheets/HelpSheet').then(module => ({ default: module.HelpSheet }))
);
const ImportPreviewSheet = lazy(() =>
  import('@/components/sheets/ImportPreviewSheet').then(module => ({
    default: module.ImportPreviewSheet,
  }))
);
const PlayerInspector = lazy(() =>
  import('@/components/inspectors/PlayerInspector').then(module => ({
    default: module.PlayerInspector,
  }))
);
const EventInspector = lazy(() =>
  import('@/components/inspectors/EventInspector').then(module => ({
    default: module.EventInspector,
  }))
);
const DiagnosticsOverlay = lazy(() =>
  import('@/components/DiagnosticsOverlay').then(module => ({ default: module.DiagnosticsOverlay }))
);
const FormationQuickPicker = lazy(() =>
  import('@/components/shell/FormationQuickPicker').then(module => ({
    default: module.FormationQuickPicker,
  }))
);
const DrillStudioSheet = lazy(() =>
  import('@/components/sheets/DrillStudioSheet').then(module => ({
    default: module.DrillStudioSheet,
  }))
);
const PlayerViewSheet = lazy(() =>
  import('@/features/share/PlayerViewSheet').then(module => ({
    default: module.PlayerViewSheet,
  }))
);
const PrintPreviewModal = lazy(() =>
  import('@/components/shell/PrintPreviewModal').then(module => ({
    default: module.PrintPreviewModal,
  }))
);
const IntelligencePanel = lazy(() =>
  import('@/components/intelligence/IntelligencePanel').then(module => ({
    default: module.IntelligencePanel,
  }))
);

// The true-3D presentation (Phase 4). A coach who never tilts into 3D never
// parses or executes three.js: this chunk is not requested until the render
// below actually mounts it.
const Board3D = lazy(loadBoard3D);

export function AppShell() {
  const { state, dispatch } = useAppState();
  const [isIntelligenceOpen, setIsIntelligenceOpen] = useState(false);
  const { importPreviews } = useAppServices();
  const { camera, quality: qualityStore } = useEditorRuntime();
  const { isDesktop, isPhone, isCompactLandscape } = useResponsive();
  // Subscribe only to the boolean 2D/3D transition so panning, zooming, and
  // 3D orbiting never trigger 60fps whole-app React re-renders.
  const getIs3D = () => (camera.getSnapshot().camera.tilt ?? 0) > TABLETOP_MIN_TILT;
  const is3D = useSyncExternalStore(camera.subscribe, getIs3D, getIs3D);
  // The SAME auto-degrade tier the 2D canvas path computes from its own
  // frame times (qualityStore.ts) - Board3D reads it live rather than
  // hard-coding 'high', so a phone that has already degraded on the flat
  // board does not restart at full shadow-mapped quality on tilting in.
  const quality: RenderQuality = useSyncExternalStore(
    qualityStore.subscribe,
    qualityStore.getSnapshot,
    qualityStore.getSnapshot
  );

  // A full sheet on a phone shows the players too small to place accurately,
  // so a drill opens framed on the offensive zone instead - full ice stays
  // one tap away, in the cycle button or Fit. Two triggers, because a
  // brand-new drill is NOT an empty one: `NEW_DRILL` stamps the default
  // 12-player lineup, so waiting for zero players would never fire for the
  // case the feature was written for. The zero-player check is a secondary
  // trigger, for a drill that is genuinely empty regardless of how it was
  // reached (e.g. every player removed by hand). Guarded per drill id so it
  // fires once, not every time a player is added or removed afterwards.
  const appliedZoneFor = useRef<string | null>(null);
  useEffect(() => {
    if (!isPhone || state.currentDrillId === null) return;
    if (appliedZoneFor.current === state.currentDrillId) return;
    appliedZoneFor.current = state.currentDrillId;
    const isFreshlyCreated = state.currentDrillId === state.lastCreatedDrillId;
    if (isFreshlyCreated || state.drill.players.length === 0) camera.zoomToZone('offensive');
  }, [isPhone, state.currentDrillId, state.lastCreatedDrillId, state.drill.players.length, camera]);

  // The command layer parses the file and publishes the preview here; this
  // component only renders it.
  const importPreview = useSyncExternalStore(
    importPreviews.subscribe,
    importPreviews.getSnapshot,
    importPreviews.getSnapshot
  );

  useKeyboardShortcuts();
  useEffect(() => fetchScreensWhenIdle(), []);

  // The home team's logo is painted at centre ice by every renderer.
  const homeLogo = state.drill.settings?.coaching?.logos?.home;
  useEffect(() => setCentreIceLogo(homeLogo), [homeLogo]);

  // Auto-open read-only Player View when visiting a shared `?player=1` link.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('player') === '1') {
      dispatch({ type: 'OPEN_SHEET', sheet: 'player-view' });
    }
  }, [dispatch]);

  const mode = state.ui.mode;

  return (
    <div className="app-chrome flex h-full w-full flex-col overflow-hidden bg-app-bg text-app-text">
      {mode !== 'present' && <TopStrip />}
      {mode === 'build' && <TacticalBar />}

      <main className="relative min-h-0 flex-1 overflow-hidden bg-[#0a1520]">
        {is3D ? (
          // `is3D` only flips once ViewControls' toggle has already AWAITED
          // `loadBoard3D()` (see ViewControls.tsx's own header) - so by the
          // time this branch is reached on a real tilt-in, the chunk is
          // already resolved and this Suspense practically never actually
          // suspends. The fallback is CanvasSurface itself anyway, not a
          // spinner, as a last-resort safety net for the one remaining sliver
          // it could still matter: a caller that sets `camera.tilt` past
          // TABLETOP_MIN_TILT some OTHER way (bypassing ViewControls' guard) -
          // a fresh CanvasSurface mounted there is a correct instant of the
          // already-loaded flat 2D board, not a blank one.
          <Suspense fallback={<CanvasSurface />}>
            <Board3D quality={quality} />
          </Suspense>
        ) : (
          <CanvasSurface />
        )}


        {/* Everywhere else the instruction is a row in the bottom tray. */}
        {mode === 'build' && isCompactLandscape && <ActionChip />}
        {!is3D && <SketchReference key={state.drill.id} />}
        {mode !== 'present' && <ReplayHud />}
        <UpdateBanner />
        <ToastHost />
        {mode !== 'present' && <ViewControls />}
        {mode === 'build' && isPhone && !isCompactLandscape && (
          <button
            type="button"
            onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'drill-studio' })}
            aria-label="Open Drill Studio"
            aria-haspopup="dialog"
            className="glass-pill touch-target absolute bottom-3 left-3 z-20 flex h-9 items-center gap-1.5 rounded-full border-sky-400/35 px-3 text-[12px] font-bold text-sky-200 transition-all hover:brightness-110 active:scale-95"
          >
            <span aria-hidden="true">✦</span>
            <span>Studio</span>
          </button>
        )}
        {mode !== 'present' && isDesktop && <ValidationPanel />}
        {mode !== 'present' && (
          <IntelligenceBadge
            isOpen={isIntelligenceOpen}
            onToggle={() => setIsIntelligenceOpen(prev => !prev)}
          />
        )}
        {isIntelligenceOpen && (
          <Suspense fallback={<SheetLoading label="Checking the play" />}>
            <IntelligencePanel onClose={() => setIsIntelligenceOpen(false)} />
          </Suspense>
        )}

        <Suspense fallback={null}>{state.ui.showDiagnostics && <DiagnosticsOverlay />}</Suspense>

        {mode === 'present' && <PresentOverlay />}
      </main>

      {/* On a landscape phone the transport lives inside the dock instead of
          taking a second row of its own. Outside Build, the dock and its
          transport are not rendered at all - Preview gets its own read-only
          surface below; Present gets one in a later task. */}
      {mode === 'build' && !isCompactLandscape && <Transport />}
      {mode === 'build' && <ContextTray />}
      {mode === 'preview' && <PreviewBar />}

      {/* Sheets and inspectors. Conditionally mounted, so nothing focusable
          sits off-screen when they are closed. */}
      <AddSheet />
      <PossessionSheet />
      <WorkflowSheet />
      <ViewSheet />
      <ModeSheet />

      <Suspense fallback={<SheetLoading />}>
        {state.ui.openSheet === 'coach' && <CoachWorkspace />}
        {state.ui.openSheet === 'library' && <LibraryPage />}
        {state.ui.openSheet === 'practice' && <PracticePage />}
        {state.ui.openSheet === 'shared-practice' && (
          <SharedPracticeSheet onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />
        )}
        {state.ui.openSheet === 'lineup' && <LineupSheet onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />}
        {state.ui.showMenu && <MenuSheet />}
        {state.ui.openSheet === 'more' && <MoreSheet />}
        {state.ui.openSheet === 'playback' && <PlaybackSheet />}
        {state.ui.openSheet === 'help' && <HelpSheet />}
        {state.ui.openSheet === 'formations' && (
          <FormationQuickPicker onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />
        )}
        {state.ui.openSheet === 'drill-studio' && (
          <DrillStudioSheet onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />
        )}
        {state.ui.openSheet === 'player-view' && (
          <PlayerViewSheet onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />
        )}
        {state.ui.openSheet === 'print-preview' && (
          <PrintPreviewModal onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />
        )}
        {state.ui.openSheet === 'share' && <ShareSheet onClose={() => dispatch({ type: 'CLOSE_SHEET' })} />}
        {state.ui.openSheet === 'import-preview' && (
          <ImportPreviewSheet
            preview={importPreview}
            onClose={() => {
              importPreviews.clear();
              dispatch({ type: 'CLOSE_SHEET' });
            }}
          />
        )}
        {state.ui.inspector.kind === 'player' && <PlayerInspector />}
        {state.ui.inspector.kind === 'event' && <EventInspector />}
      </Suspense>

      <WelcomeScreen />
      <DialogHost />
      <LiveRegion />
    </div>
  );
}
