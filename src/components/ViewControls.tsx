// ============================================================================
// VIEW CONTROLS
//
// The tabletop (true-3D) camera cluster. It writes straight into the camera
// store, so leaning the rink back does not republish application state - and
// the animation respects reduced motion.
//
// Entering 3D loads Board3D's chunk (three.js + its GLB models, ~500 KB)
// BEFORE animating the tilt past TABLETOP_MIN_TILT, rather than after. Tilt
// alone is what AppShell swaps CanvasSurface out on (`is3D`), so animating it
// first would open a real window - the length of the chunk fetch - where
// AppShell has already unmounted CanvasSurface and Board3D's lazy import
// hasn't resolved yet, and Suspense falls back to a FRESH CanvasSurface whose
// own tilt is already past the threshold. Before Task 6 that fallback drew a
// graceful degraded pseudo-3D pass; Task 6 deleted that pass, so the same
// fallback would now render a flat rink on the tabletop's dark gradient - a
// visibly broken transitional frame, not the "never blank the board" contract
// AppShell's own Suspense comment promises. Awaiting the chunk first means
// `is3D` never flips true until Board3D is already resolved, so the Suspense
// fallback is never actually reached on a real tilt-in (only, harmlessly, on
// the already-loaded mount tick that follows).
// ============================================================================

import { useAppState } from '@/hooks/useAppState';
import { useResponsive } from '@/ui/useResponsive';
import { useViewActions } from '@/components/shell/useViewActions';
import { FitIcon, RotateLeftIcon, RotateRightIcon } from '@/ui/icons';

export function ViewControls() {
  const { dispatch } = useAppState();
  const { isCompactLandscape, isPhone } = useResponsive();
  const {
    is3D,
    loadingBoard3D,
    toggle3D,
    spinLeft,
    spinRight,
    setPresetBroadcast,
    setPresetEndZone,
    setPresetTactical,
    setPresetPOV,
    fit,
  } = useViewActions();

  const pillBtn =
    'touch-target flex h-9 w-10 items-center justify-center rounded-xl text-slate-200 transition-all hover:bg-white/[0.1] hover:text-white active:scale-95 disabled:opacity-35';

  if (isPhone) {
    if (is3D) {
      return (
        <div
          className={`glass-pill absolute right-2 z-20 flex items-center gap-0.5 rounded-xl p-0.5 ${isCompactLandscape ? 'top-1.5' : 'top-2.5'}`}
          role="group"
          aria-label="3D camera angles"
        >
          <button
            type="button"
            onClick={toggle3D}
            aria-label="Switch to flat 2D view"
            className="touch-target flex h-9 items-center justify-center rounded-lg bg-sky-400/20 px-2.5 text-[12px] font-extrabold text-sky-300"
          >
            2D
          </button>
          <button
            type="button"
            onClick={setPresetBroadcast}
            aria-label="Broadcast 3D camera angle"
            className="touch-target flex h-9 items-center justify-center rounded-lg px-2 text-[12px] font-bold text-slate-200 hover:bg-white/[0.08]"
          >
            Side
          </button>
          <button
            type="button"
            onClick={setPresetEndZone}
            aria-label="Behind the net 3D camera angle"
            className="touch-target flex h-9 items-center justify-center rounded-lg px-2 text-[12px] font-bold text-slate-200 hover:bg-white/[0.08]"
          >
            Net
          </button>
          <button
            type="button"
            onClick={setPresetPOV}
            aria-label="Player POV 3D camera angle"
            className="touch-target flex h-9 items-center justify-center rounded-lg px-2 text-[12px] font-bold text-amber-300 hover:bg-amber-400/15"
          >
            POV
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'view' })}
            aria-haspopup="dialog"
            aria-label="Open view controls"
            className="touch-target flex h-9 items-center justify-center rounded-lg px-2 text-[12px] font-bold text-slate-300 hover:bg-white/[0.08]"
          >
            ⋯
          </button>
        </div>
      );
    }

    return (
      <div className={`absolute right-2.5 z-20 ${isCompactLandscape ? 'top-2' : 'top-2.5'}`}>
        <button
          type="button"
          onClick={() => dispatch({ type: 'OPEN_SHEET', sheet: 'view' })}
          aria-haspopup="dialog"
          aria-label="Open view controls"
          className="glass-pill touch-target flex items-center justify-center rounded-xl px-3 text-[12px] font-extrabold tracking-[0.06em] text-sky-300 transition-all hover:brightness-110"
        >
          VIEW
        </button>
      </div>
    );
  }

  return (
    <div
      className={`glass-pill absolute right-3 z-20 flex flex-col items-center gap-0.5 rounded-2xl p-1 ${isCompactLandscape ? 'top-2' : 'top-3'}`}
    >
      <button
        type="button"
        onClick={toggle3D}
        disabled={loadingBoard3D}
        aria-pressed={is3D}
        aria-busy={loadingBoard3D}
        aria-label={
          loadingBoard3D
            ? 'Loading the 3D view'
            : is3D
              ? 'Switch to the flat top-down view'
              : 'Switch to the tabletop 3D view'
        }
        className={`touch-target flex h-9 w-10 items-center justify-center rounded-xl text-[12px] font-extrabold tracking-wide transition-all active:scale-95 disabled:opacity-35 ${
          is3D
            ? 'bg-sky-400/20 text-sky-300 ring-1 ring-inset ring-sky-400/45 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
            : 'text-sky-300 hover:bg-white/[0.1] hover:text-white'
        }`}
      >
        {is3D ? '2D' : '3D'}
      </button>

      {is3D && (
        <>
          <div className="my-0.5 h-px w-6 bg-slate-400/20" aria-hidden="true" />
          <button
            type="button"
            onClick={spinLeft}
            aria-label="Spin the rink left"
            className={pillBtn}
          >
            <RotateLeftIcon size={15} />
          </button>

          <button
            type="button"
            onClick={spinRight}
            aria-label="Spin the rink right"
            className={pillBtn}
          >
            <RotateRightIcon size={15} />
          </button>

          <div className="my-0.5 h-px w-6 bg-slate-400/20" aria-hidden="true" />

          <button
            type="button"
            onClick={setPresetBroadcast}
            aria-label="Broadcast 3D camera angle"
            title="Broadcast side angle"
            className={`${pillBtn} text-[10px] font-bold tracking-tight`}
          >
            Side
          </button>

          <button
            type="button"
            onClick={setPresetEndZone}
            aria-label="Behind the net 3D camera angle"
            title="Behind the net view"
            className={`${pillBtn} text-[10px] font-bold tracking-tight`}
          >
            Net
          </button>

          <button
            type="button"
            onClick={setPresetTactical}
            aria-label="Tactical overhead 3D camera angle"
            title="Tactical overhead view"
            className={`${pillBtn} text-[10px] font-bold tracking-tight`}
          >
            Top
          </button>

          <button
            type="button"
            onClick={setPresetPOV}
            aria-label="Player POV 3D camera angle"
            title="Player first-person / chase view"
            className={`${pillBtn} text-[10px] font-bold tracking-tight text-amber-300 hover:bg-amber-400/15 hover:text-amber-200`}
          >
            POV
          </button>

          <div className="my-0.5 h-px w-6 bg-slate-400/20" aria-hidden="true" />

          <button
            type="button"
            onClick={fit}
            aria-label="Fit the whole rink in view"
            className={pillBtn}
          >
            <FitIcon size={15} />
          </button>
        </>
      )}
    </div>
  );
}
