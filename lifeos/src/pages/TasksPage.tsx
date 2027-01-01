import React, { useState, useMemo } from 'react';
import { useTaskStore } from '../stores/taskStore';
import { TaskStatus, TaskPriority, TaskCategory, type Task } from '../types';
import { CalendarClock, CalendarDays, Check, CircleAlert, CircleCheck, CircleDashed, Mic, MicOff, Pencil, Plug, Plus, Search, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { addDays, format, parseISO } from 'date-fns';
import { toLocalDateKey } from '../utils/activityDates';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { useToastStore } from '../stores/toastStore';
import NotionSyncButton from '../components/NotionSyncButton';
import MicrosoftTodoSyncButton from '../components/MicrosoftTodoSyncButton';
import QuickTaskInput from '../components/QuickTaskInput';
import UnsavedTasksNotice from '../components/UnsavedTasksNotice';
import { parseQuickTask, toTaskData } from '../services/quickTask';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionReady } from '../stores/notionConnectionStore';
import { useSpeechInput } from '../hooks/useSpeechInput';
import { useCreateRequest } from '../hooks/useCreateRequest';
import { PillTabs } from '../components/ui/BotanicalPrimitives';
import CardHead from '../components/ui/CardHead';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import SwipeRow from '../components/ui/SwipeRow';
import PageBanner from '../components/scene/PageBanner';
import type { Tone } from '../components/layout/navConfig';
import { categoryTone } from '../utils/tones';

/** When a task is due, in words. Null when it has no usable date. */
function dueLabel(task: Task): { text: string; late: boolean } | null {
  const key = toLocalDateKey(task.dueDate);
  if (!key) return null;
  const now = new Date();
  const today = toLocalDateKey(now)!;
  const text =
    key === today
      ? 'Today'
      : key === toLocalDateKey(addDays(now, 1))
        ? 'Tomorrow'
        : key === toLocalDateKey(addDays(now, -1))
          ? 'Yesterday'
          : format(parseISO(key), key.slice(0, 4) === today.slice(0, 4) ? 'd MMM' : 'd MMM yyyy');
  return { text, late: key < today && task.status !== TaskStatus.COMPLETED };
}

const GROUPS: { name: string; tone: Tone; icon: typeof Plus }[] = [
  { name: 'Overdue', tone: 'coral', icon: CircleAlert },
  { name: 'Today', tone: 'brand', icon: CalendarClock },
  { name: 'Coming up', tone: 'sky', icon: CalendarDays },
  { name: 'No date', tone: 'slate', icon: CircleDashed },
  { name: 'Done', tone: 'green', icon: CircleCheck },
];

function groupOf(task: Task, today: string): string {
  if (task.status === TaskStatus.COMPLETED) return 'Done';
  const key = toLocalDateKey(task.dueDate);
  if (!key) return 'No date';
  return key < today ? 'Overdue' : key === today ? 'Today' : 'Coming up';
}

const showProblem = (message: string) =>
  useToastStore.getState().show({ id: `task-problem-${Date.now()}`, message, warning: true });

export default function TasksPage() {
  const tasks = useTaskStore((s) => s.tasks);
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const deleteTask = useTaskStore((s) => s.deleteTask);
  const completeTask = useTaskStore((s) => s.completeTask);
  const syncFromNotion = useTaskStore((s) => s.syncFromNotion);
  const syncFromMicrosoftTodo = useTaskStore((s) => s.syncFromMicrosoftTodo);
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);
  const notionReady = useNotionReady();
  const microsoftReady = useSettingsStore((s) => Boolean(s.microsoftAccessToken));

  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = [categoryFilter, priorityFilter, statusFilter].filter((f) => f !== 'all').length;
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt'>('dueDate');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>(TaskCategory.PROGRAMMING);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [dueDate, setDueDate] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [recurringPattern, setRecurringPattern] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  // Dictation fills the form, so "math homework friday high priority" needs no more typing.
  const speech = useSpeechInput((transcript) => {
    const spoken = parseQuickTask(transcript);
    setTitle((prev) => (prev ? `${prev} ${spoken.title}` : spoken.title));
    if (spoken.priority) setPriority(spoken.priority);
    if (spoken.dueDate) setDueDate(spoken.dueDate);
    if (spoken.recurringPattern) {
      setRecurring(true);
      setRecurringPattern(spoken.recurringPattern);
    }

    const words = transcript.toLowerCase();
    if (/\b(programming|coding)\b/.test(words)) setCategory(TaskCategory.PROGRAMMING);
    else if (/security\b/.test(words)) setCategory(TaskCategory.CYBERSECURITY);
    else if (/\b(maths?|logic)\b/.test(words)) setCategory(TaskCategory.UNIVERSITY);
    else if (/\b(study|read)\b/.test(words)) setCategory(TaskCategory.STUDY);
  });

  // Reset form
  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategory(TaskCategory.PROGRAMMING);
    setPriority(TaskPriority.MEDIUM);
    setDueDate('');
    setRecurring(false);
    setRecurringPattern('weekly');
    setEditingTask(null);
  };

  const handleOpenAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };
  useCreateRequest(handleOpenAddModal);

  const handleOpenEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setCategory(task.category);
    setPriority(task.priority);
    setDueDate(task.dueDate || '');
    setRecurring(task.recurring);
    setRecurringPattern(task.recurringPattern || 'weekly');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const taskData = {
      title,
      description,
      status: editingTask ? editingTask.status : TaskStatus.TODO,
      priority,
      category,
      dueDate: dueDate || undefined,
      recurring,
      recurringPattern: recurring ? recurringPattern : undefined,
    };

    try {
      if (editingTask) {
        await updateTask(editingTask.id, taskData);
      } else {
        await addTask(taskData);
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err: any) {
      console.error('Could not save the task:', err);
      showProblem('The task was not saved. Try again.');
    }
  };

  // Drag and Drop
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, status: TaskStatus) => {
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      try {
        if (status === TaskStatus.COMPLETED) {
          await completeTask(taskId);
        } else {
          await updateTask(taskId, { status });
        }
      } catch (err: any) {
        console.error('Could not move the task:', err);
        showProblem('The task was not moved. Try again.');
      }
    }
  };

  const handleCompleteTask = async (id: string) => {
    try {
      await completeTask(id);
    } catch (err: any) {
      console.error('Could not mark the task done:', err);
      showProblem('The task was not marked done. Try again.');
    }
  };

  const toggleDone = async (task: Task) => {
    if (task.status !== TaskStatus.COMPLETED) return handleCompleteTask(task.id);
    try {
      await updateTask(task.id, { status: TaskStatus.TODO });
    } catch (err) {
      console.error('Could not reopen the task:', err);
      showProblem('The task was not changed. Try again.');
    }
  };

  const handleDeleteTask = (task: Task) =>
    deleteWithUndo({
      collection: 'tasks',
      item: task,
      name: task.title,
      remove: deleteTask,
      reload: useTaskStore.getState().loadTasks,
    });

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
  };

  // Filter & Sort logic
  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        const matchesSearch = t.title.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = categoryFilter === 'all' || t.category === categoryFilter;
        const matchesPriority = priorityFilter === 'all' || t.priority === priorityFilter;
        const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
        return matchesSearch && matchesCategory && matchesPriority && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'dueDate') {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (sortBy === 'priority') {
          const priorityWeight = { urgent: 4, high: 3, medium: 2, low: 1 };
          return priorityWeight[b.priority] - priorityWeight[a.priority];
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, search, categoryFilter, priorityFilter, statusFilter, sortBy]);

  // Kanban tasks
  const todoTasks = useMemo(() => filteredTasks.filter(t => t.status === TaskStatus.TODO), [filteredTasks]);
  const inProgressTasks = useMemo(() => filteredTasks.filter(t => t.status === TaskStatus.IN_PROGRESS), [filteredTasks]);
  const completedTasks = useMemo(() => filteredTasks.filter(t => t.status === TaskStatus.COMPLETED), [filteredTasks]);

  // Two columns on a wide screen: what is due on the left, the rest on the right.
  const today = toLocalDateKey(new Date())!;
  const byDate = sortBy === 'dueDate';
  const groups = GROUPS.map((g) => ({ ...g, tasks: filteredTasks.filter((t) => groupOf(t, today) === g.name) })).filter((g) => g.tasks.length > 0);
  const columns = [groups.filter((g) => g.name === 'Overdue' || g.name === 'Today'), groups.filter((g) => g.name !== 'Overdue' && g.name !== 'Today')].filter((c) => c.length > 0);
  const openCount = tasks.filter((t) => t.status !== TaskStatus.COMPLETED).length;
  const lateCount = tasks.filter((t) => groupOf(t, today) === 'Overdue').length;

  const row = (task: Task) => {
    const done = task.status === TaskStatus.COMPLETED;
    const due = dueLabel(task);
    const urgent = task.priority === TaskPriority.URGENT;
    return (
      <li key={task.id} data-tone={categoryTone(task.category)} className="group">
        <SwipeRow name={task.title} onDelete={() => handleDeleteTask(task)} className="flex items-start gap-0.5 py-0.5">
        <button
          type="button"
          onClick={() => void toggleDone(task)}
          aria-pressed={done}
          aria-label={`Mark "${task.title}" ${done ? 'not done' : 'done'}`}
          className="size-11 shrink-0 flex items-center justify-center cursor-pointer"
        >
          <span className={`task-tick ${done ? 'is-done' : ''}`}>{done && <Check size={13} strokeWidth={3} />}</span>
        </button>
        <div className="flex-1 min-w-0 py-2.5">
          <p className={`text-[14.5px] font-medium break-words ${done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{task.title}</p>
          {task.description && <p className="text-[13px] text-muted-foreground mt-0.5 break-words line-clamp-2">{task.description}</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted-foreground mt-1">
            <span className="inline-flex items-center gap-1.5"><span className="tone-dot" />{task.category}</span>
            {due && <span style={due.late ? { color: 'var(--coral-ink)', fontWeight: 550 } : undefined}>{due.text}</span>}
            {(urgent || task.priority === TaskPriority.HIGH) && !done && <span className="tone-pill" data-tone={urgent ? 'coral' : 'sun'}>{urgent ? 'Urgent' : 'High priority'}</span>}
            {task.recurring && <span>Repeats {task.recurringPattern}</span>}
            {task.notionId && <span>Notion</span>}
            {task.todoId && <span>Microsoft To Do</span>}
          </p>
        </div>
        <div className="flex shrink-0">
          <button type="button" onClick={() => handleOpenEditModal(task)} className="btn btn-ghost btn-icon" aria-label={`Edit ${task.title}`}><Pencil size={15} /></button>
          <button type="button" onClick={() => void handleDeleteTask(task)} className="btn btn-ghost btn-icon" aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>
        </div>
        </SwipeRow>
      </li>
    );
  };

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Tasks" subtitle={openCount === 0 ? 'Nothing is open.' : `${openCount} open${lateCount ? `, ${lateCount} overdue` : ''}`}>
        <button type="button" onClick={openIntegrationsModal} className="btn btn-secondary" title="Notion and Microsoft To Do"><Plug size={15} /> Connect apps</button>
        {notionReady && <NotionSyncButton onSync={syncFromNotion} />}
        {microsoftReady && <MicrosoftTodoSyncButton onSync={syncFromMicrosoftTodo} />}
        <button type="button" onClick={handleOpenAddModal} className="btn btn-primary"><Plus size={16} /> New task</button>
      </PageBanner>

      <UnsavedTasksNotice />

      <div className="tendly-card p-4">
        <QuickTaskInput
          onAdd={async (quick) => {
            await addTask(toTaskData(quick));
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 md:min-w-[200px] md:max-w-[300px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input type="text" placeholder="Search tasks" aria-label="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} className="input" style={{ paddingLeft: 38 }} />
        </div>
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} className="btn btn-secondary md:hidden!">
          Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}
        </button>

        <div className={`${filtersOpen ? 'grid grid-cols-2 w-full' : 'hidden'} gap-2.5 md:flex md:w-auto`}>
          <select aria-label="Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input md:min-w-[164px]!" style={{ minWidth: 0 }}>
            <option value="all">All categories</option>
            {Object.values(TaskCategory).map((cat) => (
              <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
            ))}
          </select>
          <select aria-label="Priority" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input" style={{ minWidth: 0 }}>
            <option value="all">All priorities</option>
            {Object.values(TaskPriority).map((p) => (
              <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
            ))}
          </select>
          {viewMode === 'list' && (
            <select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input" style={{ minWidth: 0 }}>
              <option value="all">All statuses</option>
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </select>
          )}
          <select aria-label="Sort by" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="input" style={{ minWidth: 0 }}>
            <option value="dueDate">Due date</option>
            <option value="priority">Priority</option>
            <option value="createdAt">Date created</option>
          </select>
        </div>

        <div className="md:ml-auto">
          <PillTabs<'list' | 'kanban'>
            activeId={viewMode}
            onChange={setViewMode}
            tabs={[
              { id: 'list', label: 'List', count: filteredTasks.length },
              { id: 'kanban', label: 'Board' },
            ]}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {viewMode === 'list' ? (
          <motion.div key="list" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            {filteredTasks.length === 0 ? (
              <div className="tendly-card px-5 py-12 text-center">
                {tasks.length === 0 ? (
                  <>
                    <p className="card-title">No tasks yet</p>
                    <p className="card-sub">Write the first one in the box above.</p>
                  </>
                ) : (
                  <>
                    <p className="card-title">No tasks match these filters</p>
                    <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm mt-4">Show all tasks</button>
                  </>
                )}
              </div>
            ) : byDate ? (
              <div className={`grid gap-5 items-start max-md:gap-3.5 ${columns.length > 1 ? 'xl:grid-cols-2' : ''}`}>
                {columns.map((column) => (
                  <div key={column[0].name} className="flex flex-col gap-5 min-w-0 max-md:gap-3.5">
                    {column.map((g) => (
                      <section key={g.name} aria-label={g.name} className="tendly-card pt-5 pb-3 px-3" data-tone={g.tone}>
                        <div className="px-2 pb-2.5"><CardHead icon={g.icon} title={g.name} subtitle={`${g.tasks.length} ${g.tasks.length === 1 ? 'task' : 'tasks'}`} /></div>
                        <ul className="comes-in">{g.tasks.map(row)}</ul>
                      </section>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="tendly-card p-3"><ul className="comes-in">{filteredTasks.map(row)}</ul></div>
            )}
          </motion.div>
        ) : (
          <motion.div key="kanban" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid gap-5 md:grid-cols-3 items-start">
            {[
              { status: TaskStatus.TODO, title: 'To do', tasks: todoTasks, tone: 'brand' },
              { status: TaskStatus.IN_PROGRESS, title: 'In progress', tasks: inProgressTasks, tone: 'sun' },
              { status: TaskStatus.COMPLETED, title: 'Done', tasks: completedTasks, tone: 'green' },
            ].map((col) => (
              <section
                key={col.status}
                aria-label={col.title}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, col.status)}
                className="flex flex-col gap-3 p-3 rounded-[22px] md:min-h-[440px]"
                style={{ background: `var(--${col.tone}-soft)` }}
                data-tone={col.tone}
              >
                <div className="flex items-center gap-2.5 px-2 pt-1.5">
                  <span className="tone-dot" />
                  <h2 className="flex-1 text-[15px] font-semibold text-foreground">{col.title}</h2>
                  <span className="text-[13px] tabular-nums" style={{ color: 'var(--tone-ink)' }}>{col.tasks.length}</span>
                </div>
                <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[640px]">
                  {col.tasks.length === 0 ? (
                    <p className="py-10 text-center text-[13px] text-muted-foreground">Drag a task here</p>
                  ) : (
                    col.tasks.map((task) => {
                      const done = task.status === TaskStatus.COMPLETED;
                      return (
                        <motion.div
                          layout
                          key={task.id}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          draggable={!done}
                          onDragStart={(e) => handleDragStart(e as unknown as React.DragEvent, task.id)}
                          data-tone={categoryTone(task.category)}
                          className={`p-3.5 rounded-[16px] flex flex-col gap-2 ${done ? '' : 'cursor-grab active:cursor-grabbing'}`}
                          style={{ background: 'var(--card)', boxShadow: 'var(--shadow-card)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-[14px] font-medium leading-snug break-words min-w-0 ${done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{task.title}</p>
                            {!done && (
                              <button type="button" onClick={() => handleCompleteTask(task.id)} aria-label={`Mark "${task.title}" done`} className="size-11 -mt-3 -mr-3 shrink-0 flex items-center justify-center cursor-pointer">
                                <span className="task-tick" />
                              </button>
                            )}
                          </div>
                          {task.description && <p className="text-[12.5px] text-muted-foreground line-clamp-2">{task.description}</p>}
                          <div className="flex items-center gap-1.5">
                            <span className="tone-pill">{task.category}</span>
                            <span className="text-[12.5px] text-muted-foreground truncate">{dueLabel(task)?.text ?? 'No date'}</span>
                            <span className="ml-auto flex -mr-2">
                              <button type="button" onClick={() => handleOpenEditModal(task)} className="btn btn-ghost btn-icon" aria-label={`Edit ${task.title}`}><Pencil size={14} /></button>
                              <button type="button" onClick={() => void handleDeleteTask(task)} className="btn btn-ghost btn-icon" aria-label={`Delete ${task.title}`}><Trash2 size={14} /></button>
                            </span>
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              </section>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTask ? 'Edit task' : 'New task'}
        footer={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="task-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="task-form" onSubmit={handleSave} className="flex flex-col gap-4">
          <Field
            label="Title"
            htmlFor="task-title"
            action={
              speech.supported && (
                <button type="button" onClick={speech.toggle} className="btn btn-ghost btn-sm" title="Say the task, with its date and priority">
                  {speech.listening ? <><MicOff size={13} /> Listening</> : <><Mic size={13} /> Speak</>}
                </button>
              )
            }
          >
            <input id="task-title" type="text" required placeholder="What needs doing?" value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
            {speech.error && <p role="alert" className="text-[12.5px] mt-1.5" style={{ color: 'var(--coral-ink)' }}>{speech.error}</p>}
          </Field>
          <Field label="Description" htmlFor="task-description">
            <textarea id="task-description" placeholder="Optional" value={description} onChange={(e) => setDescription(e.target.value)} className="input" rows={3} />
          </Field>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="Category" htmlFor="task-category">
              <select id="task-category" value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)} className="input">
                {Object.values(TaskCategory).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </Field>
            <Field label="Priority" htmlFor="task-priority">
              <select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className="input">
                {Object.values(TaskPriority).map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
              </select>
            </Field>
            <Field label="Due date" htmlFor="task-due">
              <input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input" />
            </Field>
            <label className="flex items-center gap-2.5 self-end min-h-11 text-[14px] text-foreground cursor-pointer">
              <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} className="size-[18px] cursor-pointer" />
              Repeats
            </label>
          </div>
          {recurring && (
            <Field label="How often" htmlFor="task-pattern">
              <select id="task-pattern" value={recurringPattern} onChange={(e) => setRecurringPattern(e.target.value as typeof recurringPattern)} className="input">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
          )}
        </form>
      </Modal>
    </div>
  );
}
