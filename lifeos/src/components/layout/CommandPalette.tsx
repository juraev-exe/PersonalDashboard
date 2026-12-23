// ============================================
// LifeOS — Executive Command Palette (Ctrl+K)
// Raycast / Linear inspired design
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
  ArrowRight,
  Plus,
  Mic,
  MicOff,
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
import { navGroups, type NavItem } from './navConfig';

const CAPTURE_ICONS = { task: CheckSquare, event: Calendar, transaction: DollarSign, note: FileText };

const EXAMPLES = ['Call mom tomorrow 5pm', 'Spent 25 on lunch', 'Water plants every day', 'Note: gift ideas'];

/** Single-key shortcuts that work outside text fields (see useKeyboardShortcuts). */
const PAGE_KEYS: Record<string, string> = { '/': 'D', '/tasks': 'T', '/notes': 'N', '/journal': 'J', '/settings': 'S' };

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  category: 'Add' | 'Actions' | 'Navigation' | 'Tasks' | 'Notes' | 'Projects';
  icon: NavItem['icon'];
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
      '/': 'Executive overview & widgets',
      '/tasks': `${tasks.filter((t) => t.status !== 'completed').length} pending tasks`,
      '/habits': `${habits.filter((h) => !h.archived).length} active daily habits`,
      '/focus': 'Pomodoro timer',
      '/projects': `${projects.filter((p) => p.status === 'active').length} active projects`,
      '/notes': `${notes.length} total notes`,
      '/calendar': 'Events and day planner',
      '/prayers': 'Times and tracking',
      '/goals': 'Targets and progress',
      '/journal': 'Daily entries and mood',
      '/review': 'Look back and plan the week ahead',
      '/finance': 'Cashflow and expenses',
      '/detox': 'Focus and screen hygiene',
      '/analytics': 'Trends across everything',
      '/settings': 'Preferences and data management',
    };
    return [
      // Quick Actions
      {
        id: 'action-focus',
        title: 'Start Deep Focus Session',
        subtitle: 'Launch 25-minute Pomodoro timer',
        category: 'Actions',
        icon: Timer,
        action: () => {
          navigate('/focus');
          onClose();
        },
      },
      {
        id: 'action-new-task',
        title: 'Create New Task',
        subtitle: 'Open the full task form',
        category: 'Actions',
        icon: Plus,
        action: () => {
          navigate('/tasks', CREATE_REQUEST);
          onClose();
        },
      },
      {
        id: 'action-sync',
        title: 'Sync Notion & Microsoft To Do',
        subtitle: (notionReady || microsoftAccessToken) ? 'Pull latest updates now' : 'Configure integration keys',
        category: 'Actions',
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
        title: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`,
        subtitle: 'Toggle interface theme',
        category: 'Actions',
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
          category: 'Navigation',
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
        subtitle: `Task · ${t.priority.toUpperCase()} · ${t.status}`,
        category: 'Tasks',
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
        subtitle: `Note · Updated ${new Date(n.updatedAt).toLocaleDateString()}`,
        category: 'Notes',
        icon: FileText,
        action: () => {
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
        subtitle: `Project · ${p.progress}% completed`,
        category: 'Projects',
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
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 md:p-20">
          {/* Backdrop blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md"
            onClick={onClose}
          />

          {/* Modal Content */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -12 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border shadow-2xl shadow-black/60"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Search and quick add"
            style={{
              background: 'var(--color-bg-secondary)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
          >
            {/* Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border/40">
              <Search size={18} className="text-muted-foreground shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => editQuery(e.target.value)}
                placeholder={speech.listening ? 'Listening...' : 'Search, or add something new'}
                aria-label="Search, or add something new"
                className="w-full bg-transparent text-sm sm:text-base text-foreground placeholder:text-muted-foreground/60 outline-none!"
              />
              {speech.supported && (
                <button
                  type="button"
                  onClick={speech.toggle}
                  aria-label={speech.listening ? 'Stop voice input' : 'Add by voice'}
                  title={speech.listening ? 'Stop' : 'Say it instead'}
                  className="btn btn-ghost btn-icon shrink-0"
                  style={{ width: 32, height: 32, color: speech.listening ? 'var(--color-rose)' : undefined }}
                >
                  {speech.listening ? <MicOff size={16} className="animate-pulse" /> : <Mic size={16} />}
                </button>
              )}
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[11px] font-mono rounded bg-foreground/5 text-muted-foreground border border-border/50">
                ESC
              </kbd>
            </div>

            {(saveError || speech.error) && (
              <p role="alert" className="px-4 pt-3 text-[12.5px]" style={{ color: 'var(--color-rose)' }}>
                {saveError || speech.error}
              </p>
            )}

            {!query.trim() && (
              <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3">
                <span className="text-[11.5px] text-muted-foreground mr-0.5">Try</span>
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      editQuery(example);
                      inputRef.current?.focus();
                    }}
                    className="px-2.5 py-1 rounded-full text-[11.5px] text-foreground/80 border border-border/60 hover:bg-foreground/5 cursor-pointer transition-colors"
                  >
                    {example}
                  </button>
                ))}
              </div>
            )}

            {/* Results List */}
            <div ref={listRef} className="max-h-[380px] overflow-y-auto p-2 space-y-3">
              {filteredCommands.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No matching commands or items found for "{query}"
                </div>
              ) : (
                Object.entries(groupedCommands).map(([category, items]) => (
                  <div key={category} className="space-y-1">
                    <div className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                      {category}
                    </div>
                    {items.map((cmd) => {
                      const itemIndex = filteredCommands.findIndex((c) => c.id === cmd.id);
                      const isSelected = itemIndex === selectedIndex;
                      const Icon = cmd.icon;

                      return (
                        <div
                          key={cmd.id}
                          data-index={itemIndex}
                          onClick={() => cmd.action()}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl cursor-pointer text-sm transition-colors ${
                            isSelected
                              ? 'bg-[var(--color-accent-soft)] text-foreground border border-border'
                              : 'text-foreground/90 hover:bg-foreground/5 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`p-1.5 rounded-lg shrink-0 ${
                                isSelected ? 'bg-primary text-primary-foreground' : 'bg-foreground/5 text-muted-foreground'
                              }`}
                            >
                              <Icon size={16} />
                            </div>
                            <div className="truncate">
                              <div className="font-medium text-[13.5px] truncate">{cmd.title}</div>
                              {cmd.subtitle && (
                                <div className="text-[11.5px] text-muted-foreground truncate">{cmd.subtitle}</div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {cmd.shortcut && (
                              <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-foreground/10 text-muted-foreground border border-border/50">
                                {cmd.shortcut}
                              </kbd>
                            )}
                            {isSelected && <ArrowRight size={13} className="text-muted-foreground" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer Toolbar */}
            <div className="flex items-center justify-between px-4 py-2 text-[11px] text-muted-foreground border-t border-border/40 bg-foreground/[0.02]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="font-mono text-[10px] bg-foreground/5 px-1 py-0.5 rounded border border-border/40">↑</kbd>
                  <kbd className="font-mono text-[10px] bg-foreground/5 px-1 py-0.5 rounded border border-border/40">↓</kbd>
                  <span>navigate</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="font-mono text-[10px] bg-foreground/5 px-1 py-0.5 rounded border border-border/40">↵</kbd>
                  <span>select</span>
                </span>
              </div>
              <span>LifeOS Command Center</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
