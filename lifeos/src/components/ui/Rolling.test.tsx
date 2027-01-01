import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Rolling from './Rolling';
import SwipeRow, { staysOpen } from './SwipeRow';

it('keeps the real text and hides the drawn digits from screen readers', () => {
  const { container, rerender } = render(<Rolling text="$1,250" />);
  expect(screen.getByText('$1,250')).toBeInTheDocument();
  expect(container.querySelector('.roll-show')).toHaveAttribute('aria-hidden', 'true');
  expect(container.querySelectorAll('.is-digit')).toHaveLength(4);

  // The last digit is still the same element, so it rolls instead of being drawn again.
  const ones = container.querySelector('.roll-show')!.lastElementChild;
  rerender(<Rolling text="$11,253" />);
  expect(container.querySelector('.roll-show')!.lastElementChild).toBe(ones);
  expect(ones).toHaveStyle({ '--digit': '3' });
});

it('opens a row after a long pull or a flick to the left', () => {
  expect(staysOpen(-60, 0)).toBe(true);
  expect(staysOpen(-10, 0)).toBe(false);
  expect(staysOpen(-10, -500)).toBe(true);
  expect(staysOpen(-60, 500)).toBe(false);
});

it('is a plain row on a computer', () => {
  render(<SwipeRow name="Milk" onDelete={() => undefined}>Milk</SwipeRow>);
  expect(screen.queryByRole('button', { name: 'Delete Milk', hidden: true })).toBeNull();
});
