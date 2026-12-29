import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useCalendarStore } from '../stores/calendarStore';
import { useGamificationStore } from '../stores/gamificationStore';
import { useHabitStore } from '../stores/habitStore';
import { useNoteStore } from '../stores/noteStore';
import { usePomodoroStore } from '../stores/pomodoroStore';
import { usePrayerStore } from '../stores/prayerStore';
import { useProjectStore } from '../stores/projectStore';
import { useTaskStore } from '../stores/taskStore';
import { isSupabaseConfigured } from '../services/supabase';
import {
  countSampleData,
  findSampleData,
  hasSampleBackup,
  removeSampleData,
  restoreSampleData,
} from '../services/sampleData';

function reloadStores() {
  void useTaskStore.getState().loadTasks();
  void useProjectStore.getState().loadProjects();
  void useNoteStore.getState().loadNotes();
  void useCalendarStore.getState().loadEvents();
  void usePomodoroStore.getState().loadSessions();
  void usePrayerStore.getState().loadPrayers();
  void useHabitStore.getState().loadHabits();
  void useGamificationStore.getState().loadGamification();
}

/** Shown only when this device still has the made-up data from an older version. */
export default function SampleDataCleanup() {
  const { user, isGuest } = useAuthStore();
  const [sample, setSample] = useState(findSampleData);
  const [canUndo, setCanUndo] = useState(hasSampleBackup);

  // Signed-in accounts load from the cloud, which never had any of it.
  if (isSupabaseConfigured && !isGuest && user) return null;
  const count = countSampleData(sample);
  if (count === 0 && !canUndo) return null;

  const refresh = () => {
    reloadStores();
    setSample(findSampleData());
    setCanUndo(hasSampleBackup());
  };

  const parts = [
    [sample.tasks.length, 'tasks'],
    [sample.projects.length, 'projects'],
    [sample.notes.length, 'notes'],
    [sample.calendar_events.length, 'events'],
    [sample.pomodoro_sessions.length, 'focus sessions'],
    [sample.prayer_logs.length, 'prayer logs'],
    [sample.habit_logs.length, 'habit logs'],
  ].filter(([n]) => n);

  return (
    <div className="pt-5" style={{ borderTop: '1px solid var(--line)' }}>
      <h3 className="text-[14px] font-semibold text-foreground mb-1.5">Sample data</h3>
      {count > 0 ? (
        <>
          <p className="text-[13px] text-muted-foreground mb-3">
            An older version of LifeOS filled this device with made-up entries, and they count in your streaks and
            charts. Found: {parts.map(([n, name]) => `${n} ${name}`).join(', ')}. Prayer and habit logs up to and
            including the day you first opened LifeOS are treated as made up. Your habits stay.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ gap: 6 }}
            onClick={() => {
              removeSampleData();
              refresh();
            }}
          >
            <Trash2 size={13} /> Remove sample data
          </button>
        </>
      ) : (
        <p role="status" className="text-[13px] text-muted-foreground mb-3">
          Sample data removed. A copy is kept on this device in case you want it back.
        </p>
      )}
      {count === 0 && canUndo && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            restoreSampleData();
            refresh();
          }}
        >
          Put it back
        </button>
      )}
    </div>
  );
}
