// ============================================================================
// PRACTICE BUILDER
//
// "60 min U11 passing and breakouts, 1 goalie, 14 skaters" -> a full plan.
// Type it, or set the same things with the controls below; the typed request
// fills the controls in so the coach can see exactly what was understood.
// ============================================================================

import { useState } from 'react';
import type { AgeBand, DrillCategory } from '@/domain/v3/types';
import {
  AGE_LABELS,
  FOCUS_OPTIONS,
  generatePractice,
  parsePracticeRequest,
  type PracticeRequest,
} from '@/domain/practice/practiceGenerator';
import type { PracticeSession } from '@/domain/practice/types';

const AGES = Object.keys(AGE_LABELS) as AgeBand[];
const MINUTES = [30, 45, 50, 60, 75, 90];

const PRACTICE_PRESETS: { label: string; prompt: string }[] = [
  { label: 'U9 ADM Stations (50m)', prompt: '50 min U9 skating and passing, 1 goalie, 16 skaters' },
  { label: 'U11 Passing & Battles (60m)', prompt: '60 min U11 passing, shooting and battles, 2 goalies, 16 skaters' },
  { label: 'U13 Breakouts & Rush (60m)', prompt: '60 min U13 breakouts, transition and rush, 2 goalies, 15 skaters' },
  { label: 'U15/U18 Game Prep PP/PK (75m)', prompt: '75 min U18 power play, penalty kill and forecheck, 2 goalies, 18 skaters' },
  { label: 'Goalie & Shooting Lab (60m)', prompt: '60 min U15 goalie and shooting, 2 goalies, 14 skaters' },
];

const chip = (on: boolean) =>
  `ui-chip touch-target rounded-xl${on ? ' is-on' : ''}`;

export function PracticeBuilder({ onCreate, onCancel }: { onCreate: (session: PracticeSession) => void; onCancel: () => void }) {
  const [text, setText] = useState('');
  const [request, setRequest] = useState<PracticeRequest>({ minutes: 60, ageBand: 'u11', focus: [], goalies: 1, skaters: 15 });

  const toggleFocus = (category: DrillCategory) =>
    setRequest(current => ({
      ...current,
      focus: current.focus.includes(category)
        ? current.focus.filter(item => item !== category)
        : [...current.focus, category].slice(-3),
    }));

  return (
    <section
      aria-label="Build a practice"
      className="ui-card space-y-3"
    >
      <div>
        <h3 className="ui-title">Build a practice</h3>
        <p className="ui-hint">
          Describe it, tap a curated preset, or pick below. Drills come from the library and fit your age group, ice time and goalies.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick practice presets">
        {PRACTICE_PRESETS.map(preset => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setText(preset.prompt);
              setRequest(current => parsePracticeRequest(preset.prompt, current));
            }}
            className="ui-chip touch-target rounded-xl text-[12px]"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form
        className="flex flex-wrap gap-2"
        onSubmit={event => {
          event.preventDefault();
          setRequest(current => parsePracticeRequest(text, current));
        }}
      >
        <input
          type="text"
          aria-label="Describe the practice"
          value={text}
          maxLength={300}
          placeholder="e.g. 60 min U11 passing and breakouts, 1 goalie, 14 skaters"
          onChange={event => {
            setText(event.target.value);
            setRequest(current => parsePracticeRequest(event.target.value, current));
          }}
          className="ui-input min-w-0 flex-1"
        />
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="ui-label">Ice time</div>
          <div className="mt-1 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Ice time">
            {MINUTES.map(minutes => (
              <button key={minutes} type="button" role="radio" aria-checked={request.minutes === minutes} onClick={() => setRequest({ ...request, minutes })} className={chip(request.minutes === minutes)}>
                {minutes} min
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="ui-label">Age group</div>
          <div className="mt-1 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Age group">
            {AGES.map(ageBand => (
              <button key={ageBand} type="button" role="radio" aria-checked={request.ageBand === ageBand} onClick={() => setRequest({ ...request, ageBand })} className={chip(request.ageBand === ageBand)}>
                {AGE_LABELS[ageBand]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="ui-label">Focus (up to 3)</div>
        <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Practice focus">
          {FOCUS_OPTIONS.map(option => (
            <button key={option.category} type="button" aria-pressed={request.focus.includes(option.category)} onClick={() => toggleFocus(option.category)} className={chip(request.focus.includes(option.category))}>
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div>
          <div className="ui-label">Goalies</div>
          <div className="mt-1 flex gap-1.5" role="radiogroup" aria-label="Goalies">
            {[0, 1, 2].map(goalies => (
              <button key={goalies} type="button" role="radio" aria-checked={request.goalies === goalies} onClick={() => setRequest({ ...request, goalies })} className={chip(request.goalies === goalies)}>
                {goalies}
              </button>
            ))}
          </div>
        </div>
        <label className="ui-label">
          Skaters
          <input
            type="number"
            min={2}
            max={40}
            value={request.skaters}
            onChange={event => setRequest({ ...request, skaters: Math.max(2, Math.min(40, Number(event.target.value) || 2)) })}
            className="ui-input mt-1 block w-20 normal-case tracking-normal"
          />
        </label>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onCancel} className="ui-btn touch-target">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onCreate(generatePractice(request))}
            className="ui-btn ui-btn-primary touch-target"
          >
            Generate practice
          </button>
        </div>
      </div>
    </section>
  );
}
