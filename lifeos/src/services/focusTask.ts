import { PomodoroCategory, TaskCategory, TimerMode, type Task } from '../types';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { useSettingsStore } from '../stores/settingsStore';

const CATEGORY_MAP: Record<TaskCategory, PomodoroCategory> = {
  [TaskCategory.STUDY]: PomodoroCategory.UNIVERSITY,
  [TaskCategory.UNIVERSITY]: PomodoroCategory.UNIVERSITY,
  [TaskCategory.CYBERSECURITY]: PomodoroCategory.CYBERSECURITY,
  [TaskCategory.PROGRAMMING]: PomodoroCategory.PROGRAMMING,
  [TaskCategory.BUSINESS]: PomodoroCategory.PERSONAL,
  [TaskCategory.PERSONAL]: PomodoroCategory.PERSONAL,
};

/** Start a focus session named after the task. Does nothing if a timer is already going. */
export function startFocusOnTask(task: Task): void {
  const timer = usePomodoroStore.getState();
  if (timer.isRunning || timer.isPaused) return;
  timer.setMode(TimerMode.FOCUS);
  timer.setNotes(task.title);
  timer.setCategory(CATEGORY_MAP[task.category] ?? PomodoroCategory.PERSONAL);
  timer.startTimer(useSettingsStore.getState().pomodoroPreset.focusMinutes * 60);
}
