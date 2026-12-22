// ============================================
// LifeOS — GitHub & Codeforces Activity Store
// Shared by the dashboard panels and habit automation
// ============================================

import { create } from 'zustand';
import {
  fetchCodeforcesActivity,
  fetchGitHubActivity,
  getCodeforcesCacheKey,
  getGitHubCacheKey,
  isCacheFresh,
  readCachedActivity,
  type CodeforcesActivityData,
  type GitHubActivityData,
} from '../services/developerActivity';
import { useSettingsStore } from './settingsStore';

interface DeveloperActivityState {
  github: GitHubActivityData | null;
  githubLoading: boolean;
  /** The last attempt failed, so what is shown is the saved copy. */
  githubError: boolean;
  codeforces: CodeforcesActivityData | null;
  codeforcesLoading: boolean;
  codeforcesError: boolean;
  /** Show the saved copy at once, then refetch if it is old (or `force`). */
  loadGitHub: (force?: boolean) => Promise<void>;
  loadCodeforces: (force?: boolean) => Promise<void>;
}

const githubUser = () => (useSettingsStore.getState().githubUsername ?? '').trim();
const codeforcesUser = () => (useSettingsStore.getState().codeforcesHandle ?? '').trim();

export const useDeveloperActivityStore = create<DeveloperActivityState>((set, get) => ({
  github: null,
  githubLoading: false,
  githubError: false,
  codeforces: null,
  codeforcesLoading: false,
  codeforcesError: false,

  loadGitHub: async (force = false) => {
    const user = githubUser();
    const cached = user ? readCachedActivity<GitHubActivityData>(getGitHubCacheKey(user)) : null;
    if (cached?.fetchedAt !== get().github?.fetchedAt || cached?.username !== get().github?.username) {
      set({ github: cached });
    }
    if (!user || get().githubLoading || (!force && isCacheFresh(cached?.fetchedAt))) return;

    set({ githubLoading: true });
    const fresh = await fetchGitHubActivity(user, useSettingsStore.getState().githubToken);
    set({ githubLoading: false });
    // The username changed while loading: load the new one instead.
    if (githubUser() !== user) return get().loadGitHub();
    set(fresh ? { github: fresh, githubError: false } : { githubError: true });
  },

  loadCodeforces: async (force = false) => {
    const user = codeforcesUser();
    const cached = user
      ? readCachedActivity<CodeforcesActivityData>(getCodeforcesCacheKey(user))
      : null;
    if (
      cached?.fetchedAt !== get().codeforces?.fetchedAt ||
      cached?.handle !== get().codeforces?.handle
    ) {
      set({ codeforces: cached });
    }
    // Copies saved before per-day counts existed are refetched once.
    const usable = isCacheFresh(cached?.fetchedAt) && cached?.solvedByDay !== undefined;
    if (!user || get().codeforcesLoading || (!force && usable)) return;

    set({ codeforcesLoading: true });
    const fresh = await fetchCodeforcesActivity(user);
    set({ codeforcesLoading: false });
    if (codeforcesUser() !== user) return get().loadCodeforces();
    set(fresh ? { codeforces: fresh, codeforcesError: false } : { codeforcesError: true });
  },
}));
