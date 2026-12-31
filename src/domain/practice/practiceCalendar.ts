// ============================================================================
// PRACTICE CALENDAR
//
// Month grid, week-by-week copies and an .ics file for the phone's calendar.
// Dates are plain YYYY-MM-DD strings throughout, so a practice never slides to
// the day before because of a time zone.
// ============================================================================

import { generateId } from '@/utils/id';
import { localDay } from './drillHistory';
import type { PracticeSession } from './types';

export function addDays(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return localDay(new Date(year, month - 1, date + count));
}

/** The six Sunday-to-Saturday weeks shown for a month ("YYYY-MM"). */
export function monthGrid(month: string): string[] {
  const [year, index] = month.split('-').map(Number);
  const first = new Date(year, index - 1, 1);
  const start = localDay(new Date(year, index - 1, 1 - first.getDay()));
  return Array.from({ length: 42 }, (_, offset) => addDays(start, offset));
}

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split('-').map(Number);
  return localDay(new Date(year, index - 1 + by, 1)).slice(0, 7);
}

/**
 * The starter plans carry the day the app was first opened as their date, which
 * is not a day anyone scheduled. They join the calendar once a coach moves them.
 */
export function isScheduled(session: PracticeSession): boolean {
  if (!session.date || !/^\d{4}-\d{2}-\d{2}$/.test(session.date)) return false;
  return !(session.id.startsWith('preset-') && session.date === session.createdAt.slice(0, 10));
}

export function sessionsByDay(sessions: PracticeSession[]): Map<string, PracticeSession[]> {
  const days = new Map<string, PracticeSession[]>();
  for (const session of sessions) {
    if (!isScheduled(session)) continue;
    days.set(session.date!, [...(days.get(session.date!) ?? []), session]);
  }
  for (const list of days.values()) {
    list.sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  }
  return days;
}

export function copySessionToDay(session: PracticeSession, day: string): PracticeSession {
  const now = new Date().toISOString();
  return {
    ...structuredClone(session),
    id: `practice-${Date.now()}-${generateId().slice(0, 8)}`,
    blocks: session.blocks.map(block => ({
      ...structuredClone(block),
      id: `blk-${generateId().slice(0, 12)}`,
    })),
    date: day,
    createdAt: now,
    updatedAt: now,
  };
}

const icsText = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');

/** Calendar lines may be at most 75 bytes; longer ones continue after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  for (const char of line) {
    if (encoder.encode(current + char).length > 74) {
      parts.push(current);
      current = '';
    }
    current += char;
  }
  return [...parts, current].join('\r\n ');
}

/** Practices as a calendar file. Times are "floating": 6 pm stays 6 pm. */
export function practicesToIcs(sessions: PracticeSession[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PHormation//Practice plans//EN', 'CALSCALE:GREGORIAN'];
  for (const session of sessions.filter(isScheduled)) {
    const day = session.date!.replace(/-/g, '');
    lines.push('BEGIN:VEVENT', `UID:${session.id}@phormation`, `DTSTAMP:${stamp}`);
    if (session.startTime) {
      lines.push(`DTSTART:${day}T${session.startTime.replace(':', '')}00`, `DURATION:PT${Math.round(session.targetMinutes)}M`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${day}`);
    }
    const plan = session.blocks.map((block, i) => `${i + 1}. ${block.title} (${block.durationMinutes} min)`);
    lines.push(
      `SUMMARY:${icsText(session.team ? `${session.team}: ${session.title}` : session.title)}`,
      `DESCRIPTION:${icsText([session.focus, ...plan].filter(Boolean).join('\n'))}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
