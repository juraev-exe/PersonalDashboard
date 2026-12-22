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

interface TaskState {
  tasks: Task[];
  /** False until the first load finishes. Syncing before then would import duplicates. */
  loaded: boolean;
  filter: { status?: TaskStatus; category?: string; priority?: string };
  viewMode: 'list' | 'kanban' | 'calendar';
  loadTasks: () => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Promise<Task>;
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
  loaded: false,
  filter: {},
  viewMode: 'list',

  loadTasks: async () => {
    const { user, isGuest } = useAuthStore.getState();
    // Partition local cache by user to prevent cross-account data leakage (Issue 3)
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const localTasks = storage.getAll<Task>(localKey);

    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { data, error } = await supabase!
          .from('tasks')
          .select('*')
          .eq('user_id', user.id);

        if (!error && data) {
          const remoteTasks = data.map(mapTaskFromDB);
          // Cloud is the source of truth — no local-to-cloud backup on load.
          // Local-only tasks are already saved locally; they are NOT pushed to
          // cloud automatically to avoid resurrecting deleted items (Issue 5)
          // and to avoid cross-account uploads (Issue 3).
          storage.setAll(localKey, remoteTasks);
          set({ tasks: remoteTasks, loaded: true });
          return;
        }
      } catch (e) {
        console.error('Error loading tasks from Supabase, keeping local copy:', e);
      }
    }

    set({ tasks: localTasks, loaded: true });
  },

  addTask: async (taskData) => {
    const { user, isGuest } = useAuthStore.getState();
    const task: Task = { ...taskData, id: uuid(), createdAt: new Date().toISOString() };
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;

    // 1. Always save locally first (failsafe offline-first guarantee)
    storage.create<Task>(localKey, task);

    // 2. Persist to cloud if online and logged in — log error if failed, but preserve local task
    if (isSupabaseConfigured && !isGuest && user) {
      try {
        const { error } = await supabase!.from('tasks').insert(mapTaskToDB(task, user.id));
        if (error) {
          console.warn('Could not persist task to Supabase (preserved in local storage):', error.message);
        }
      } catch (e: any) {
        console.warn('Network error persisting task to Supabase (preserved in local storage):', e?.message || e);
      }
    }

    set((s) => ({ tasks: [...s.tasks, task] }));
    return task;
  },

  updateTask: async (id, updates, { fromSource = false } = {}) => {
    const { user, isGuest } = useAuthStore.getState();
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const targetTask = get().tasks.find((t) => t.id === id);

    // The source goes first: if it refuses, nothing changes and the caller is told.
    if (!fromSource && targetTask && 'dueDate' in updates && (updates.dueDate || '') !== (targetTask.dueDate || '')) {
      await pushDueDate(targetTask, updates.dueDate || undefined);
    }

    // Issue 7: attempt cloud update FIRST, then apply locally only on success
    if (isSupabaseConfigured && !isGuest && user) {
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
    
    // Issue 7: attempt cloud delete FIRST
    if (isSupabaseConfigured && !isGuest && user) {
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
    
    set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
  },

  completeTask: async (id) => {
    const { user, isGuest } = useAuthStore.getState();
    const localKey = user && !isGuest ? `${COLLECTION}_${user.id}` : COLLECTION;
    const updates = { status: TaskStatus.COMPLETED, completedAt: new Date().toISOString() };
    const targetTask = get().tasks.find((t) => t.id === id);

    if (isSupabaseConfigured && !isGuest && user) {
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
      // Guest or offline user: local storage is the source of truth, so write errors must not be swallowed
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
