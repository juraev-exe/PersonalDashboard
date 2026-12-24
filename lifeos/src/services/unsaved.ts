// ============================================
// LifeOS — Items the account has not saved yet
// ============================================

import { useToastStore } from '../stores/toastStore';
import * as storage from './storage';

const keyFor = (collection: string, userId: string) => `${collection}_unsaved_${userId}`;

/** Ids of items on this device that the account never confirmed. Kept per account. */
export function unsavedIds(collection: string, userId: string): string[] {
  return storage.getValue<string[]>(keyFor(collection, userId), []);
}

export function markUnsaved(collection: string, userId: string, id: string): void {
  storage.setValue(keyFor(collection, userId), [...new Set([...unsavedIds(collection, userId), id])]);
}

export function markSaved(collection: string, userId: string, id: string): void {
  storage.setValue(keyFor(collection, userId), unsavedIds(collection, userId).filter((other) => other !== id));
}

export function describeUnsaved(count: number, noun: string): string {
  return count === 1
    ? `Your account did not save 1 ${noun}. It is only on this device for now.`
    : `Your account did not save ${count} ${noun}s. They are only on this device for now.`;
}

export function warnUnsaved(count: number, noun: string): void {
  useToastStore.getState().show({ id: `unsaved-${noun}`, message: describeUnsaved(count, noun), warning: true });
}
