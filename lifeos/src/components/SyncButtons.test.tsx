import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MicrosoftTodoSyncButton from './MicrosoftTodoSyncButton';
import NotionSyncButton from './NotionSyncButton';

it.each([
  ['Notion', NotionSyncButton],
  ['Microsoft To Do', MicrosoftTodoSyncButton],
])('syncs %s right away', async (_, SyncButton) => {
  const onSync = vi.fn(async () => ({ imported: 2, updated: 1 }));
  render(<MemoryRouter><SyncButton onSync={onSync} label="Sync" /></MemoryRouter>);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Sync' }));
  expect(await screen.findByText('2 added, 1 updated')).toBeInTheDocument();
  expect(onSync).toHaveBeenCalledOnce();
});
