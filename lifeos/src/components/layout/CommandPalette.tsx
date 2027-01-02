// ============================================
// LifeOS — Search, open a page or add something from one box (Ctrl+K)
// ============================================

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Timer,
  CheckSquare,
  Sun,
  Moon,
  RefreshCw,
  FolderKanban,
  FileText,
  Calendar,
  DollarSign,
  Plus,
  Mic,
  MicOff,
  X,
} from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { useNotionReady } from '../../stores/notionConnectionStore';
import { useTaskStore } from '../../stores/taskStore';
import { useHabitStore } from '../../stores/habitStore';
import { useNoteStore } from '../../stores/noteStore';
import { useProjectStore } from '../../stores/projectStore';
import { useSpeechInput } from '../../hooks/useSpeechInput';
import { CREATE_REQUEST } from '../../hooks/useCreateRequest';
import { captureOptions, captureTitle, describeCapture, type Capture } from '../../services/quickCapture';
import { saveCapture } from '../../services/saveCapture';
import { navGroups, type NavItem, type Tone } from './navConfig';

const CAPTURE_ICONS = { task: CheckSquare, event: Calendar, transaction: DollarSign, note: FileText };

const CAPTURE_TONES: Record<Capture['kind'], Tone> = { task: 'brand', event: 'coral', transaction: 'green', note: 'sun' };

const EXAMPLES = ['Call mom tomorrow 5pm', 'Spent 25 on lunch', 'Water plants every day', 'Note: gift ideas'];

/** Single-key shortcuts that work outside text fields (see useKeyboardShortcuts). */
const PAGE_KEYS: Record<string, string> = { '/': 'D', '/tasks': 'T', '/notes': 'N', '/journal': 'J', '/settings': 'S' };

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  category: 'Add' | 'Do' | 'Open' | 'Tasks' | 'Notes' | 'Projects';
  icon: NavItem['icon'];
  tone: Tone;
  action: () => void;
  shortcut?: string;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saving = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const theme = useSettingsStore((s) => s.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const openIntegrationsModal = useSettingsStore((s) => s.openIntegrationsModal);
  const syncFromNotion = useTaskStore((s) => s.syncFromNotion);
  const syncFromMicrosoftTodo = useTaskStore((s) => s.syncFromMicrosoftTodo);
  const notionReady = useNotionReady();
  const microsoftAccessToken = useSettingsStore((s) => s.microsoftAccessToken);

  const tasks = useTaskStore((s) => s.tasks);
  const habits = useHabitStore((s) => s.habits);
  const notes = useNoteStore((s) => s.notes);
  const projects = useProjectStore((s) => s.projects);

  const editQuery = (text: string) => {
    setQuery(text);
    setSelectedIndex(0);
    setSaveError(null);
  };
  const speech = useSpeechInput(editQuery);
  const stopListening = speech.stop;

  // Focus input when opened
  useEffect(() => {
    if (!isOpen) {
      stopListening();
      return;
    }
    setQuery('');
    setSelectedIndex(0);
    setSaveError(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [isOpen, stopListening]);

  // Stays open with the text intact until the item is really saved.
  const capture = useCallback(
    async (item: Capture) => {
      if (saving.current) return;
      saving.current = true;
      try {
        await saveCapture(item);
        onClose();
      } catch (error) {
        console.error('Quick capture failed:', error);
        setSaveError('Could not save that. Check your connection and try again.');
      } finally {
        saving.current = false;
      }
    },
    [onClose]
  );

  // Global actions and navigation items
  const baseCommands = useMemo<CommandItem[]>(() => {
    const pageDetails: Record<string, string> = {
      '/': 'Today at a glance',
      '/tasks': `${tasks.filter((t) => t.status !== 'completed').length} open`,
      '/habits': `${habits.filter((h) => !h.archived).length} habits`,
      '/focus': 'Set a timer',
      '/projects': `${projects.filter((p) => p.status === 'active').length} active`,
      '/notes': `${notes.length} notes`,
      '/calendar': 'Events and due dates',
      '/prayers': 'Times, and what you prayed',
      '/goals': 'What you are working towards',
      '/journal': 'How your days went',
      '/review': 'Look back and plan the week ahead',
      '/finance': 'Money in and out',
      '/detox': 'Screen time and habits to avoid',
      '/analytics': 'Your numbers over time',
      '/settings': 'Sync, reminders, apps and backups',
    };
    return [
      // Quick Actions
      {
        id: 'action-focus',
        title: 'Start focusing',
        subtitle: 'Open the timer',
        category: 'Do',
        tone: 'violet',
        icon: Timer,
        action: () => {
          navigate('/focus');
          onClose();
        },
      },
      {
        id: 'action-new-task',
        title: 'New task',
        subtitle: 'With a date, category and priority',
        category: 'Do',
        tone: 'brand',
        icon: Plus,
        action: () => {
          navigate('/tasks', CREATE_REQUEST);
          onClose();
        },
      },
      {
        id: 'action-sync',
        title: 'Sync Notion and Microsoft To Do',
        subtitle: (notionReady || microsoftAccessToken) ? 'Bring in what is new' : 'Not connected yet',
        category: 'Do',
        tone: 'sky',
        icon: RefreshCw,
        action: () => {
          if (!notionReady && !microsoftAccessToken) {
            openIntegrationsModal();
          } else {
            if (notionReady) syncFromNotion();
            if (microsoftAccessToken) syncFromMicrosoftTodo();
          }
          onClose();
        },
      },
      {
        id: 'action-theme',
        title: theme === 'dark' ? 'Use the light theme' : 'Use the dark theme',
        category: 'Do',
        tone: 'sun',
        icon: theme === 'dark' ? Sun : Moon,
        action: () => {
          toggleTheme();
          onClose();
        },
      },

      // Navigation
      ...navGroups.flatMap((group) =>
        group.items.map((item): CommandItem => ({
          id: `nav-${item.path}`,
          title: item.label,
          subtitle: pageDetails[item.path],
          category: 'Open',
          tone: item.tone,
          icon: item.icon,
          action: () => {
            navigate(item.path);
            onClose();
          },
          shortcut: PAGE_KEYS[item.path],
        }))
      ),
    ];
  }, [navigate, onClose, theme, toggleTheme, notionReady, microsoftAccessToken, openIntegrationsModal, syncFromNotion, syncFromMicrosoftTodo, tasks, habits, projects, notes]);

  // Live item searches (tasks, notes, projects)
  const dynamicCommands = useMemo<CommandItem[]>(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();

    const matchedTasks: CommandItem[] = tasks
      .filter((t) => t.title.toLowerCase().includes(q))
      .slice(0, 3)
      .map((t) => ({
        id: `task-${t.id}`,
        title: t.title,
        subtitle: t.status === 'completed' ? 'Done' : `${t.priority[0].toUpperCase()}${t.priority.slice(1)} priority`,
        category: 'Tasks',
        tone: 'brand',
        icon: CheckSquare,
        action: () => {
          navigate('/tasks');
          onClose();
        },
      }));

    const matchedNotes: CommandItem[] = notes
      .filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .slice(0, 3)
      .map((n) => ({
        id: `note-${n.id}`,
        title: n.title,
        subtitle: `Changed ${new Date(n.updatedAt).toLocaleDateString()}`,
        category: 'Notes',
        tone: 'sun',
        icon: FileText,
        action: () => {
          useNoteStore.getState().setActiveNote(n.id);
          navigate('/notes');
          onClose();
        },
      }));

    const matchedProjects: CommandItem[] = projects
      .filter((p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
      .slice(0, 3)
      .map((p) => ({
        id: `project-${p.id}`,
        title: p.title,
        subtitle: `${p.progress}% done`,
        category: 'Projects',
        tone: 'sky',
        icon: FolderKanban,
        action: () => {
          navigate('/projects');
          onClose();
        },
      }));

    return [...matchedTasks, ...matchedNotes, ...matchedProjects];
  }, [query, tasks, notes, projects, navigate, onClose]);

  // Combined filtered results
  const filteredCommands = useMemo(() => {
    if (!query.trim()) return baseCommands;
    const q = query.toLowerCase();
    const matchedBase = baseCommands.filter(
      (c) => c.title.toLowerCase().includes(q) || (c.subtitle && c.subtitle.toLowerCase().includes(q))
    );
    // "settings" should open Settings, "call mom tomorrow" should be added, so
    // adding comes first only when the text reads like a new item.
    const { options, explicit } = captureOptions(query);
    const adds = options.map((item): CommandItem => ({
      id: `add-${item.kind}`,
      title: captureTitle(item),
      subtitle: describeCapture(item),
      category: 'Add',
      tone: CAPTURE_TONES[item.kind],
      icon: CAPTURE_ICONS[item.kind],
      action: () => void capture(item),
    }));
    return explicit ? [...adds, ...dynamicCommands, ...matchedBase] : [...dynamicCommands, ...matchedBase, ...adds];
  }, [query, baseCommands, dynamicCommands, capture]);

  // Group by category
  const groupedCommands = useMemo(() => {
    const groups: Record<string, CommandItem[]> = {};
    filteredCommands.forEach((cmd) => {
      if (!groups[cmd.category]) groups[cmd.category] = [];
      groups[cmd.category].push(cmd);
    });
    return groups;
  }, [filteredCommands]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
      } else if (e.key === 'Enter') {
        // Buttons in the panel handle Enter themselves.
        if (e.isComposing || (e.target as HTMLElement).tagName === 'BUTTON') return;
        e.preventDefault();
        if (e.repeat) return;
        const selected = filteredCommands[selectedIndex];
        if (selected) {
          selected.action();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, onClose]);

  // Auto-scroll selected item into view
  useEffect(() => {
    const selectedEl = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1200] flex items-start justify-center p-3 pt-[calc(12px+env(safe-area-inset-top,0px))] sm:p-6 md:pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0"
            style={{ background: 'var(--color-overlay-backdrop)' }}
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -12 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[620px] overflow-hidden rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Search and quick add"
            style={{ background: 'var(--card)', boxShadow: 'var(--shadow-pop)' }}
          >
            <div className="flex items-center gap-3 h-[66px] pl-6 pr-4" style={{ borderBottom: '1px solid var(--line)' }}>
              <Search size={20} className="text-muted-foreground shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => editQuery(e.target.value)}
                placeholder={speech.listening ? 'Listening' : 'Search, or add something new'}
                aria-label="Search, or add something new"
                className="flex-1 min-w-0 bg-transparent text-[17px] text-foreground placeholder:text-muted-foreground outline-none!"
              />
              {speech.supported && (
                <button type="button" onClick={speech.toggle} aria-label={speech.listening ? 'Stop voice input' : 'Add by voice'} title={speech.listening ? 'Stop' : 'Say it instead'} className="btn btn-ghost btn-icon shrink-0" style={speech.listening ? { color: 'var(--coral-ink)' } : undefined}>
                  {speech.listening ? <MicOff size={18} className="animate-pulse" /> : <Mic size={18} />}
                </button>
              )}
              <button type="button" onClick={onClose} aria-label="Close" className="btn btn-ghost btn-icon shrink-0"><X size={18} /></button>
            </div>

            {(saveError || speech.error) && <p role="alert" className="px-6 pt-4 text-[13.5px]" style={{ color: 'var(--coral-ink)' }}>{saveError || speech.error}</p>}

            {!query.trim() && (
              <div className="flex flex-wrap gap-2 px-6 pt-4">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      editQuery(example);
                      inputRef.current?.focus();
                    }}
                    className="btn btn-secondary btn-sm"
                  >
                    {example}
                  </button>
                ))}
              </div>
            )}

            <div ref={listRef} className="max-h-[min(440px,58dvh)] overflow-y-auto p-3 flex flex-col gap-3">
              {filteredCommands.length === 0 ? (
                <p className="py-12 text-center text-[14px] text-muted-foreground">Nothing found for "{query}".</p>
              ) : (
                Object.entries(groupedCommands).map(([category, items]) => (
                  <div key={category}>
                    <p className="px-3 py-1.5 text-[13px] text-muted-foreground">{category}</p>
                    {items.map((cmd) => {
                      const itemIndex = filteredCommands.findIndex((c) => c.id === cmd.id);
                      const Icon = cmd.icon;
                      return (
                        <div
                          key={cmd.id}
                          data-index={itemIndex}
                          data-tone={cmd.tone}
                          onClick={() => cmd.action()}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className="flex items-center gap-3 px-3 py-2 rounded-[16px] cursor-pointer"
                          style={itemIndex === selectedIndex ? { background: 'var(--sunken)' } : undefined}
                        >
                          <span className="tone-icon"><Icon size={18} /></span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-[14.5px] font-medium text-foreground truncate">{cmd.title}</span>
                            {cmd.subtitle && <span className="block text-[13px] text-muted-foreground truncate">{cmd.subtitle}</span>}
                          </span>
                          {cmd.shortcut && <kbd className="max-sm:hidden flex items-center justify-center size-7 rounded-[9px] text-[13px] font-sans text-muted-foreground" style={{ background: 'var(--track)' }} title={`Press ${cmd.shortcut} on any page`}>{cmd.shortcut}</kbd>}
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
