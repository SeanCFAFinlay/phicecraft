import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PracticeRunner } from './PracticeRunner';
import { buildPracticeDebriefText } from './practiceRunnerUtils';
import { loadSessionRunState } from './practiceRunnerStorage';
import { createBlankPracticeSession, createCustomBlock } from '@/domain/practice/practiceStore';
import type { PracticeSession } from '@/domain/practice/types';

describe('PracticeRunner', () => {
  let session: PracticeSession;

  beforeEach(() => {
    localStorage.clear();
    session = createBlankPracticeSession(60, 'Peewee Game Prep');
    session.blocks = [
      createCustomBlock('Station A: Passing', 10),
      createCustomBlock('Station B: Battles', 12),
      createCustomBlock('Full Team Scrimmage', 15),
    ];
  });

  it('renders initial runner state with large timer and first block', () => {
    render(<PracticeRunner session={session} onClose={() => {}} />);

    expect(screen.getByText('Station A: Passing')).toBeDefined();
    expect(screen.getByText('10:00')).toBeDefined();
    expect(screen.getByText('Up next (drill 2)')).toBeDefined();
  });

  it('starts and pauses the timer on button click', () => {
    render(<PracticeRunner session={session} onClose={() => {}} />);

    const toggleBtn = screen.getByText('Start timer');
    fireEvent.click(toggleBtn);

    expect(screen.getByText('Pause')).toBeDefined();

    fireEvent.click(screen.getByText('Pause'));
    expect(screen.getByText('Start timer')).toBeDefined();
  });

  it('explicitly advances on Complete Block without duplicate completion', () => {
    render(<PracticeRunner session={session} onClose={() => {}} />);

    const completeBtn = screen.getByText('Done, next drill');
    fireEvent.click(completeBtn);

    // Advanced to block 2
    expect(screen.getByText('Station B: Battles')).toBeDefined();

    // Verify stored session run state
    const stored = loadSessionRunState(session.id);
    expect(stored.completedBlockIds).toHaveLength(1);
    expect(stored.completedBlockIds[0]).toBe(session.blocks[0].id);
  });

  it('records coach observations per block', () => {
    render(<PracticeRunner session={session} onClose={() => {}} />);

    const input = screen.getByPlaceholderText(/F2 struggled/i);
    fireEvent.change(input, { target: { value: 'Good stick positioning by defense.' } });

    const stored = loadSessionRunState(session.id);
    expect(stored.observations[session.blocks[0].id]).toBe('Good stick positioning by defense.');
  });

  it('toggles whistle cues, supports manual whistle, and invokes Loop on rink', () => {
    const onLoop = vi.fn();
    render(<PracticeRunner session={session} onClose={() => {}} onLoopDrillOnIce={onLoop} />);

    const whistleToggle = screen.getByRole('button', { name: 'Whistle on' });
    fireEvent.click(whistleToggle);
    expect(screen.getByRole('button', { name: 'Whistle off' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Blow whistle' }));
    fireEvent.click(screen.getByRole('button', { name: /Loop on rink/i }));
    expect(onLoop).toHaveBeenCalledTimes(1);
    expect(onLoop).toHaveBeenCalledWith(session.blocks[0]);
  });

  it('opens post-practice session debrief with recorded notes and formats plain-text report', () => {
    render(<PracticeRunner session={session} onClose={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText(/F2 struggled/i), {
      target: { value: 'Crisp tape-to-tape passes in station A.' },
    });
    fireEvent.click(screen.getByText('Done, next drill'));
    fireEvent.click(screen.getByRole('button', { name: 'Session debrief' }));

    expect(screen.getByText('Post-practice summary')).toBeDefined();
    expect(screen.getByText(/Crisp tape-to-tape passes in station A\./)).toBeDefined();

    const text = buildPracticeDebriefText(session, loadSessionRunState(session.id));
    expect(text).toContain('PHORMATION POST-PRACTICE DEBRIEF');
    expect(text).toContain('[DONE] Station A: Passing');
    expect(text).toContain('Crisp tape-to-tape passes in station A.');
  });
});
