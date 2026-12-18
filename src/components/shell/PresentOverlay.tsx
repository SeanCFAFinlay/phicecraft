// ============================================================================
// PRESENT OVERLAY - RINKSIDE MODE
//
// Present is what a coach holds up to the bench on a tablet, gloves on. So:
//
//   - A big step caption ("STEP 2 OF 4 - #17 passes to #4") that follows the
//     playback, readable from a few metres away. It can be hidden.
//   - Previous / next step, and swiping left or right anywhere on the ice.
//   - Loop this step: replays one moment over and over while you talk.
//   - Slow motion down to a quarter speed.
//   - Glove-sized buttons (56 px), and a control bar that fades away after a
//     few seconds so the ice is all anyone sees; any touch brings it back.
//
// Keys: Space play/pause, Left/Right step, L loop, C captions, Escape exits
// (Escape lives in useKeyboardShortcuts).
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import { usePlaybackSnapshot } from '@/playback/usePlaybackSnapshot';
import { useDrillSteps } from '@/features/coaching/useDrillSteps';
import { PauseIcon, PlayIcon } from '@/ui/icons';
import { actionBounds, actionFrame } from '@/camera/actionZone';

const HIDE_DELAY_MS = 4000;
const SWIPE_PX = 60;
const PRESENT_SPEEDS = [0.25, 0.5, 1];
const INK_COLORS = [
  { hex: '#facc15', label: 'Yellow ink' },
  { hex: '#38bdf8', label: 'Cyan ink' },
  { hex: '#f87171', label: 'Red ink' },
] as const;

interface InkStroke {
  color: string;
  points: { x: number; y: number }[];
}
/** Screen height kept clear at the top for the step caption. */
const CAPTION_ROOM_PX = 150;

const button =
  'flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl border border-slate-400/15 bg-slate-800/65 px-3.5 text-[15px] font-bold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all hover:border-slate-300/30 hover:bg-slate-700/80 hover:text-white active:scale-[0.98] disabled:opacity-40';
const toggled = 'border-sky-400/50 bg-sky-400/20 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.18)]';

export function PresentOverlay() {
  const { state } = useAppState();
  const commands = useCommands();
  const { camera, playback } = useEditorRuntime();
  const snapshot = usePlaybackSnapshot(playback);
  const { story, current, goToStep } = useDrillSteps();

  const isPlaying = state.playback.isPlaying;
  const progress = snapshot.progressPercent / 100;
  const steps = story.steps;

  const [visible, setVisible] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [loopStep, setLoopStep] = useState<number | null>(null);
  const [telestratorOn, setTelestratorOn] = useState(false);
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<InkStroke | null>(null);
  const drawingPointerId = useRef<number | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setVisible(false), HIDE_DELAY_MS);
  }, []);

  const wake = useCallback(() => {
    setVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  // Frame the play on the way in - on an upright tablet or phone, looking up
  // the ice toward the net being attacked so the play fills the screen - and
  // give the coach's own view back on the way out.
  // Wait for the full-screen canvas ResizeObserver to settle before framing,
  // otherwise Build mode's smaller viewport shifts the rink off-center.
  useEffect(() => {
    const saved = camera.camera;
    const drill = state.drill;
    let cancelled = false;

    const frameNow = () => {
      if (cancelled) return;
      const { viewport } = camera.getSnapshot();
      const flat = (saved.tilt ?? 0) === 0;
      if (flat && viewport.height > viewport.width * 1.15) {
        const rotation = actionFrame(drill).attackedNet === 'right' ? -Math.PI / 2 : Math.PI / 2;
        camera.setCamera({ ...saved, rotation });
      }
      camera.frameRegion(actionBounds(drill));
      // Leave the top of the screen for the step caption: shrink about the
      // bottom edge so the play slides down out from under it.
      const after = camera.getSnapshot().viewport;
      camera.zoomAt(Math.max(0.7, (after.height - CAPTION_ROOM_PX) / after.height), { x: after.width / 2, y: after.height });
    };

    frameNow();
    const rafId = requestAnimationFrame(frameNow);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      camera.setCamera(saved);
    };
    // Once per visit to Present: re-framing mid-presentation would fight the coach.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scheduleHide();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [scheduleHide]);

  const togglePlay = useCallback(() => {
    if (isPlaying) commands.stopPlayback();
    else {
      // Replaying a looped step from the end of the drill starts at that step.
      const looped = steps.find(step => step.number === loopStep);
      if (looped && progress >= 0.99) goToStep(looped);
      commands.requestPlaybackStart();
    }
  }, [commands, goToStep, isPlaying, loopStep, progress, steps]);

  const stepBy = useCallback(
    (delta: number) => {
      if (steps.length === 0) return;
      const index = current ? steps.indexOf(current) : -1;
      const next = steps[Math.max(0, Math.min(steps.length - 1, index + delta))];
      if (!next) return;
      goToStep(next);
      if (loopStep !== null) setLoopStep(next.number);
    },
    [current, goToStep, loopStep, steps]
  );

  const toggleLoop = useCallback(() => {
    setLoopStep(value => {
      const next = value === null ? current?.number ?? null : null;
      if (next !== null && state.playback.loop) commands.setPlaybackLoop(false);
      return next;
    });
  }, [commands, current, state.playback.loop]);

  const toggleDrillLoop = useCallback(() => {
    if (!state.playback.loop) setLoopStep(null);
    commands.togglePlaybackLoop();
  }, [commands, state.playback.loop]);

  // Loop: when the looped step runs out, jump back to its start directly from
  // the exact frame clock (not 1%-quantized React state, which can overshoot).
  const looped = steps.find(step => step.number === loopStep) ?? null;
  useEffect(() => {
    if (!looped || !isPlaying) return;
    const isLast = looped === steps.at(-1);
    const end = isLast ? story.durationSeconds * 0.97 : looped.endSeconds - 0.05;
    const check = () => {
      const frame = playback.getFrame();
      const duration = frame.durationSeconds > 0 ? frame.durationSeconds : story.durationSeconds;
      const t = frame.progress * duration;
      if (t >= end || t < looped.startSeconds - 0.3) goToStep(looped);
    };
    check();
    return playback.subscribeToFrames(check);
  }, [goToStep, isPlaying, looped, playback, steps, story.durationSeconds]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowRight') stepBy(1);
      else if (event.key === 'ArrowLeft') stepBy(-1);
      else if (event.key.toLowerCase() === 'l') toggleLoop();
      else if (event.key.toLowerCase() === 'c') setCaptions(value => !value);
      else if (event.key.toLowerCase() === 't') setTelestratorOn(value => !value);
      else if (event.key.toLowerCase() === 'z' && strokes.length > 0) setStrokes(prev => prev.slice(0, -1));
      else if (event.key.toLowerCase() === 'x' && strokes.length > 0) setStrokes([]);
      else if (event.key === ' ' && target?.tagName !== 'BUTTON') togglePlay();
      else return;
      event.preventDefault();
      wake();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepBy, strokes.length, toggleLoop, togglePlay, wake]);

  const toOverlayPoint = (clientX: number, clientY: number) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    return rect ? { x: clientX - rect.left, y: clientY - rect.top } : { x: clientX, y: clientY };
  };

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

  return (
    <div
      ref={overlayRef}
      className={`absolute inset-0 z-30 ${telestratorOn ? 'cursor-crosshair touch-none' : ''}`}
      onPointerMove={event => {
        if (telestratorOn && drawingPointerId.current === event.pointerId) {
          const pt = toOverlayPoint(event.clientX, event.clientY);
          setActiveStroke(prev => {
            if (!prev) return null;
            const last = prev.points[prev.points.length - 1];
            if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return prev;
            return { ...prev, points: [...prev.points, pt] };
          });
          return;
        }
        wake();
      }}
      onPointerDown={event => {
        wake();
        if (telestratorOn) {
          drawingPointerId.current = event.pointerId;
          const pt = toOverlayPoint(event.clientX, event.clientY);
          setActiveStroke({ color: inkColor, points: [pt] });
          return;
        }
        swipeStart.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={event => {
        if (telestratorOn && drawingPointerId.current === event.pointerId) {
          drawingPointerId.current = null;
          setActiveStroke(currentStroke => {
            if (currentStroke && currentStroke.points.length >= 2) {
              setStrokes(prev => [...prev, currentStroke]);
            }
            return null;
          });
          return;
        }
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) stepBy(dx < 0 ? 1 : -1);
      }}
      onPointerCancel={() => {
        drawingPointerId.current = null;
        setActiveStroke(null);
      }}
      onFocus={wake}
    >
      {/* Rinkside Broadcast Telestrator Ink Layer (ephemeral — never mutates saved drill) */}
      {allStrokes.length > 0 && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {allStrokes.map((stroke, idx) => {
            const pathData = stroke.points
              .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(' ');
            return (
              <g key={idx}>
                <path
                  d={pathData}
                  fill="none"
                  stroke="rgba(4, 10, 20, 0.72)"
                  strokeWidth={9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={pathData}
                  fill="none"
                  stroke={stroke.color}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
        </svg>
      )}
      {captions && current && (
        <div
          className="safe-x pointer-events-none absolute inset-x-0 top-0 flex justify-center p-3"
          aria-live="polite"
        >
          <div className="glass-pill relative max-w-3xl overflow-hidden rounded-2xl px-6 py-3.5 text-center text-white">
            <div className="pointer-events-none absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400/70 to-transparent" />
            <p className="font-mono text-[12px] font-bold uppercase tracking-[0.2em] text-sky-300">
              Step {current.number} of {steps.length}
              {loopStep === current.number
                ? ' · looping'
                : state.playback.loop
                  ? snapshot.loopCount > 1
                    ? ` · looping rep ${snapshot.loopCount}`
                    : ' · looping'
                  : ''}
            </p>
            <p className="mt-1 text-[22px] font-extrabold tracking-tight leading-tight text-white sm:text-[28px]">{current.title}</p>
            <p className="mt-1 text-[15px] leading-snug text-slate-300 sm:text-[17px]">{current.detail}</p>
          </div>
        </div>
      )}

      <div
        className={`app-chrome glass-bar safe-bottom safe-x absolute inset-x-0 bottom-0 flex flex-col gap-2.5 border-t border-slate-400/15 px-3.5 py-2.5 transition-opacity duration-300 ${
          visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onPointerMove={event => event.stopPropagation()}
        onPointerDown={event => {
          event.stopPropagation();
          wake();
        }}
        onPointerUp={event => event.stopPropagation()}
      >
        {steps.length > 1 && (
          <ol className="flex gap-1.5 overflow-x-auto" aria-label="Drill steps">
            {steps.map(step => (
              <li key={step.number} className="shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    goToStep(step);
                    if (loopStep !== null) setLoopStep(step.number);
                  }}
                  aria-label={`Go to step ${step.number}: ${step.title}`}
                  aria-current={current?.number === step.number ? 'step' : undefined}
                  className={`flex h-11 min-w-[44px] items-center justify-center rounded-xl px-3 font-mono text-[14px] font-bold transition-all ${
                    current?.number === step.number
                      ? 'bg-gradient-to-b from-sky-400 to-sky-500 text-slate-950 shadow-[0_4px_14px_rgba(56,189,248,0.3)]'
                      : 'border border-slate-400/15 bg-slate-800/60 text-slate-200 hover:bg-slate-700/80 hover:text-white'
                  }`}
                >
                  {step.number}
                </button>
              </li>
            ))}
          </ol>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => commands.setMode('build')} aria-label="Exit presentation" className={button}>
            Exit
          </button>

          <button
            type="button"
            onClick={() => stepBy(-1)}
            disabled={steps.length === 0}
            aria-label="Previous step"
            className={button}
          >
            ◀
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
            className={`flex h-16 w-16 items-center justify-center rounded-full border transition-all active:scale-95 ${
              isPlaying
                ? 'border-red-400/50 bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[0_6px_20px_rgba(239,68,68,0.35)]'
                : 'border-sky-300/50 bg-gradient-to-b from-sky-400 to-sky-500 text-slate-950 shadow-[0_6px_20px_rgba(56,189,248,0.35)]'
            }`}
          >
            {isPlaying ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
          </button>
          <button
            type="button"
            onClick={() => stepBy(1)}
            disabled={steps.length === 0}
            aria-label="Next step"
            className={button}
          >
            ▶
          </button>

          <button
            type="button"
            onClick={toggleLoop}
            disabled={steps.length === 0}
            aria-pressed={loopStep !== null}
            aria-label="Loop this step"
            className={`${button} ${loopStep !== null ? toggled : ''}`}
          >
            ⟲ Step
          </button>

          <button
            type="button"
            onClick={toggleDrillLoop}
            aria-pressed={state.playback.loop && loopStep === null}
            aria-label="Loop whole drill"
            className={`${button} ${state.playback.loop && loopStep === null ? toggled : ''}`}
          >
            ⟲ Drill
          </button>

          <input
            type="range"
            aria-label="Playback position"
            min="0"
            max="1000"
            value={Math.round(progress * 1000)}
            onChange={event => commands.setPlaybackProgress(Number(event.currentTarget.value) / 1000)}
            className="h-3 min-w-[120px] flex-1 cursor-pointer accent-cyan-500"
          />

          <div className="flex gap-1" role="radiogroup" aria-label="Playback speed">
            {PRESENT_SPEEDS.map(speed => (
              <button
                key={speed}
                type="button"
                role="radio"
                aria-checked={state.playback.speed === speed}
                onClick={() => commands.setPlaybackSpeed(speed)}
                className={`${button} ${state.playback.speed === speed ? toggled : ''}`}
              >
                {speed === 0.25 ? '¼' : speed === 0.5 ? '½' : '1'}×
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCaptions(value => !value)}
            aria-pressed={captions}
            aria-label="Step captions"
            className={`${button} ${captions ? toggled : ''}`}
          >
            CC
          </button>

          <button
            type="button"
            onClick={() => setTelestratorOn(value => !value)}
            aria-pressed={telestratorOn}
            aria-label="Telestrator draw"
            title="Draw live telestrator ink on ice (T)"
            className={`${button} ${telestratorOn ? toggled : ''}`}
          >
            ✎ Draw
          </button>

          {(telestratorOn || strokes.length > 0) && (
            <div className="flex items-center gap-1" role="group" aria-label="Telestrator ink controls">
              {telestratorOn &&
                INK_COLORS.map(swatch => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setInkColor(swatch.hex)}
                    aria-label={swatch.label}
                    aria-pressed={inkColor === swatch.hex}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-all ${
                      inkColor === swatch.hex
                        ? 'border-white bg-slate-700 scale-105'
                        : 'border-slate-400/20 bg-slate-800/70 hover:bg-slate-700'
                    }`}
                  >
                    <span
                      className="h-5 w-5 rounded-full border border-black/40"
                      style={{ background: swatch.hex }}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              {strokes.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setStrokes(prev => prev.slice(0, -1))}
                    aria-label="Undo telestrator ink"
                    className={button}
                  >
                    ↶
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrokes([])}
                    aria-label="Clear telestrator ink"
                    className={button}
                  >
                    Clear ink
                  </button>
                </>
              )}
            </div>
          )}

          <div className="flex gap-1">
            <button type="button" onClick={() => camera.fit()} aria-label="Full ice" className={button}>
              Full
            </button>
            <button type="button" onClick={() => camera.zoomToZone('defensive')} aria-label="Defensive zone" className={button}>
              D Zone
            </button>
            <button type="button" onClick={() => camera.zoomToZone('offensive')} aria-label="Offensive zone" className={button}>
              O Zone
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
