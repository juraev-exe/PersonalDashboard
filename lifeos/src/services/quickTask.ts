// ============================================
// LifeOS — Quick task entry: "Submit essay tomorrow !high #university"
// ============================================

import { TaskCategory, TaskPriority, TaskStatus, type Task } from '../types';
import { parseTask, type TaskCapture } from './quickCapture';

export type QuickTask = Omit<TaskCapture, 'kind'>;

/** The same reading as Ctrl+K, for boxes that only make tasks. */
export function parseQuickTask(text: string, today: Date = new Date()): QuickTask {
  const { kind: _kind, ...task } = parseTask(text, today);
  return task;
}

/** A complete new task, using `defaults` for whatever was not typed. */
export function toTaskData(
  quick: QuickTask,
  defaults: Partial<Pick<Task, 'dueDate' | 'category'>> = {}
): Omit<Task, 'id' | 'createdAt'> {
  return {
    title: quick.title,
    description: '',
    status: TaskStatus.TODO,
    priority: quick.priority ?? TaskPriority.MEDIUM,
    category: quick.category ?? defaults.category ?? TaskCategory.PERSONAL,
    dueDate: quick.dueDate ?? defaults.dueDate,
    recurring: quick.recurringPattern !== undefined,
    recurringPattern: quick.recurringPattern,
  };
}
