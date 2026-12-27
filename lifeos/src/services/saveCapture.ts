// ============================================
// LifeOS — Saves a quick capture and offers to undo it
// ============================================

import { useCalendarStore } from '../stores/calendarStore';
import { useFinanceStore } from '../stores/financeStore';
import { useNoteStore } from '../stores/noteStore';
import { unsavedNote, useTaskStore } from '../stores/taskStore';
import { useToastStore } from '../stores/toastStore';
import { captureTitle, describeCapture, type Capture } from './quickCapture';
import { toTaskData } from './quickTask';

interface Stored {
  undo: () => Promise<void>;
  /** Anything the user should know about how it was saved. */
  note?: string;
}

/** Writes the item and returns how to remove it again. */
async function store(capture: Capture): Promise<Stored> {
  switch (capture.kind) {
    case 'task': {
      const { id } = await useTaskStore.getState().addTask(toTaskData(capture));
      return { undo: () => useTaskStore.getState().deleteTask(id), note: unsavedNote(id) };
    }
    case 'event': {
      const { kind: _kind, ...fields } = capture;
      const { id } = await useCalendarStore.getState().addEvent({ ...fields, type: 'event', color: '#3fb950' });
      return { undo: () => useCalendarStore.getState().deleteEvent(id) };
    }
    case 'transaction': {
      const { kind: _kind, ...fields } = capture;
      const { id } = await useFinanceStore.getState().addTransaction(fields);
      return { undo: () => useFinanceStore.getState().deleteTransaction(id) };
    }
    case 'note': {
      const { id } = await useNoteStore.getState().addNote({ title: capture.title, content: capture.content, tags: [] });
      return { undo: () => useNoteStore.getState().deleteNote(id) };
    }
  }
}

/** Saves, then confirms with an Undo button. Throws when nothing was saved. */
export async function saveCapture(capture: Capture): Promise<void> {
  const { undo, note } = await store(capture);
  const { show } = useToastStore.getState();
  show({
    id: `capture-${Date.now()}`,
    message: `Added "${captureTitle(capture)}" · ${describeCapture(capture)}${note ? `.${note}` : ''}`,
    warning: !!note,
    onUndo: () => {
      undo().catch((error) => {
        console.error('Could not undo a quick capture:', error);
        show({ id: `capture-undo-${Date.now()}`, message: 'Could not undo that. Delete it from its page instead.' });
      });
    },
  });
}
