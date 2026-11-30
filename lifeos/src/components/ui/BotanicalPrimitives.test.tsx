import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AnimatedNumber,
  PillTabs,
  FloatingUndoToast,
} from './BotanicalPrimitives';

describe('BotanicalPrimitives', () => {
  it('renders AnimatedNumber with prefix, decimals, and suffix in tabular-nums', () => {
    render(<AnimatedNumber value={42.5} decimals={1} prefix="~" suffix=" hrs" />);
    const el = screen.getByText('~42.5 hrs');
    expect(el).toBeInTheDocument();
    expect(el).toHaveClass('tabular-nums');
  });

  it('switches tabs and shows count badges in PillTabs', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <PillTabs
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'plan', label: 'Plan & Focus', count: 3 },
          { id: 'customize', label: 'Customize Grid' },
        ]}
        activeId="overview"
        onChange={onChange}
      />
    );

    const overviewTab = screen.getByRole('tab', { name: 'Overview' });
    const planTab = screen.getByRole('tab', { name: /Plan & Focus/ });
    expect(overviewTab).toHaveAttribute('aria-selected', 'true');
    expect(planTab).toHaveAttribute('aria-selected', 'false');
    expect(planTab).toHaveTextContent('3');

    await user.click(planTab);
    expect(onChange).toHaveBeenCalledWith('plan');
  });

  it('renders FloatingUndoToast and invokes onUndo and onDismiss when Undo is clicked', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    const onDismiss = vi.fn();

    render(
      <FloatingUndoToast
        toast={{
          id: 'checkin-1',
          message: 'Checked in — day 17 is logged (great).',
          onUndo,
        }}
        onDismiss={onDismiss}
      />
    );

    expect(
      screen.getByText('Checked in — day 17 is logged (great).')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
