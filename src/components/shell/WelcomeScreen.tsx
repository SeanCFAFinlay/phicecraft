// ============================================================================
// WELCOME
//
// A coach's very first visit: clean Broadcast Dark Pro onboarding that lets
// coaches launch straight into a live animated example, describe their own
// drill in Drill Studio, or jump onto a blank rink.
//
// Shown once, ever: any choice (or Escape) writes `phicecraft.welcomeDone`.
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import { useAppState, useCommands } from '@/hooks/useAppState';

const FLAG_KEY = 'phicecraft.welcomeDone';
const EXAMPLE_TEMPLATE = 'tpl-play-131-power-play';

const QUICK_EXAMPLES = [
  { id: 'tpl-pro-horseshoe-warmup', title: 'Horseshoe Warmup', meta: 'Full ice · Passing' },
  { id: 'tpl-pro-d-to-d-stretch', title: 'D-to-D Stretch Breakout', meta: 'Full ice · Transition' },
  { id: 'tpl-pro-3v3-mininet-compete', title: '3v3 Mini-Net Compete', meta: 'Half ice · ADM' },
  { id: 'tpl-play-131-power-play', title: '1-3-1 Power Play', meta: 'Half ice · Special Teams' },
] as const;

const STEPS = [
  { title: 'Set the players', detail: 'Drag players, or stamp a live play in 1 tap.' },
  { title: 'Draw or describe', detail: 'Draw routes, or describe a drill in Drill Studio.' },
  { title: 'Watch it skate', detail: 'Play in 2D or 3D, check timing, and share.' },
];

function shouldShow(): boolean {
  if (typeof window === 'undefined') return false;
  const forced = new URLSearchParams(window.location.search).has('welcome');
  if (forced) return true;
  if (window.location.hash.includes('play=')) return false;
  if (navigator.webdriver || import.meta.env.MODE === 'test') return false;
  try {
    return localStorage.getItem(FLAG_KEY) !== '1';
  } catch {
    return false;
  }
}

function markDone(): void {
  try {
    localStorage.setItem(FLAG_KEY, '1');
  } catch {
    /* storage disabled: the welcome simply shows again next visit */
  }
}

export function WelcomeScreen() {
  const { dispatch } = useAppState();
  const commands = useCommands();
  const [open, setOpen] = useState(shouldShow);
  const primary = useRef<HTMLButtonElement>(null);

  const close = () => {
    markDone();
    setOpen(false);
  };

  const watchTemplate = async (templateId: string) => {
    close();
    await commands.useTemplate(templateId);
    commands.requestPlaybackStart();
  };

  useEffect(() => {
    if (!open) return;
    primary.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      markDone();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 safe-x">
      <div aria-hidden="true" className="absolute inset-0 bg-[#03070d]/80 backdrop-blur-md" onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className="glass-pill relative flex max-h-full w-full max-w-[480px] flex-col overflow-y-auto rounded-2xl border border-slate-400/20 bg-[#08111d]/95 p-5 shadow-2xl landscape:max-w-[660px] landscape:max-h-[calc(100dvh-24px)]"
      >
        <div className="flex items-center gap-3">
          <img
            src="/assets/ph-logo.webp"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl ring-1 ring-sky-400/30 shadow-[0_0_16px_rgba(56,189,248,0.2)]"
          />
          <div className="min-w-0">
            <h2 id="welcome-title" className="ui-title text-[20px]">
              Welcome to PH<span className="text-sky-400">ORMATION</span>
            </h2>
            <p className="ui-hint text-[13px]">
              Smart hockey drills that animate in 2D &amp; 3D — built for rinkside mobile and desktop.
            </p>
          </div>
        </div>

        <ol className="mt-3.5 grid gap-2 landscape:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="ui-card flex gap-2.5 rounded-xl p-2.5 landscape:flex-col landscape:gap-1">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 font-mono text-[13px] font-bold text-sky-300"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="ui-subtitle text-[13px]">
                  <span className="sr-only">Step {index + 1}: </span>
                  {step.title}
                </p>
                <p className="ui-hint text-[12px]">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-3.5">
          <p className="ui-label mb-1.5">Tap an example to watch it skate</p>
          <div className="grid grid-cols-2 gap-2">
            {QUICK_EXAMPLES.map(example => (
              <button
                key={example.id}
                type="button"
                onClick={() => void watchTemplate(example.id)}
                className="ui-card touch-target flex flex-col items-start gap-0.5 p-2.5 text-left transition-all hover:border-sky-400/35 hover:bg-slate-800/75"
              >
                <span className="text-[13px] font-bold text-white">{example.title}</span>
                <span className="text-[11.5px] text-slate-400">{example.meta}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            ref={primary}
            type="button"
            onClick={() => void watchTemplate(EXAMPLE_TEMPLATE)}
            className="ui-btn ui-btn-primary touch-target text-[13.5px]"
          >
            ▶ Watch an example
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              dispatch({ type: 'OPEN_SHEET', sheet: 'drill-studio' });
            }}
            className="ui-btn touch-target text-[13.5px]"
          >
            ✦ Drill Studio
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              dispatch({ type: 'OPEN_SHEET', sheet: 'library' });
            }}
            className="ui-btn touch-target text-[13.5px]"
          >
            Browse the playbook
          </button>
          <button
            type="button"
            onClick={close}
            className="ui-btn touch-target text-[13.5px]"
          >
            Start drawing
          </button>
        </div>

        <p className="mt-3 text-center text-[11.5px] text-slate-400">
          Your plays stay on this device.{' '}
          <a href="/privacy.html" target="_blank" rel="noopener" className="underline hover:text-sky-300">Privacy</a>
          {' · '}
          <a href="/terms.html" target="_blank" rel="noopener" className="underline hover:text-sky-300">Terms</a>
        </p>
      </div>
    </div>
  );
}
