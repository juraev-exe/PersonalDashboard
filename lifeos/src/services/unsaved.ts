// ============================================
// LifeOS — Items the account has not saved yet
// ============================================

import { useToastStore } from '../stores/toastStore';
import * as storage from './storage';

const keyFor = (collection: string, userId: string) => `${collection}_unsaved_${userId}`;
const sentKeyFor = (collection: string, userId: string) => `${collection}_sent_${userId}`;

/** Ids of items on this device that the account never confirmed. Kept per account. */
export function unsavedIds(collection: string, userId: string): string[] {
  return storage.getValue<string[]>(keyFor(collection, userId), []);
}

export function markUnsaved(collection: string, userId: string, id: string): void {
  storage.setValue(keyFor(collection, userId), [...new Set([...unsavedIds(collection, userId), id])]);
}

export function markSaved(collection: string, userId: string, id: string): void {
  storage.setValue(keyFor(collection, userId), unsavedIds(collection, userId).filter((other) => other !== id));
  const { [id]: _done, ...rest } = storage.getValue<Record<string, unknown>>(sentKeyFor(collection, userId), {});
  storage.setValue(sentKeyFor(collection, userId), rest);
}

/**
 * The copy of an unsaved item that the account has, or would have if the last
 * send arrived. What differs from it was changed on this device since.
 */
export function sentCopy<T>(collection: string, userId: string, id: string): T | undefined {
  return storage.getValue<Record<string, T>>(sentKeyFor(collection, userId), {})[id];
}

export function setSentCopy<T extends { id: string }>(collection: string, userId: string, item: T): void {
  const all = storage.getValue<Record<string, T>>(sentKeyFor(collection, userId), {});
  storage.setValue(sentKeyFor(collection, userId), { ...all, [item.id]: item });
}

export function describeUnsaved(count: number, noun: string): string {
  return count === 1
    ? `Your account did not save 1 ${noun}. It is only on this device for now.`
    : `Your account did not save ${count} ${noun}s. They are only on this device for now.`;
}

export function warnUnsaved(count: number, noun: string): void {
  useToastStore.getState().show({ id: `unsaved-${noun}`, message: describeUnsaved(count, noun), warning: true });
}
