import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PagePager from './PagePager';

vi.mock('./pages', () => ({
  pageAt: (path: string) => (
    <>
      <h1>{`Page ${path}`}</h1>
      <div data-no-swipe>Timeline</div>
      <div data-swipe-row="closed">Row</div>
    </>
  ),
  preloadPage: () => undefined,
}));

const order = ['/', '/day', '/tasks'];
const open = (path: string, phone = true) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <PagePager order={order} phone={phone} bare={null} railClass="" />
    </MemoryRouter>
  );

const at = (x: number, y = 300) => ({ clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0 });
const pages = () => screen.getAllByRole('heading', { hidden: true }).map((h) => h.textContent);
/** jsdom has no screen, so a page is as wide as its window: 1024. */
const drag = async (on: Element, from: number, to: number, y = 300) => {
  fireEvent.pointerDown(on, at(from));
  await act(async () => { fireEvent.pointerMove(on, at((from + to) / 2, (300 + y) / 2)); });
  await act(async () => { fireEvent.pointerMove(on, at(to, y)); });
};
const letGo = (on: Element, x: number) => act(async () => { fireEvent.pointerUp(on, at(x)); });

beforeEach(() => { window.scrollTo = vi.fn() as typeof window.scrollTo; });

it('shows the next page beside this one, then goes there', async () => {
  open('/day');
  const page = screen.getByRole('heading', { name: 'Page /day' });
  await drag(page, 800, 300);
  expect(pages()).toEqual(['Page /day', 'Page /tasks']);
  // Not there yet for a screen reader.
  expect(screen.queryByRole('heading', { name: 'Page /tasks' })).toBeNull();

  await letGo(page, 300);
  expect(pages()).toEqual(['Page /tasks']);
  expect(document.querySelector('.app-pane')).not.toHaveAttribute('inert');
});

it('goes to the page before with a swipe to the right', async () => {
  open('/day');
  const page = screen.getByRole('heading');
  await drag(page, 300, 800);
  await letGo(page, 800);
  expect(pages()).toEqual(['Page /']);
});

it('has nothing beside the first page', async () => {
  open('/');
  const page = screen.getByRole('heading');
  await drag(page, 300, 800);
  expect(pages()).toEqual(['Page /']);
  await letGo(page, 800);
  expect(pages()).toEqual(['Page /']);
});

it.each([
  ['scrolling', 'Page /day', 500, 460, 700],
  ['something that moves sideways itself', 'Timeline', 800, 300, 300],
  ['a row that opens to the left', 'Row', 800, 300, 300],
])('leaves %s alone', async (_, text, from, to, y) => {
  open('/day');
  const el = screen.getByText(text);
  await drag(el, from, to, y);
  await letGo(el, to);
  expect(pages()).toEqual(['Page /day']);
});

it('does not swipe on a computer', async () => {
  open('/day', false);
  const page = screen.getByRole('heading');
  await drag(page, 800, 300);
  await letGo(page, 300);
  expect(pages()).toEqual(['Page /day']);
});
