import React, { useState, useMemo } from 'react';
import { useTaskStore } from '../stores/taskStore';
import { TaskStatus, TaskPriority, TaskCategory, type Task } from '../types';
import { Plus, Search, Calendar, Trash2, Edit3, Check, X, Mic, MicOff, Plug } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { addDays, format } from 'date-fns';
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
          : format(new Date(task.dueDate!), key.slice(0, 4) === today.slice(0, 4) ? 'd MMM' : 'd MMM yyyy');
  return { text, late: key < today && task.status !== TaskStatus.COMPLETED };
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

  const getPriorityColor = (p: TaskPriority) => {
    switch (p) {
      case TaskPriority.URGENT: return 'rose';
      case TaskPriority.HIGH: return 'amber';
      case TaskPriority.MEDIUM: return 'accent';
      case TaskPriority.LOW: return 'emerald';
      default: return 'accent';
    }
  };

  return (
    <>
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Header bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, marginBottom: 4, letterSpacing: '-0.03em', color: 'var(--color-text-primary)' }}>Tasks</h1>
            <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)' }}>Everything you need to do, in one place.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={openIntegrationsModal}
              className="btn btn-secondary"
              style={{ gap: 6 }}
              title="Notion and Microsoft To Do"
            >
              <Plug size={15} /> Connect apps
            </button>
            {notionReady && <NotionSyncButton onSync={syncFromNotion} />}
            {microsoftReady && <MicrosoftTodoSyncButton onSync={syncFromMicrosoftTodo} />}
            {/* A phone has this in the top bar already. */}
            <button onClick={handleOpenAddModal} className="btn btn-primary max-md:hidden!" style={{ gap: '6px' }}>
              <Plus size={16} /> New task
            </button>
          </div>
        </div>

      <UnsavedTasksNotice />

      <div className="tendly-card" style={{ padding: 16 }}>
        <QuickTaskInput
          onAdd={async (quick) => {
            await addTask(toTaskData(quick));
          }}
        />
      </div>

      {/* Filter and View toolbar */}
      <div className="tendly-card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
        
        {/* Filters */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', flexGrow: 1 }}>
          <div className="relative flex-1 md:min-w-[200px] md:max-w-[300px]">
            <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              placeholder="Search tasks"
              aria-label="Search tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input"
              style={{ paddingLeft: 36 }}
            />
          </div>
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="btn btn-secondary md:hidden!"
          >
            Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}
          </button>

          <div className={`${filtersOpen ? 'grid grid-cols-2 w-full' : 'hidden'} gap-2.5 md:flex md:w-auto`}>
          <select
            aria-label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input"
            style={{ minWidth: 0 }}
          >
            <option value="all">All categories</option>
            {Object.values(TaskCategory).map((cat) => (
              <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
            ))}
          </select>

          <select
            aria-label="Priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="input"
            style={{ minWidth: 0 }}
          >
            <option value="all">All priorities</option>
            {Object.values(TaskPriority).map((p) => (
              <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
            ))}
          </select>

          {viewMode === 'list' && (
            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input"
              style={{ minWidth: 0 }}
            >
              <option value="all">All statuses</option>
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </select>
          )}

          <select
            aria-label="Sort by"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="input"
            style={{ minWidth: 0 }}
          >
            <option value="dueDate">Due date</option>
            <option value="priority">Priority</option>
            <option value="createdAt">Date created</option>
          </select>
          </div>
        </div>

        {/* View toggles with gliding PillTabs */}
        <PillTabs<'list' | 'kanban'>
          activeId={viewMode}
          onChange={setViewMode}
          tabs={[
            { id: 'list', label: 'List', count: filteredTasks.length },
            { id: 'kanban', label: 'Board' },
          ]}
        />

      </div>

      {/* Main View Area */}
      <AnimatePresence mode="wait">
        {viewMode === 'list' ? (
          /* List View */
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="tendly-card"
            style={{ padding: '8px', display: 'flex', flexDirection: 'column' }}
          >
            {filteredTasks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-muted)' }}>
                {tasks.length === 0 ? (
                  <p style={{ fontSize: 14 }}>No tasks yet. Add your first one above.</p>
                ) : (
                  <>
                    <p style={{ fontSize: 14 }}>No tasks match these filters.</p>
                    <button onClick={clearFilters} className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>
                      Show all tasks
                    </button>
                  </>
                )}
              </div>
            ) : (
              <ul>
                {filteredTasks.map((task) => {
                  const done = task.status === TaskStatus.COMPLETED;
                  const due = dueLabel(task);
                  return (
                    <li key={task.id} className="flex items-start gap-1 border-t border-border first:border-t-0 py-1.5">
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
                        <p className="text-[12px] text-muted-foreground mt-1">
                          {due && <span className={due.late ? 'text-destructive font-medium' : ''}>{due.text} · </span>}
                          {task.category}
                          {(task.priority === TaskPriority.URGENT || task.priority === TaskPriority.HIGH) && (
                            <span className="text-foreground font-medium"> · {task.priority === TaskPriority.URGENT ? 'Urgent' : 'High priority'}</span>
                          )}
                          {task.recurring && ` · Repeats ${task.recurringPattern}`}
                          {task.notionId && ' · Notion'}
                          {task.todoId && ' · Microsoft To Do'}
                        </p>
                      </div>
                      <div className="flex shrink-0">
                        <button onClick={() => handleOpenEditModal(task)} className="btn btn-ghost btn-icon" aria-label={`Edit ${task.title}`}>
                          <Edit3 size={15} />
                        </button>
                        <button onClick={() => void handleDeleteTask(task)} className="btn btn-ghost btn-icon" aria-label={`Delete ${task.title}`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        ) : (
          /* Kanban Board */
          <motion.div
            key="kanban"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', minHeight: 500 }}
          >
            {/* Columns */}
            {[
              { status: TaskStatus.TODO, title: 'To Do', tasks: todoTasks, color: 'var(--color-accent)' },
              { status: TaskStatus.IN_PROGRESS, title: 'In Progress', tasks: inProgressTasks, color: 'var(--color-cyan)' },
              { status: TaskStatus.COMPLETED, title: 'Completed', tasks: completedTasks, color: 'var(--color-emerald)' },
            ].map((col) => (
              <div
                key={col.status}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, col.status)}
                className="tendly-card"
                style={{
                  padding: '16px',
                  background: 'var(--color-bg-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  minHeight: 450,
                  borderTop: `4px solid ${col.color}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.color }} />
                    {col.title}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)', background: 'var(--color-bg-tertiary)', padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>
                    {col.tasks.length}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', flexGrow: 1, maxHeight: 600, paddingRight: 2 }}>
                  {col.tasks.length === 0 ? (
                    <div style={{ border: '2px dashed var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '30px 16px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13 }}>
                      Nothing here
                    </div>
                  ) : (
                    col.tasks.map((task) => (
                      <motion.div
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        key={task.id}
                        draggable={task.status !== TaskStatus.COMPLETED}
                        onDragStart={(e) => handleDragStart(e as unknown as React.DragEvent, task.id)}
                        className="tendly-card"
                        style={{
                          padding: '14px',
                          background: 'var(--color-bg-tertiary)',
                          cursor: task.status === TaskStatus.COMPLETED ? 'default' : 'grab',
                          opacity: task.status === TaskStatus.COMPLETED ? 0.75 : 1,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8, gap: '10px' }}>
                          <div style={{
                            fontSize: 13,
                            fontWeight: 600,
                            textDecoration: task.status === TaskStatus.COMPLETED ? 'line-through' : 'none',
                            color: 'var(--color-text-primary)'
                          }}>
                            {task.title}
                          </div>
                          {task.status !== TaskStatus.COMPLETED && (
                            <button
                              onClick={() => handleCompleteTask(task.id)}
                              aria-label={`Mark "${task.title}" done`}
                              className="size-11 -mt-3 -mr-3 shrink-0 flex items-center justify-center cursor-pointer"
                            >
                              <span className="task-tick" />
                            </button>
                          )}
                        </div>

                        {task.description && (
                          <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginBottom: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {task.description}
                          </div>
                        )}

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: 10 }}>
                          <span className="badge badge-accent" style={{ fontSize: 11 }}>
                            {task.category}
                          </span>
                          <span className={`badge badge-${getPriorityColor(task.priority)}`} style={{ fontSize: 11, textTransform: 'capitalize' }}>
                            {task.priority}
                          </span>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--color-border)', paddingTop: 8, marginTop: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: 11, color: 'var(--color-text-muted)' }}>
                            <Calendar size={12} />
                            {dueLabel(task)?.text ?? 'No date'}
                          </div>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button onClick={() => handleOpenEditModal(task)} className="btn btn-ghost btn-icon" aria-label={`Edit ${task.title}`}>
                              <Edit3 size={14} />
                            </button>
                            <button onClick={() => void handleDeleteTask(task)} className="btn btn-ghost btn-icon" aria-label={`Delete ${task.title}`}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Task Modal */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>{editingTask ? 'Edit task' : 'New task'}</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close" className="btn btn-ghost btn-icon"><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                
                <div>
                  <label htmlFor="tasks-page-field-1" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                    Title
                    {speech.supported && <button
                      type="button"
                      onClick={speech.toggle}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: speech.listening ? 'var(--color-rose)' : 'var(--color-text-muted)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: 0
                      }}
                      title="Say the task, with its date and priority"
                    >
                      {speech.listening ? (
                        <>
                          <MicOff size={12} className="animate-pulse" />
                          <span style={{ color: 'var(--color-rose)' }}>Listening...</span>
                        </>
                      ) : (
                        <>
                          <Mic size={12} />
                          <span>Speak</span>
                        </>
                      )}
                    </button>}
                  </label>
                  <input id="tasks-page-field-1"
                    type="text"
                    required
                    placeholder="What needs doing?"
                    aria-label="Title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="input"
                  />
                  {speech.error && (
                    <p role="alert" style={{ fontSize: 12, color: 'var(--color-rose)', marginTop: 6 }}>{speech.error}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="tasks-page-field-2" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Description</label>
                  <textarea id="tasks-page-field-2"
                    placeholder="Optional"
                    aria-label="Description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="input"
                    rows={3}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <label htmlFor="tasks-page-field-3" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Category</label>
                    <select id="tasks-page-field-3"
                      aria-label="Category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as TaskCategory)}
                      className="input"
                    >
                      {Object.values(TaskCategory).map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tasks-page-field-4" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Priority</label>
                    <select id="tasks-page-field-4"
                      aria-label="Priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TaskPriority)}
                      className="input"
                    >
                      {Object.values(TaskPriority).map((p) => (
                        <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <label htmlFor="tasks-page-field-5" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Due date</label>
                    <input id="tasks-page-field-5"
                      type="date"
                      aria-label="Due date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer', marginTop: 16 }}>
                      <input
                        type="checkbox"
                        checked={recurring}
                        onChange={(e) => setRecurring(e.target.checked)}
                        style={{ width: 16, height: 16, cursor: 'pointer' }}
                      />
                      Repeats
                    </label>
                  </div>
                </div>

                {recurring && (
                  <div className="animate-fade-in" style={{ background: 'var(--color-bg-tertiary)', padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <label htmlFor="tasks-page-field-6" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>How often</label>
                    <select id="tasks-page-field-6"
                      aria-label="Repeats"
                      value={recurringPattern}
                      onChange={(e) => setRecurringPattern(e.target.value as any)}
                      className="input"
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                )}

              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
