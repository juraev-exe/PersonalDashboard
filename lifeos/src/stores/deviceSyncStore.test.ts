import { beforeEach, expect, it, vi } from 'vitest';

const cloud = vi.hoisted(() => ({ secrets: [] as string[], problem: '' }));
vi.mock('../services/supabase', () => ({
  isSupabaseConfigured: true,
  connectSupabase: async () => ({
    rpc: async (name: string, { p_secret }: { p_secret: string }) => {
      if (name === 'lifeos_sync_pull') return { data: [], error: null };
      cloud.secrets.push(p_secret);
      return { data: null, error: cloud.problem ? { message: cloud.problem } : null };
    },
  }),
}));

import { useDeviceSyncStore } from './deviceSyncStore';

const store = () => useDeviceSyncStore.getState();

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  cloud.secrets = [];
  cloud.problem = '';
  useDeviceSyncStore.setState({ code: null, error: '', syncing: false });
  localStorage.setItem('lifeos_tasks', JSON.stringify([{ id: 't1', title: 'One' }]));
});

it('tries again with the same new code, so a failed start uses up only one', async () => {
  cloud.problem = 'Failed to fetch';
  expect(await store().start()).toBe(false);
  cloud.problem = '';
  expect(await store().start()).toBe(true);
  expect(new Set(cloud.secrets).size).toBe(1);

  store().stop();
  expect(await store().start()).toBe(true);
  expect(new Set(cloud.secrets).size).toBe(2);
});

it('says so when the server takes no new codes', async () => {
  cloud.problem = 'no more spaces';
  expect(await store().start()).toBe(false);
  expect(store().error).toBe('The server takes no new codes. Enter the code from a device that already syncs.');
});
