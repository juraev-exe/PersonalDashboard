import { expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom';
import { CREATE_REQUEST, useCreateRequest } from './useCreateRequest';

let navigate: NavigateFunction;
const open = vi.fn();

function Page() {
  useCreateRequest(open);
  return null;
}
function App({ mount }: { mount: number }) {
  navigate = useNavigate();
  return <Page key={mount} />;
}
const tree = (mount: number) => (
  <MemoryRouter>
    <App mount={mount} />
  </MemoryRouter>
);

it('opens on request, again after a remount, and for every new request', () => {
  const { rerender } = render(tree(1));
  expect(open).not.toHaveBeenCalled();

  act(() => void navigate('/tasks', CREATE_REQUEST));
  expect(open).toHaveBeenCalledTimes(1);

  // The page transition replaces the page once more after it has loaded.
  rerender(tree(2));
  expect(open).toHaveBeenCalledTimes(2);

  act(() => void navigate('/tasks', CREATE_REQUEST));
  expect(open).toHaveBeenCalledTimes(3);

  act(() => void navigate('/tasks'));
  expect(open).toHaveBeenCalledTimes(3);
});
