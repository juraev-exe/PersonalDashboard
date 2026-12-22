import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isNotionReady, useNotionConnectionStore } from './notionConnectionStore';
import { useSettingsStore } from './settingsStore';

describe('notion connection', () => {
  const reply = (body: unknown) =>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 })));

  beforeEach(() => {
    localStorage.clear();
    useNotionConnectionStore.setState({ serverKey: false });
    useSettingsStore.setState({ notionApiKey: '', notionDatabaseId: '', notionTasksDatabaseId: '' });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('uses the server key and deletes the copy an earlier version stored here', async () => {
    useSettingsStore.getState().setIntegrationKey('notionApiKey', 'old-copy');
    expect(localStorage.getItem('lifeos_settings')).toContain('old-copy');
    reply({ connected: true, databaseId: 'db', sameKey: true });
    await useNotionConnectionStore.getState().refresh();
    expect(localStorage.getItem('lifeos_settings')).not.toContain('old-copy');
    expect(useSettingsStore.getState().notionTasksDatabaseId).toBe('db');
    expect(isNotionReady()).toBe(true);
  });

  it('keeps a different key and database the person chose', async () => {
    useSettingsStore.getState().updateSettings({ notionApiKey: 'mine', notionTasksDatabaseId: 'my-db' });
    reply({ connected: true, databaseId: 'db', sameKey: false });
    await useNotionConnectionStore.getState().refresh();
    expect(useSettingsStore.getState()).toMatchObject({ notionApiKey: 'mine', notionTasksDatabaseId: 'my-db' });
  });

  it('is not ready when the server refuses or cannot be reached', async () => {
    reply({ connected: false });
    await useNotionConnectionStore.getState().refresh();
    expect(isNotionReady()).toBe(false);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await useNotionConnectionStore.getState().refresh();
    expect(isNotionReady()).toBe(false);
  });
});
