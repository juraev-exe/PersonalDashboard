// ============================================
// LifeOS — Tasks Store
// ============================================

import { create } from 'zustand';
import type { Task } from '../types';
import { TaskStatus } from '../types';
import * as storage from '../services/storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from './authStore';
import { mapTaskFromDB, mapTaskToDB } from '../services/dbMapper';
import { v4 as uuid } from 'uuid';
import { markSaved, markUnsaved, sentCopy, setSentCopy, unsavedIds, warnUnsaved } from '../services/unsaved';
import { awardProgress } from '../services/achievements';
import { nextOccurrence } from '../utils/activityDates';
import { useSettingsStore } from './settingsStore';
import { isNotionReady } from './notionConnectionStore';
import {
  fetchNotionTasks,
  pushTaskDueDateToNotion,
  pushTaskToNotion,
  pushTaskStatusToNotion,
} from '../services/notionSync';
import {
  fetchMicrosoftTasks,
  syncTaskDueDateToMicrosoft,
  syncTaskStatusToMicrosoft,
} from '../services/microsoftTodoSync';

const COLLECTION = 'tasks';
let isSyncingNotion = false;
let isSyncingMicrosoft = false;

type SyncedTaskFields = Pick<
  Task,
  'title' | 'description' | 'status' | 'priority' | 'category' | 'dueDate'
>;

/** The synced fields that differ, or null when the local copy is already current. */
function changedFields(existing: Task, draft: SyncedTaskFields & Pick<Task, 'completedAt'>): Partial<Task> | null {
  const changes: Partial<Task> = {};
  for (const key of ['title', 'description', 'status', 'priority', 'category', 'dueDate'] as const) {
    if ((existing[key] ?? '') !== (draft[key] ?? '')) {
      // '' rather than undefined, because updateTask treats undefined as "leave alone".
      Object.assign(changes, { [key]: draft[key] ?? '' });
    }
  }
  if (changes.status) {
    // The source's own time, so work finished on an earlier day counts for that day.
    changes.completedAt =
      changes.status === TaskStatus.COMPLETED ? draft.completedAt ?? new Date().toISOString() : '';
  }
  return Object.keys(changes).length > 0 ? changes : null;
}

/**
 * Save a new due date where the task came from. Without this the next
 * background pull would put the old date back.
 */
async function pushDueDate(task: Task, dueDate: string | undefined): Promise<void> {
  if (task.notionId && isNotionReady()) await pushTaskDueDateToNotion(task.notionId, dueDate);
  if (task.todoId && task.todoListId && useSettingsStore.getState().microsoftAccessToken) {
    await syncTaskDueDateToMicrosoft(task.todoListId, task.todoId, dueDate);
  }
}

/** The signed-in account's id, or null when tasks live only on this device. */
function accountId(): string | null {
  const { user, isGuest } = useAuthStore.getState();
  return isSupabaseConfigured && !isGuest && user ? user.id : null;
}

/** Whether the account does not have this task yet, so this device's copy is the real one. */
function isUnsaved(id: string): boolean {
  const userId = accountId();
  return userId !== null && unsavedIds(COLLECTION, userId).includes(id);
}

/** To add to an "Added" message, which would otherwise cover the warning. */
export function unsavedNote(id: string): string {
  return isUnsaved(id) ? ' Your account did not save it, so it is only on this device for now.' : '';
}

let lastTurn: Promise<unknown> = Promise.resolve();

/**
 * Loading, saving and deleting unsaved tasks take turns. Otherwise a list that
 * was requested before a save could arrive after it and drop the task.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const turn = lastTurn.then(work);
  lastTurn = turn.catch(() => {});
  return turn;
}

/**
 * An earlier send reached the account without us hearing back, and the task may
 * have been edited elsewhere since. Takes the account's copy and puts only what
 * changed on this device on top. With nothing changed here, the task is saved.
 */
function joinEdits(userId: string, local: Task, remote: Task): Task {
  const sent = sentCopy<Task>(COLLECTION, userId, local.id) ?? local;
  const edited = (Object.keys({ ...sent, ...local }) as (keyof Task)[]).filter((key) => local[key] !== sent[key]);
  const joined: Task = { ...remote, ...Object.fromEntries(edited.map((key) => [key, local[key]])) };

  storage.update<Task>(`${COLLECTION}_${userId}`, local.id, joined);
  if (edited.length === 0) markSaved(COLLECTION, userId, local.id);
  else setSentCopy(COLLECTION, userId, remote);
  if (accountId() === userId) {
    useTaskStore.setState((s) => ({ tasks: s.tasks.map((t) => (t.id === local.id ? joined : t)) }));
  }
  return joined;
}

/** Sends one task, again if it was edited on the way. Returns why it was not saved, if so. */
async function sendTask(userId: string, id: string): Promise<{ code?: string; message: string } | null> {
  const read = () => storage.getById<Task>(`${COLLECTION}_${userId}`, id);
  let inAccount = false;
  if (sentCopy(COLLECTION, userId, id)) {
    try {
      const { data, error } = await supabase!.from('tasks').select('*').eq('id', id);
      if (error) return error;
      const local = read();
      if (local && data?.[0]) {
        inAccount = true;
        joinEdits(userId, local, mapTaskFromDB(data[0]));
        if (!unsavedIds(COLLECTION, userId).includes(id)) return null;
      }
    } catch (e) {
      return { message: e instanceof Error ? e.message : String(e) };
    }
  }

  let task = read();
  while (task) {
    if (!inAccount) setSentCopy(COLLECTION, userId, task);
    try {
      const { error } = await supabase!.from('tasks').upsert(mapTaskToDB(task, userId));
      if (error) return error;
    } catch (e) {
      return { message: e instanceof Error ? e.message : String(e) };
    }
    inAccount = true;
    setSentCopy(COLLECTION, userId, task);
    const now = read();
    if (JSON.stringify(now) === JSON.stringify(task)) break;
    task = now;
  }
  markSaved(COLLECTION, userId, id);
  return null;
}

interface TaskState {
  tasks: Task[];
  /** Tasks the account refused or never received. They exist only on this device. */
  unsavedIds: string[];
  /** False until the first load finishes. Syncing before then would import duplicates. */
  loaded: boolean;
  filter: { status?: TaskStatus; category?: string; priority?: string };
  viewMode: 'list' | 'kanban' | 'calendar';
  loadTasks: () => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Promise<Task>;
  /** Try again to save what the account does not have. Tells the user if anything is left. */
  saveUnsavedTasks: () => Promise<void>;
  /** `fromSource` marks a change that was just pulled, so it is not sent back. */
  updateTask: (id: string, updates: Partial<Task>, options?: { fromSource?: boolean }) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  completeTask: (id: string) => Promise<void>;
  setFilter: (filter: Partial<TaskState['filter']>) => void;
  setViewMode: (mode: 'list' | 'kanban' | 'calendar') => void;
  /** Pull & Push tasks to Notion database with safe two-way merge. */
  syncFromNotion: () => Promise<{ imported: number; updated: number; exported: number }>;
  /** Pull the configured Microsoft To Do list in, upserting by Microsoft task id. */
  syncFromMicrosoftTodo: () => Promise<{ imported: number; updated: number }>;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  unsavedIds: [],
  loaded: false,
  filter: {},
  viewMode: 'list',

  loadTasks: async () => {
    const { user, isGuest } = useAuthStore.getState();
    // Partition local cache by user to prevent cross-account data leakage (Issue 3)
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const userId = accountId();

    if (userId) {
      const loadedFromCloud = await inTurn(async () => {
        try {
          const { data, error } = await supabase!
            .from('tasks')
            .select('*')
            .eq('user_id', userId);
          if (error || !data) return false;

          const remoteTasks = data.map(mapTaskFromDB);
          // Cloud is the source of truth. A local task missing from it was deleted
          // on another device, so it goes (Issue 5), unless the cloud never
          // confirmed having it: then this is the only copy.
          const unsaved = new Set(unsavedIds(COLLECTION, userId));
          const kept: Task[] = [];
          for (const task of storage.getAll<Task>(localKey)) {
            if (!unsaved.has(task.id)) continue;
            const importedElsewhere = remoteTasks.some(
              (r) =>
                r.id !== task.id &&
                ((task.notionId && r.notionId === task.notionId) || (task.todoId && r.todoId === task.todoId))
            );
            if (importedElsewhere) {
              markSaved(COLLECTION, userId, task.id);
              continue;
            }
            const arrived = remoteTasks.find((r) => r.id === task.id);
            const joined = arrived ? joinEdits(userId, task, arrived) : task;
            if (unsavedIds(COLLECTION, userId).includes(task.id)) kept.push(joined);
          }
          const keptIds = new Set(kept.map((t) => t.id));
          const tasks = [...remoteTasks.filter((t) => !keptIds.has(t.id)), ...kept];
          storage.setAll(localKey, tasks);
          set({ tasks, unsavedIds: [...keptIds], loaded: true });
          return true;
        } catch (e) {
          console.error('Error loading tasks from Supabase, keeping local copy:', e);
          return false;
        }
      });
      if (loadedFromCloud) {
        if (get().unsavedIds.length > 0) await get().saveUnsavedTasks();
        return;
      }
    }

    set({
      tasks: storage.getAll<Task>(localKey),
      unsavedIds: userId ? unsavedIds(COLLECTION, userId) : [],
      loaded: true,
    });
  },

  addTask: async (taskData) => {
    const { user, isGuest } = useAuthStore.getState();
    const task: Task = { ...taskData, id: uuid(), createdAt: new Date().toISOString() };
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const userId = accountId();

    // Always save locally first, marked as unsaved until the cloud confirms it.
    storage.create<Task>(localKey, task);
    if (userId) markUnsaved(COLLECTION, userId, task.id);
    set((s) => ({ tasks: [...s.tasks, task] }));

    if (userId) await get().saveUnsavedTasks();
    return task;
  },

  saveUnsavedTasks: async () => {
    const userId = accountId();
    if (!userId) return;
    await inTurn(async () => {
      for (const id of unsavedIds(COLLECTION, userId)) {
        const error = await sendTask(userId, id);
        if (!error) continue;
        console.warn('Could not save a task to Supabase (kept on this device):', error.message);
        // 22 and 23 are about this one task. Anything else would refuse the rest too.
        if (!/^2[23]/.test(error.code ?? '')) break;
      }
      if (accountId() !== userId) return;
      const left = unsavedIds(COLLECTION, userId);
      set({ unsavedIds: left });
      if (left.length > 0) warnUnsaved(left.length, 'task');
    });
  },

  updateTask: async (id, updates, { fromSource = false } = {}) => {
    const { user, isGuest } = useAuthStore.getState();
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const targetTask = get().tasks.find((t) => t.id === id);

    // The source goes first: if it refuses, nothing changes and the caller is told.
    if (!fromSource && targetTask && 'dueDate' in updates && (updates.dueDate || '') !== (targetTask.dueDate || '')) {
      await pushDueDate(targetTask, updates.dueDate || undefined);
    }

    // Issue 7: attempt cloud update FIRST, then apply locally only on success.
    // A task the cloud does not have yet is sent whole later, edits included.
    if (isSupabaseConfigured && !isGuest && user && !isUnsaved(id)) {
      const dbUpdates: any = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.priority !== undefined) dbUpdates.priority = updates.priority;
      if (updates.category !== undefined) dbUpdates.category = updates.category;
      // Present but undefined means cleared, which must reach the database too.
      if ('dueDate' in updates) dbUpdates.due_date = updates.dueDate || null;
      if (updates.recurring !== undefined) dbUpdates.recurring = updates.recurring;
      if ('recurringPattern' in updates) dbUpdates.recurring_pattern = updates.recurringPattern || null;
      if ('completedAt' in updates) dbUpdates.completed_at = updates.completedAt || null;
      if (updates.notionId !== undefined) dbUpdates.notion_id = updates.notionId || null;
      if (updates.todoId !== undefined) dbUpdates.todo_id = updates.todoId || null;
      if (updates.todoListId !== undefined) dbUpdates.todo_list_id = updates.todoListId || null;

      const { error } = await supabase!
        .from('tasks')
        .update(dbUpdates)
        .eq('id', id);
      if (error) {
        console.error('Error updating task in Supabase:', error.message);
        throw new Error(`Cloud update failed: ${error.message}`);
      }
    }

    // Cloud succeeded (or offline) — now apply locally
    storage.update<Task>(localKey, id, updates);

    if (!fromSource && updates.status !== undefined && updates.status !== targetTask?.status) {
      if (targetTask?.notionId) {
        pushTaskStatusToNotion(targetTask.notionId, updates.status).catch((e) =>
          console.error('Failed to sync status update to Notion:', e)
        );
      }
      if (targetTask?.todoId && targetTask.todoListId) {
        syncTaskStatusToMicrosoft(targetTask.todoListId, targetTask.todoId, updates.status).catch((e) =>
          console.error('Failed to sync status update to Microsoft To Do:', e)
        );
      }
    }

    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
  },

  deleteTask: async (id) => {
    const { user, isGuest } = useAuthStore.getState();
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const userId = accountId();

    const remove = async () => {
      // Issue 7: attempt cloud delete FIRST
      if (userId) {
        const { error } = await supabase!
          .from('tasks')
          .delete()
          .eq('id', id);
        if (error) {
          console.error('Error deleting task in Supabase:', error.message);
          throw new Error(`Cloud delete failed: ${error.message}`);
        }
      }

      // Cloud succeeded — now remove locally
      storage.remove<Task>(localKey, id);
      if (userId) markSaved(COLLECTION, userId, id);
      set((s) => ({
        tasks: s.tasks.filter((t) => t.id !== id),
        unsavedIds: s.unsavedIds.filter((other) => other !== id),
      }));
    };

    // A save that is on its way must land first, or it would bring the task back.
    await (isUnsaved(id) ? inTurn(remove) : remove());
  },

  completeTask: async (id) => {
    const { user, isGuest } = useAuthStore.getState();
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const updates = { status: TaskStatus.COMPLETED, completedAt: new Date().toISOString() };
    const targetTask = get().tasks.find((t) => t.id === id);

    if (isSupabaseConfigured && !isGuest && user && !isUnsaved(id)) {
      const { error } = await supabase!
        .from('tasks')
        .update({ status: updates.status, completed_at: updates.completedAt })
        .eq('id', id);
      if (error) {
        console.error('Error completing task in Supabase:', error.message);
        throw new Error(`Cloud complete failed: ${error.message}`);
      }
      try {
        storage.update<Task>(localKey, id, updates);
      } catch (err) {
        console.warn('Could not update local storage cache on completion:', err);
      }
    } else {
      // Guest, offline user or unsaved task: local storage is the source of truth, so write errors must not be swallowed
      storage.update<Task>(localKey, id, updates);
    }

    // Auto-reschedule recurring task ONLY AFTER completion succeeds (Issue 2)
    if (targetTask?.recurring && targetTask.recurringPattern) {
      const nextDateStr = nextOccurrence(targetTask.dueDate, targetTask.recurringPattern);

      setTimeout(() => {
        get().addTask({
          title: targetTask.title,
          description: targetTask.description,
          status: TaskStatus.TODO,
          priority: targetTask.priority,
          category: targetTask.category,
          dueDate: nextDateStr,
          recurring: true,
          recurringPattern: targetTask.recurringPattern
        });
      }, 300);
    }

    if (targetTask?.todoId && targetTask?.todoListId) {
      syncTaskStatusToMicrosoft(targetTask.todoListId, targetTask.todoId, TaskStatus.COMPLETED).catch((e) =>
        console.error('Failed to sync completion to Microsoft To Do:', e)
      );
    }

    if (targetTask?.notionId) {
      pushTaskStatusToNotion(targetTask.notionId, TaskStatus.COMPLETED).catch((e) =>
        console.error('Failed to sync completion to Notion:', e)
      );
    }
    
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)) }));
    void awardProgress(10);
  },

  setFilter: (filter) => set((s) => ({ filter: { ...s.filter, ...filter } })),
  setViewMode: (viewMode) => set({ viewMode }),

  syncFromNotion: async () => {
    if (isSyncingNotion) {
      console.warn('Notion sync is already in progress, skipping concurrent run');
      return { imported: 0, updated: 0, exported: 0 };
    }
    isSyncingNotion = true;

    try {
      const { notionTasksDatabaseId } = useSettingsStore.getState();
      if (!isNotionReady()) throw new Error('Add your Notion API key in Settings first');
      if (!notionTasksDatabaseId) throw new Error('Add your Notion tasks database ID in Settings first');

      const drafts = await fetchNotionTasks(notionTasksDatabaseId);
      let imported = 0;
      let updated = 0;
      let exported = 0;

      // 1. Pull & update from Notion (Match strictly by notionId to avoid clobbering duplicate-titled local tasks - Issue 12)
      for (const draft of drafts) {
        const existing = get().tasks.find((t) => t.notionId === draft.notionId);
        if (existing) {
          // Notion is the source of truth for synced rows; keep local-only fields.
          const changes = changedFields(existing, draft);
          if (changes) {
            await get().updateTask(existing.id, changes, { fromSource: true });
            updated++;
          }
        } else {
          await get().addTask(draft);
          imported++;
        }
      }

      // 2. Bidirectional push: local tasks not yet in Notion get pushed to Notion!
      const currentTasks = get().tasks;
      for (const localTask of currentTasks) {
        if (!localTask.notionId) {
          try {
            const newNotionId = await pushTaskToNotion(notionTasksDatabaseId, localTask);
            if (newNotionId) {
              await get().updateTask(localTask.id, { notionId: newNotionId });
              exported++;
            }
          } catch (err) {
            console.warn(`Could not export task "${localTask.title}" to Notion:`, err);
          }
        }
      }

      return { imported, updated, exported };
    } finally {
      isSyncingNotion = false;
    }
  },

  syncFromMicrosoftTodo: async () => {
    if (isSyncingMicrosoft) {
      console.warn('Microsoft To Do sync is already in progress, skipping concurrent run');
      return { imported: 0, updated: 0 };
    }
    isSyncingMicrosoft = true;

    try {
      const { microsoftAccessToken, microsoftTodoListId } = useSettingsStore.getState();
      if (!microsoftAccessToken) throw new Error('Add your Microsoft Access Token in Settings first');

      const { tasks: drafts } = await fetchMicrosoftTasks(microsoftTodoListId);
      let imported = 0;
      let updated = 0;

      for (const draft of drafts) {
        const existing = get().tasks.find((t) => t.todoId === draft.todoId);
        if (existing) {
          const changes = changedFields(existing, draft);
          if (changes) {
            await get().updateTask(existing.id, changes, { fromSource: true });
            updated++;
          }
        } else {
          await get().addTask(draft);
          imported++;
        }
      }

      return { imported, updated };
    } finally {
      isSyncingMicrosoft = false;
    }
  },
}));
