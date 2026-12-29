// ============================================
// LifeOS — Upkeep Store (bills, birthdays, chores, plants)
// ============================================
// Kept on this device and shared through device sync, like the rest of an app
// without accounts.

import { create } from 'zustand';
import { v4 as uuid } from 'uuid';
import type { UpkeepItem } from '../types';
import * as storage from '../services/storage';

const COLLECTION = 'upkeep';

interface UpkeepState {
  items: UpkeepItem[];
  load: () => void;
  add: (item: Pick<UpkeepItem, 'title' | 'kind' | 'nextDate' | 'every' | 'amount'>) => UpkeepItem;
  /** Adds it, or replaces the one with the same id. */
  put: (item: UpkeepItem) => void;
  remove: (id: string) => void;
}

export const useUpkeepStore = create<UpkeepState>((set) => {
  /** Starts from what is saved, because another tab may have changed it. Throws when nothing was saved. */
  const commit = (change: (items: UpkeepItem[]) => UpkeepItem[]) => {
    const items = change(storage.getAll<UpkeepItem>(COLLECTION));
    storage.setAll(COLLECTION, items);
    set({ items });
  };
  const put = (item: UpkeepItem) =>
    commit((items) => [...items.filter((i) => i.id !== item.id), { ...item, updatedAt: new Date().toISOString() }]);

  return {
    items: [],
    load: () => set({ items: storage.getAll<UpkeepItem>(COLLECTION) }),
    add: (fields) => {
      const now = new Date().toISOString();
      const item: UpkeepItem = { ...fields, id: uuid(), anchorDate: fields.nextDate, createdAt: now, updatedAt: now };
      put(item);
      return item;
    },
    put,
    remove: (id) => commit((items) => items.filter((i) => i.id !== id)),
  };
});
