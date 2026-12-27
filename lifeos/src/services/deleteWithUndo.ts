import * as storage from './storage';
import { useToastStore } from '../stores/toastStore';

/** Deletes something saved on this device and offers to bring it back. */
export async function deleteWithUndo<T extends { id: string }>({
  collection,
  item,
  name,
  remove,
  reload,
}: {
  collection: string;
  item: T;
  /** What the message calls it. */
  name: string;
  remove: (id: string) => Promise<void>;
  reload: () => Promise<void>;
}): Promise<void> {
  const { show } = useToastStore.getState();
  const label = name.trim() || 'Untitled';
  try {
    await remove(item.id);
  } catch (e) {
    console.error('Could not delete:', e);
    show({ id: `delete-failed-${Date.now()}`, message: `"${label}" was not deleted. Try again.` });
    return;
  }
  show({
    id: `deleted-${item.id}-${Date.now()}`,
    message: `Deleted "${label}".`,
    onUndo: () => {
      if (!storage.getById<T>(collection, item.id)) storage.create(collection, item);
      void reload();
    },
  });
}
