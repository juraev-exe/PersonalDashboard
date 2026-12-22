// ============================================
// LifeOS — Microsoft To Do ↔ LifeOS Sync Engine
// ============================================

import type { Task } from '../types';
import { TaskStatus, TaskPriority, TaskCategory } from '../types';
import {
  fetchTodoLists,
  fetchTasksFromList,
  createTaskInList,
  updateTaskInList,
  type MicrosoftTodoTask,
} from './microsoftTodoService';

export type MicrosoftTaskDraft = Omit<Task, 'id' | 'createdAt'> & {
  todoId: string;
  todoListId: string;
};

/**
 * Graph sends UTC times without a "Z", which JavaScript would read as local
 * time. Exactly midnight means Microsoft kept only the day, so that day is used.
 */
function completionTime(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const [day, time = ''] = value.split('T');
  const dateOnly = /^00:00:00(\.0*)?Z?$/.test(time);
  const parsed = new Date(dateOnly ? `${day}T00:00:00` : `${value.slice(0, 19)}Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * Maps a Microsoft Graph To Do task into LifeOS Task structure
 */
export const mapMicrosoftTaskToLifeOS = (
  item: MicrosoftTodoTask,
  listId: string
): MicrosoftTaskDraft => {
  // Map Status
  const status =
    item.status === 'completed'
      ? TaskStatus.COMPLETED
      : item.status === 'inProgress'
        ? TaskStatus.IN_PROGRESS
        : TaskStatus.TODO;

  // Map Priority
  let priority = TaskPriority.MEDIUM;
  if (item.importance === 'high') priority = TaskPriority.HIGH;
  else if (item.importance === 'low') priority = TaskPriority.LOW;

  // Map Due Date (Microsoft returns UTC datetime e.g. "2026-09-30T00:00:00.0000000")
  let dueDate: string | undefined;
  if (item.dueDateTime?.dateTime) {
    dueDate = item.dueDateTime.dateTime.split('T')[0];
  }

  // Strip simple HTML tags from body if present
  let description = item.body?.content || '';
  if (description.includes('<') && description.includes('>')) {
    description = description.replace(/<[^>]*>/g, '').trim();
  }

  return {
    title: item.title || 'Untitled Task',
    description,
    status,
    priority,
    category: TaskCategory.PERSONAL,
    dueDate,
    recurring: false,
    completedAt: completionTime(item.completedDateTime?.dateTime),
    todoId: item.id,
    todoListId: listId,
  };
};

/**
 * Fetch all tasks from a Microsoft To Do list.
 * If no listId is passed, automatically detects the default list.
 */
export const fetchMicrosoftTasks = async (
  specifiedListId?: string
): Promise<{ tasks: MicrosoftTaskDraft[]; listId: string; listName: string }> => {
  let listId = specifiedListId;
  let listName = 'Tasks';

  if (!listId) {
    const lists = await fetchTodoLists();
    if (!lists || lists.length === 0) {
      throw new Error('No task lists found in your Microsoft To Do account.');
    }
    // Look for default list first, otherwise pick the first list
    const defaultList =
      lists.find(
        (l) => l.wellknownListName === 'defaultList' || l.displayName.toLowerCase() === 'tasks'
      ) || lists[0];
    listId = defaultList.id;
    listName = defaultList.displayName;
  }

  const rawTasks = await fetchTasksFromList(listId);
  const tasks = rawTasks.map((t) => mapMicrosoftTaskToLifeOS(t, listId!));

  return { tasks, listId, listName };
};

/**
 * Export a local task to Microsoft To Do
 */
export const exportTaskToMicrosoft = async (
  listId: string,
  task: {
    title: string;
    description?: string;
    dueDate?: string;
    priority?: TaskPriority;
  }
): Promise<MicrosoftTodoTask> => {
  let importance: 'low' | 'normal' | 'high' = 'normal';
  if (task.priority === TaskPriority.HIGH || task.priority === TaskPriority.URGENT) {
    importance = 'high';
  } else if (task.priority === TaskPriority.LOW) {
    importance = 'low';
  }

  return await createTaskInList(listId, {
    title: task.title,
    description: task.description,
    dueDate: task.dueDate,
    priority: importance,
  });
};

/** Save a due date in Microsoft To Do. Empty clears it. */
export const syncTaskDueDateToMicrosoft = async (
  listId: string,
  taskId: string,
  dueDate: string | undefined
): Promise<void> => {
  await updateTaskInList(listId, taskId, {
    dueDateTime: dueDate ? { dateTime: `${dueDate.slice(0, 10)}T00:00:00`, timeZone: 'UTC' } : null,
  });
};

/**
 * Sync status update (e.g. completion) back to Microsoft To Do
 */
export const syncTaskStatusToMicrosoft = async (
  listId: string,
  taskId: string,
  status: TaskStatus
): Promise<void> => {
  const msStatus =
    status === TaskStatus.COMPLETED
      ? 'completed'
      : status === TaskStatus.IN_PROGRESS
        ? 'inProgress'
        : 'notStarted';

  await updateTaskInList(listId, taskId, {
    status: msStatus,
  });
};
