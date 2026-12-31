// ============================================================================
// PRACTICE CALENDAR - the season by month, with weekly copies and .ics export.
// ============================================================================

import { useMemo, useState } from 'react';
import { localDay } from '@/domain/practice/drillHistory';
import {
  addDays,
  isScheduled,
  monthGrid,
  practicesToIcs,
  sessionsByDay,
  shiftMonth,
} from '@/domain/practice/practiceCalendar';
import type { PracticeSession } from '@/domain/practice/types';
import { downloadText } from '@/ui/download';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const longDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

export interface PracticeCalendarProps {
  sessions: PracticeSession[];
  active: PracticeSession | null;
  onOpen: (id: string) => void;
  onCreate: (day: string) => void;
  /** Copies the open plan onto each of these days. False if any was not saved. */
  onCopy: (days: string[]) => boolean;
}

export function PracticeCalendar({ sessions, active, onOpen, onCreate, onCopy }: PracticeCalendarProps) {
  const today = localDay();
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [weeks, setWeeks] = useState(1);
  const [status, setStatus] = useState('');
  const byDay = useMemo(() => sessionsByDay(sessions), [sessions]);
  const planned = byDay.get(selected) ?? [];
  const scheduledCount = sessions.filter(isScheduled).length;

  const copyWeekly = () => {
    const days = Array.from({ length: weeks }, (_, index) => addDays(selected, index * 7));
    if (onCopy(days)) setStatus(weeks === 1 ? 'Copied to this day.' : `Copied to this day for ${weeks} weeks.`);
    else setStatus('');
  };

  return (
    <section className="ui-card space-y-3" aria-label="Practice calendar">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="ui-title" aria-live="polite">
          {new Date(`${month}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex gap-1.5">
          <button
            type="button"
            className="ui-btn touch-target"
            aria-label="Previous month"
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            ‹
          </button>
          <button
            type="button"
            className="ui-btn touch-target"
            onClick={() => {
              setMonth(today.slice(0, 7));
              setSelected(today);
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="ui-btn touch-target"
            aria-label="Next month"
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map(name => (
          <span key={name} className="ui-label text-center">
            {name}
          </span>
        ))}
        {monthGrid(month).map(day => {
          const list = byDay.get(day) ?? [];
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected === day}
              aria-current={day === today ? 'date' : undefined}
              aria-label={`${longDay(day)}, ${list.length === 0 ? 'no practice' : list.map(item => item.title).join(', ')}`}
              onClick={() => {
                setSelected(day);
                setStatus('');
              }}
              className={`flex min-h-[52px] min-w-0 flex-col items-stretch rounded-lg border p-1 text-left text-[12px] ${
                selected === day ? 'border-app-cyan bg-app-cyan/15' : 'border-app-border bg-white/5'
              } ${day.slice(0, 7) === month ? 'text-white' : 'text-white/60'}`}
            >
              <span className={day === today ? 'font-bold text-app-cyan' : ''}>{Number(day.slice(8))}</span>
              {list.slice(0, 2).map(item => (
                <span
                  key={item.id}
                  className="mt-0.5 hidden truncate rounded bg-emerald-800 px-1 text-[10px] font-semibold text-white sm:block"
                >
                  {item.startTime ? `${item.startTime} ` : ''}
                  {item.title}
                </span>
              ))}
              {list.length > 2 && <span className="hidden text-[10px] sm:block">+{list.length - 2} more</span>}
              {/* A phone's day is too narrow for words: show how many instead. */}
              {list.length > 0 && (
                <span className="mt-0.5 rounded bg-emerald-800 text-center text-[11px] font-bold text-white sm:hidden">
                  {list.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="space-y-2 rounded-xl border border-app-border p-3">
        <h4 className="ui-subtitle">{longDay(selected)}</h4>
        {planned.length === 0 && <p className="ui-hint">No practice planned.</p>}
        {planned.map(item => (
          <button
            key={item.id}
            type="button"
            className="ui-btn touch-target w-full justify-start"
            onClick={() => onOpen(item.id)}
          >
            {item.startTime ?? 'No time set'} · {item.title} · {item.targetMinutes} min
          </button>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="ui-btn ui-btn-primary touch-target" onClick={() => onCreate(selected)}>
            New practice this day
          </button>
          {active && (
            <>
              <button type="button" className="ui-btn touch-target" onClick={copyWeekly}>
                Copy “{active.title}” here
              </button>
              <label className="ui-hint flex items-center gap-2">
                Weeks in a row
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={weeks}
                  className="ui-input w-20"
                  onChange={event => setWeeks(Math.min(30, Math.max(1, Math.round(Number(event.target.value)) || 1)))}
                />
              </label>
            </>
          )}
        </div>
        <p role="status" className="min-h-[1em] text-[12.5px] font-bold text-emerald-300">
          {status}
        </p>
      </div>

      <button
        type="button"
        className="ui-btn touch-target"
        disabled={scheduledCount === 0}
        onClick={() =>
          setStatus(
            downloadText('practice-calendar.ics', practicesToIcs(sessions), 'text/calendar;charset=utf-8')
              ? 'Calendar file saved. Open it to add the practices to Google, Apple or Outlook.'
              : 'Download unavailable in this browser.'
          )
        }
      >
        Save for my phone calendar ({scheduledCount})
      </button>
    </section>
  );
}
