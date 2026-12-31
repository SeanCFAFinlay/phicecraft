import { beforeEach, describe, expect, it } from 'vitest';
import { describeUsage, loadDrillHistory, recordDrillRun, summariseUsage } from './drillHistory';
import { loadDrillVideos, normaliseVideoUrl, setDrillVideo, videoForBlock, videoSiteName } from './drillVideos';
import { addDays, copySessionToDay, isScheduled, monthGrid, practicesToIcs, sessionsByDay, shiftMonth } from './practiceCalendar';
import { PRESET_PRACTICE_SESSIONS } from './practiceStore';
import type { PracticeSession } from './types';

const plan = (over: Partial<PracticeSession> = {}): PracticeSession => ({
  ...structuredClone(PRESET_PRACTICE_SESSIONS[0]), id: 'p1', team: 'Hawks', date: '2027-01-05', ...over,
});

beforeEach(() => localStorage.clear());

describe('drill history', () => {
  it('counts a drill once per practice day, and again on another day', () => {
    const session = plan();
    recordDrillRun(session, session.blocks[0], '2027-01-05');
    recordDrillRun(session, session.blocks[0], '2027-01-05');
    recordDrillRun(session, session.blocks[0], '2027-01-12');
    expect(loadDrillHistory()).toHaveLength(2);
    const usage = summariseUsage().get(session.blocks[0].drillId!);
    expect(usage).toEqual({ count: 2, lastDay: '2027-01-12', lastTeam: 'Hawks' });
    expect(describeUsage(usage, '2027-01-15')).toBe('Last run 3 days ago · 2 times');
    expect(describeUsage(undefined)).toBe('Not run yet');
  });
  it('survives damaged storage', () => {
    localStorage.setItem('phicecraft:drill_history_v1', '[{"drillId":4},null]');
    expect(loadDrillHistory()).toEqual([]);
  });
});

describe('drill videos', () => {
  it('accepts web links and refuses anything that could run code', () => {
    expect(normaliseVideoUrl('youtu.be/abc')).toBe('https://youtu.be/abc');
    expect(normaliseVideoUrl('http://vimeo.com/1')).toBe('https://vimeo.com/1');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'hello', 'two words.com', '', 'https://a:b@x.com']) {
      expect(normaliseVideoUrl(bad)).toBeNull();
    }
    expect(videoSiteName('https://www.youtube.com/watch?v=1')).toBe('YouTube');
  });
  it("uses the block's own link before the drill's", () => {
    setDrillVideo('d', 'https://vimeo.com/1');
    expect(videoForBlock({ drillId: 'd' })).toBe('https://vimeo.com/1');
    expect(videoForBlock({ drillId: 'd', videoUrl: 'https://youtu.be/2' })).toBe('https://youtu.be/2');
    setDrillVideo('d', null);
    expect(loadDrillVideos()).toEqual({});
  });
});

describe('practice calendar', () => {
  it('builds whole weeks and crosses months, years and clock changes', () => {
    const grid = monthGrid('2027-03');
    expect(grid).toHaveLength(42);
    expect(new Set(grid).size).toBe(42);
    expect(grid[0]).toBe('2027-02-28');
    expect(addDays('2027-03-13', 7)).toBe('2027-03-20');
    expect(addDays('2026-12-30', 7)).toBe('2027-01-06');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });
  it('leaves out starter plans nobody scheduled, and sorts by start time', () => {
    const preset = { ...PRESET_PRACTICE_SESSIONS[0], date: PRESET_PRACTICE_SESSIONS[0].createdAt.slice(0, 10) };
    expect(isScheduled(preset)).toBe(false);
    expect(isScheduled({ ...preset, date: '2030-01-01' })).toBe(true);
    const days = sessionsByDay([plan({ id: 'late', startTime: '19:00' }), plan({ id: 'early', startTime: '06:30' })]);
    expect(days.get('2027-01-05')!.map(s => s.id)).toEqual(['early', 'late']);
  });
  it('copies a plan as an independent practice', () => {
    const original = plan();
    const copy = copySessionToDay(original, '2027-01-12');
    expect(copy.id).not.toBe(original.id);
    expect(copy.date).toBe('2027-01-12');
    expect(copy.blocks.map(b => b.title)).toEqual(original.blocks.map(b => b.title));
    expect(copy.blocks[0].id).not.toBe(original.blocks[0].id);
  });
  it('writes a calendar file with escaped text and short lines', () => {
    const ics = practicesToIcs([plan({ title: 'Speed, edges; fun', startTime: '18:15' }), plan({ id: 'p2' })]);
    expect(ics).toContain('DTSTART:20270105T181500\r\nDURATION:PT60M');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270105');
    expect(ics).toContain('SUMMARY:Hawks: Speed\\, edges\\; fun');
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
