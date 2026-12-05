import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppProvider } from '@/hooks/useAppState';
import { PracticePage } from './PracticePage';
import { PRESET_PRACTICE_SESSIONS, savePracticeSessions } from '@/domain/practice/practiceStore';

function renderPracticePage() {
  return render(
    <AppProvider autoInitialize={false}>
      <PracticePage isOpen={true} />
    </AppProvider>
  );
}

describe('PracticePage', () => {
  beforeEach(() => {
    localStorage.clear();
    savePracticeSessions(PRESET_PRACTICE_SESSIONS);
  });

  it('renders the Practice Session Planner header and default plan', () => {
    renderPracticePage();

    expect(screen.getByRole('heading', { name: /^Practice plans$/i })).toBeInTheDocument();
    expect(screen.getByText(/^Timeline$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Equipment$/i)).toBeInTheDocument();
  });

  it('displays the preset practice drill blocks and equipment checklist', () => {
    renderPracticePage();

    expect(screen.getByText(/Four Dot Flow Warm-up/i)).toBeInTheDocument();
    expect(screen.getByText(/Station A: Gates Passing & Stickhandling/i)).toBeInTheDocument();
    expect(screen.getByText(/Print coaching sheet \/ PDF/i)).toBeInTheDocument();
    expect(screen.getByText(/Copy plan text/i)).toBeInTheDocument();
  });

  it('can adjust block duration with stepper buttons', () => {
    renderPracticePage();

    const decreaseButtons = screen.getAllByRole('button', { name: /Decrease drill duration/i });
    expect(decreaseButtons.length).toBeGreaterThan(0);

    // Initial first block is 10m
    expect(screen.getAllByText('10m').length).toBeGreaterThan(0);
    fireEvent.click(decreaseButtons[0]);
    // 10 - 2 = 8m
    expect(screen.getAllByText('8m').length).toBeGreaterThan(0);
  });

  it('can add a custom block to the practice session', () => {
    renderPracticePage();

    const addCustomBtn = screen.getByRole('button', { name: /Add custom block/i });
    fireEvent.click(addCustomBtn);

    expect(screen.getByText(/Custom Drill \/ Station/i)).toBeInTheDocument();
  });

  it('opens and closes the live practice runner from the header action', () => {
    renderPracticePage();

    const runBtn = screen.getByRole('button', { name: /Run practice/i });
    expect(runBtn).toBeInTheDocument();
    fireEvent.click(runBtn);

    // PracticeRunner renders high-contrast timer and runner UI
    expect(screen.getByText(/Practice running/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Exit$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Exit$/i }));
    expect(screen.queryByText(/Practice running/i)).not.toBeInTheDocument();
  });

  it('supports toggling inline editing for a block', () => {
    renderPracticePage();

    const editButtons = screen.getAllByRole('button', { name: /^Edit /i });
    expect(editButtons.length).toBeGreaterThan(0);

    fireEvent.click(editButtons[0]);
    expect(screen.getByText(/Block title/i)).toBeInTheDocument();
    expect(screen.getByText(/^Station split$/i)).toBeInTheDocument();
  });

  it('renders drill picker modal with playbook templates and personal drill tabs', () => {
    renderPracticePage();

    const addDrillBtn = screen.getByRole('button', { name: /Add drill from playbook/i });
    fireEvent.click(addDrillBtn);

    expect(screen.getByRole('heading', { name: /Add drill to practice/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Playbook \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /My drills/i })).toBeInTheDocument();
  });

  it('renders the plan check with the age-appropriate grade', () => {
    renderPracticePage();

    expect(screen.getByRole('heading', { name: /^Plan check$/i })).toBeInTheDocument();
    const check = screen.getByRole('region', { name: /Age-appropriate check/i });
    expect(check).toHaveTextContent(/score/i);
    expect(screen.getByLabelText(/Age group for this plan/i)).toBeInTheDocument();
  });

  it('builds a full practice from a plain-language request', () => {
    renderPracticePage();
    fireEvent.click(screen.getByRole('button', { name: /Build a practice/i }));
    fireEvent.change(screen.getByLabelText(/Describe the practice/i), { target: { value: '45 min U11 passing, 1 goalie' } });
    expect(screen.getByRole('radio', { name: 'U11' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '45 min' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: /Generate practice/i }));
    expect(screen.getByText(/Built "U11 Passing \(45 min\)"/)).toBeInTheDocument();
    expect(screen.getAllByText(/45 of 45 min/).length).toBeGreaterThan(0);
  });

  it('provides smart match ranking in drill picker modal', () => {
    renderPracticePage();

    const addDrillBtn = screen.getByRole('button', { name: /Add drill from playbook/i });
    fireEvent.click(addDrillBtn);

    expect(screen.getByText(/Suggested for this plan/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Rank by fit/i)).toBeInTheDocument();
    expect(screen.getAllByText(/% fit/i).length).toBeGreaterThan(0);
  });
});
