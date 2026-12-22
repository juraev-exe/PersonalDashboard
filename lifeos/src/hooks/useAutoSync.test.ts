import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { syncConnectedServices } from './useAutoSync';
import { useTaskStore } from '../stores/taskStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useSyncStore } from '../stores/syncStore';

const timeoutError = () => Object.assign(new Error('signal timed out'), { name: 'TimeoutError' });

describe('syncConnectedServices', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    useTaskStore.setState({ tasks: [], loaded: true });
    useSyncStore.setState({ isSyncing: false, errors: {}, lastSyncAt: null });
    useSettingsStore.setState({
      notionApiKey: 'test-key',
      notionTasksDatabaseId: 'test-db',
      microsoftAccessToken: '',
      googleCalendarToken: '',
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('gives every Notion request a time limit', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ results: [], has_more: false, next_cursor: null }), { status: 200 })
    );
    await syncConnectedServices();
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(useSyncStore.getState().errors).toEqual({});
    expect(useSyncStore.getState().lastSyncAt).not.toBeNull();
  });

  it('ends the run and says so when a service never answers, without repeating the request', async () => {
    fetchMock.mockRejectedValue(timeoutError());
    await syncConnectedServices();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useSyncStore.getState()).toMatchObject({
      isSyncing: false,
      lastSyncAt: null,
      errors: { Notion: 'Notion did not answer in time' },
    });
  });

  it('does not sync before the saved tasks have loaded', async () => {
    useTaskStore.setState({ loaded: false });
    expect(await syncConnectedServices()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
