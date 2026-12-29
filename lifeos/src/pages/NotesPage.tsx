import React, { useState, useMemo } from 'react';
import { useNoteStore } from '../stores/noteStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionReady } from '../stores/notionConnectionStore';
import { createNotionPage } from '../services/notionService';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { Plus, Search, Pin, Archive, Trash2, Tag, ChevronLeft, Check } from 'lucide-react';
import { format } from 'date-fns';
import { useIsMobile } from '../hooks/useMediaQuery';
import PageBanner from '../components/scene/PageBanner';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import { toneFor } from '../utils/tones';

export default function NotesPage() {
  const notes = useNoteStore((s) => s.notes);
  const activeNoteId = useNoteStore((s) => s.activeNoteId);
  const addNote = useNoteStore((s) => s.addNote);
  const updateNote = useNoteStore((s) => s.updateNote);
  const deleteNote = useNoteStore((s) => s.deleteNote);
  const togglePin = useNoteStore((s) => s.togglePin);
  const toggleArchive = useNoteStore((s) => s.toggleArchive);
  const setActiveNote = useNoteStore((s) => s.setActiveNote);

  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Editor states
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');

  // Notion integration states
  const notionReady = useNotionReady();
  const defaultNotionDatabaseId = useSettingsStore((s) => s.notionDatabaseId);
  const defaultNotionParentType = useSettingsStore((s) => s.notionParentType);

  const [isNotionModalOpen, setIsNotionModalOpen] = useState(false);
  const [notionParentId, setNotionParentId] = useState('');
  const [notionParentType, setNotionParentType] = useState<'database' | 'page'>('database');
  const [exportingNotion, setExportingNotion] = useState(false);
  const [notionExportStatus, setNotionExportStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  const handleExportToNotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !notionParentId.trim()) return;

    setExportingNotion(true);
    setNotionExportStatus(null);
    try {
      await createNotionPage(
        notionParentId.trim(),
        notionParentType,
        activeNote.title,
        activeNote.content
      );
      setNotionExportStatus({ type: 'success', message: 'Saved to Notion.' });
      setTimeout(() => {
        setIsNotionModalOpen(false);
        setNotionExportStatus(null);
      }, 2000);
    } catch (err: any) {
      setNotionExportStatus({ type: 'error', message: err.message || "The note wasn't saved to Notion. Try again." });
    } finally {
      setExportingNotion(false);
    }
  };

  const activeNote = useMemo(() => {
    return notes.find((n) => n.id === activeNoteId) || null;
  }, [activeNoteId, notes]);

  // Sync editor on note switch
  const shown = React.useRef({ id: activeNoteId, title: '', content: '', tags: '' });
  const isUnsaved = () =>
    editTitle !== shown.current.title || editContent !== shown.current.content || editTags !== shown.current.tags;
  React.useEffect(() => {
    // Another device changed this note while something is being typed here: keep what is being typed.
    if (shown.current.id === activeNoteId && isUnsaved()) return;
    shown.current = {
      id: activeNoteId,
      title: activeNote?.title ?? '',
      content: activeNote?.content ?? '',
      tags: activeNote?.tags.join(', ') ?? '',
    };
    setEditTitle(shown.current.title);
    setEditContent(shown.current.content);
    setEditTags(shown.current.tags);
  }, [activeNoteId, activeNote?.updatedAt]);

  const handleCreateNote = async () => {
    const newNote = await addNote({
      title: 'Untitled Note',
      content: '',
      tags: []
    });
    setActiveNote(newNote.id);
  };

  const handleUpdate = () => {
    if (!activeNoteId || !isUnsaved()) return;
    shown.current = { id: activeNoteId, title: editTitle, content: editContent, tags: editTags };

    const tagsArray = editTags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t !== '');

    updateNote(activeNoteId, {
      title: editTitle || 'Untitled Note',
      content: editContent,
      tags: tagsArray
    });
  };

  // Filter notes
  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        const matchesSearch = n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase());
        const matchesTag = !selectedTag || n.tags.includes(selectedTag);
        const matchesArchive = n.archived === showArchived;
        return matchesSearch && matchesTag && matchesArchive;
      })
      .sort((a, b) => {
        // Pinned notes always first, then descending by updatedAt
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, search, selectedTag, showArchived]);

  // Gather all unique tags
  const allTags = useMemo(() => {
    const tagsSet = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => tagsSet.add(t)));
    return Array.from(tagsSet);
  }, [notes]);

  // A phone has room for the list or the note, not both.
  const isMobile = useIsMobile();
  const showList = !isMobile || !activeNote;
  const showEditor = !isMobile || !!activeNote;

  const count = notes.filter((n) => !n.archived).length;

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      {showList && (
        <PageBanner title="Notes" subtitle={count ? `${count} ${count === 1 ? 'note' : 'notes'}` : 'Write down what you want to keep.'}>
          <button type="button" onClick={handleCreateNote} className="btn btn-primary"><Plus size={16} /> New note</button>
        </PageBanner>
      )}

      <div className="grid gap-5 md:grid-cols-[320px_minmax(0,1fr)] md:h-[max(540px,calc(100dvh-280px))]">
        {showList && (
          <section className="tendly-card p-3 flex flex-col gap-2.5 min-w-0 min-h-0" aria-label="All notes">
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input type="text" aria-label="Search notes" placeholder="Search notes" value={search} onChange={(e) => setSearch(e.target.value)} className="input" style={{ paddingLeft: 38 }} />
            </div>

            {allTags.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto shrink-0 pb-1" role="group" aria-label="Tags">
                {allTags.map((tag) => (
                  <button key={tag} type="button" aria-pressed={selectedTag === tag} onClick={() => setSelectedTag(selectedTag === tag ? null : tag)} className={`btn btn-sm shrink-0 ${selectedTag === tag ? 'btn-primary' : 'btn-secondary'}`}>{tag}</button>
                ))}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1">
              {filteredNotes.length === 0 ? (
                <p className="m-auto py-10 text-[14px] text-muted-foreground">{search || selectedTag ? 'No notes match.' : showArchived ? 'Nothing is archived.' : 'No notes yet.'}</p>
              ) : (
                filteredNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    aria-current={activeNoteId === note.id || undefined}
                    onClick={() => setActiveNote(note.id)}
                    data-tone={note.tags[0] ? toneFor(note.tags[0]) : 'slate'}
                    className="note-row"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex-1 min-w-0 truncate text-[14px] font-semibold text-foreground">{note.title || 'Untitled'}</span>
                      {note.pinned && <Pin size={13} fill="currentColor" className="shrink-0" style={{ color: 'var(--sun)' }} aria-label="Pinned" />}
                    </span>
                    <span className="line-clamp-2 text-[13px] leading-snug" style={{ color: 'var(--ink-2)' }}>{note.content || 'Empty'}</span>
                    <span className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
                      <span>{format(new Date(note.updatedAt), 'd MMM')}</span>
                      {note.tags.slice(0, 2).map((t) => <span key={t} className="tone-pill truncate" data-tone={toneFor(t)}>{t}</span>)}
                    </span>
                  </button>
                ))
              )}
            </div>
            <button type="button" onClick={() => setShowArchived(!showArchived)} className="btn btn-ghost btn-sm self-start"><Archive size={14} /> {showArchived ? 'Back to notes' : 'Archived notes'}</button>
          </section>
        )}

        {showEditor && (
          <section className="tendly-card p-4 md:p-6 flex flex-col gap-4 min-w-0 min-h-0" aria-label="Note">
            {activeNote ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {isMobile && <button type="button" onClick={() => { handleUpdate(); setActiveNote(null); }} className="btn btn-ghost btn-sm -ml-2"><ChevronLeft size={18} /> All notes</button>}
                  <button type="button" aria-pressed={activeNote.pinned} onClick={() => togglePin(activeNote.id)} className="btn btn-secondary btn-sm"><Pin size={14} fill={activeNote.pinned ? 'currentColor' : 'transparent'} /> {activeNote.pinned ? 'Pinned' : 'Pin'}</button>
                  <button type="button" onClick={() => { toggleArchive(activeNote.id); setActiveNote(null); }} className="btn btn-secondary btn-sm"><Archive size={14} /> {activeNote.archived ? 'Restore' : 'Archive'}</button>
                  {notionReady && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotionParentId(defaultNotionDatabaseId || '');
                        setNotionParentType(defaultNotionParentType || 'database');
                        setIsNotionModalOpen(true);
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      Save to Notion
                    </button>
                  )}
                  <span className="flex gap-2 ml-auto">
                    <button
                      type="button"
                      aria-label="Delete note"
                      title="Delete note"
                      onClick={() => void deleteWithUndo({ collection: 'notes', item: activeNote, name: activeNote.title, remove: deleteNote, reload: useNoteStore.getState().loadNotes })}
                      className="btn btn-ghost btn-icon"
                    >
                      <Trash2 size={15} />
                    </button>
                    <button type="button" onClick={handleUpdate} className="btn btn-primary btn-sm"><Check size={14} /> Save</button>
                  </span>
                </div>
                <input
                  type="text"
                  aria-label="Title"
                  placeholder="Title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onBlur={handleUpdate}
                  className="font-serif-display w-full bg-transparent border-0 outline-none text-[34px]! leading-tight text-foreground placeholder:text-muted-foreground"
                />
                <label className="flex items-center gap-2.5 text-muted-foreground">
                  <Tag size={15} className="shrink-0" />
                  <input type="text" aria-label="Tags" placeholder="Tags, separated by commas" value={editTags} onChange={(e) => setEditTags(e.target.value)} onBlur={handleUpdate} className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[14px] text-foreground placeholder:text-muted-foreground" />
                </label>
                <textarea
                  aria-label="Note"
                  placeholder="Write here"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onBlur={handleUpdate}
                  className="flex-1 min-h-[46dvh] md:min-h-0 w-full resize-none bg-transparent border-0 outline-none text-[16px] leading-[1.7] text-foreground placeholder:text-muted-foreground"
                />
              </>
            ) : (
              <div className="m-auto py-10 text-center">
                <p className="card-title">No note open</p>
                <p className="card-sub">Pick one from the list, or write a new one.</p>
                <button type="button" onClick={handleCreateNote} className="btn btn-secondary mt-4"><Plus size={16} /> New note</button>
              </div>
            )}
          </section>
        )}
      </div>

      <Modal
        isOpen={isNotionModalOpen}
        onClose={() => setIsNotionModalOpen(false)}
        title="Save to Notion"
        maxWidth={440}
        footer={
          <>
            <button type="button" onClick={() => setIsNotionModalOpen(false)} className="btn btn-secondary" disabled={exportingNotion}>Cancel</button>
            <button type="submit" form="notion-form" className="btn btn-primary" disabled={exportingNotion}>{exportingNotion ? 'Saving' : 'Save'}</button>
          </>
        }
      >
        <form id="notion-form" onSubmit={handleExportToNotion} className="flex flex-col gap-4">
          <Field label="Save it in" htmlFor="notion-parent-type">
            <select id="notion-parent-type" value={notionParentType} onChange={(e) => setNotionParentType(e.target.value as 'database' | 'page')} className="input">
              <option value="database">A database</option>
              <option value="page">A page</option>
            </select>
          </Field>
          <Field label={notionParentType === 'page' ? 'Page ID' : 'Database ID'} htmlFor="notion-parent-id">
            <input id="notion-parent-id" type="text" required value={notionParentId} onChange={(e) => setNotionParentId(e.target.value)} className="input" />
          </Field>
          {notionExportStatus && (
            <p role={notionExportStatus.type === 'error' ? 'alert' : 'status'} className="text-[13.5px]" style={{ color: notionExportStatus.type === 'success' ? 'var(--green-ink)' : 'var(--coral-ink)' }}>{notionExportStatus.message}</p>
          )}
        </form>
      </Modal>
    </div>
  );
}
