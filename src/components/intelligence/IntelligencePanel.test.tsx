import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppProvider } from '@/hooks/useAppState';
import { IntelligencePanel } from './IntelligencePanel';
import { IntelligenceBadge } from './IntelligenceBadge';

describe('Play check UI', () => {
  it('renders the IntelligenceBadge pill', () => {
    render(
      <AppProvider autoInitialize={false}>
        <IntelligenceBadge />
      </AppProvider>
    );

    // Badge should render with coach intelligence status
    const button = screen.getByRole('button', { name: /toggle play check/i });
    expect(button).toBeInTheDocument();
  });

  it('renders the IntelligencePanel drawer when open', () => {
    render(
      <AppProvider autoInitialize={false}>
        <IntelligencePanel isOpen={true} onClose={() => {}} />
      </AppProvider>
    );

    expect(screen.getByText(/^Play check$/i)).toBeInTheDocument();
    expect(screen.getByText(/Pass timing, roles, spacing and positioning/i)).toBeInTheDocument();
    expect(screen.getByText(/Drill health/i)).toBeInTheDocument();
  });

  it('supports closing the intelligence panel', () => {
    let closed = false;
    render(
      <AppProvider autoInitialize={false}>
        <IntelligencePanel isOpen={true} onClose={() => { closed = true; }} />
      </AppProvider>
    );

    const closeBtn = screen.getByRole('button', { name: /close play check/i });
    fireEvent.click(closeBtn);
    expect(closed).toBe(true);
  });
});
