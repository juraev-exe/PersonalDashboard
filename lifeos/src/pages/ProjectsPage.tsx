import React, { useState, useMemo } from 'react';
import { useProjectStore } from '../stores/projectStore';
import type { Project } from '../types';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { ProjectStatus } from '../types';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { PillTabs } from '../components/ui/BotanicalPrimitives';
import PageBanner from '../components/scene/PageBanner';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import Rolling from '../components/ui/Rolling';
import type { Tone } from '../components/layout/navConfig';

const STATUS: Record<ProjectStatus, { label: string; tone: Tone }> = {
  [ProjectStatus.PLANNING]: { label: 'Planning', tone: 'sky' },
  [ProjectStatus.ACTIVE]: { label: 'Active', tone: 'violet' },
  [ProjectStatus.COMPLETED]: { label: 'Completed', tone: 'green' },
  [ProjectStatus.ARCHIVED]: { label: 'Archived', tone: 'slate' },
};

export default function ProjectsPage() {
  const projects = useProjectStore((s) => s.projects);
  const addProject = useProjectStore((s) => s.addProject);
  const updateProject = useProjectStore((s) => s.updateProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>(ProjectStatus.ACTIVE);
  const [technologies, setTechnologies] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [deadline, setDeadline] = useState('');
  const [progress, setProgress] = useState(0);

  const [statusFilter, setStatusFilter] = useState<string>('all');

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setStatus(ProjectStatus.ACTIVE);
    setTechnologies('');
    setGithubUrl('');
    setDeadline('');
    setProgress(0);
    setEditingProject(null);
  };

  const handleOpenAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (project: Project) => {
    setEditingProject(project);
    setTitle(project.title);
    setDescription(project.description);
    setStatus(project.status);
    setTechnologies(project.technologies.join(', '));
    setGithubUrl(project.githubUrl || '');
    setDeadline(project.deadline || '');
    setProgress(project.progress);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const techArray = technologies
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t !== '');

    const projectData = {
      title,
      description,
      status,
      technologies: techArray,
      githubUrl: githubUrl || undefined,
      deadline: deadline || undefined,
      progress,
    };

    if (editingProject) {
      updateProject(editingProject.id, projectData);
    } else {
      addProject(projectData);
    }

    setIsModalOpen(false);
    resetForm();
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter === 'all') return true;
      return p.status === statusFilter;
    });
  }, [projects, statusFilter]);

  const active = projects.filter((p) => p.status === ProjectStatus.ACTIVE).length;

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Projects" subtitle={projects.length ? `${active} active, ${projects.length} in all` : "What you're building, and how far along it is."}>
        <button type="button" onClick={handleOpenAddModal} className="btn btn-primary"><Plus size={16} /> New project</button>
      </PageBanner>

      <div className="max-w-full overflow-x-auto">
        <PillTabs<string>
          activeId={statusFilter}
          onChange={setStatusFilter}
          tabs={[
            { id: 'all', label: 'All', count: projects.length },
            ...Object.values(ProjectStatus).map((s) => ({ id: s as string, label: STATUS[s].label })),
          ]}
        />
      </div>

      {filteredProjects.length === 0 ? (
        <div className="tendly-card px-5 py-12 text-center">
          <p className="card-title">{projects.length === 0 ? 'No projects yet' : 'No projects here'}</p>
          <p className="card-sub">{projects.length === 0 ? 'Add something you are building to follow its progress.' : 'None of your projects have this status.'}</p>
          <button type="button" onClick={handleOpenAddModal} className="btn btn-secondary mt-4">Add a project</button>
        </div>
      ) : (
        <div className="grid gap-5 max-md:gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const status = STATUS[project.status] ?? STATUS[ProjectStatus.ACTIVE];
            return (
              <article key={project.id} className="tendly-card p-5 flex flex-col gap-4 min-w-0" data-tone={status.tone}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="tone-pill">{status.label}</span>
                    <h2 className="card-title break-words mt-2.5">{project.title}</h2>
                  </div>
                  <span className="flex shrink-0 -mr-2 -mt-1.5">
                    <button type="button" onClick={() => handleOpenEditModal(project)} aria-label={`Edit ${project.title}`} title="Edit" className="btn btn-ghost btn-icon"><Pencil size={14} /></button>
                    <button type="button" aria-label={`Delete ${project.title}`} title="Delete" onClick={() => void deleteWithUndo({ collection: 'projects', item: project, name: project.title, remove: deleteProject, reload: useProjectStore.getState().loadProjects })} className="btn btn-ghost btn-icon"><Trash2 size={14} /></button>
                  </span>
                </div>
                {project.description && <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>{project.description}</p>}
                {project.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {project.technologies.map((tech) => <span key={tech} className="tendly-subtile px-2.5 py-1 text-[12.5px] text-foreground" style={{ borderRadius: 999 }}>{tech}</span>)}
                  </div>
                )}
                <div className="mt-auto">
                  <div className="flex items-baseline justify-between gap-3 mb-2.5">
                    <span className="figure text-[32px] text-foreground"><Rolling text={`${project.progress}%`} /></span>
                    <span className="text-[13px] text-muted-foreground">{project.deadline ? `Due ${format(new Date(project.deadline), 'd MMM yyyy')}` : 'No deadline'}</span>
                  </div>
                  <div className="progress-bar"><div className="progress-bar-fill" style={{ width: `${project.progress}%` }} /></div>
                </div>
                {project.githubUrl && (
                  <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm self-start">Repository <ExternalLink size={12} /></a>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProject ? 'Edit project' : 'New project'}
        footer={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="project-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="project-form" onSubmit={handleSave} className="flex flex-col gap-4">
          <Field label="Name" htmlFor="project-title">
            <input id="project-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
          </Field>
          <Field label="Description" htmlFor="project-description">
            <textarea id="project-description" placeholder="Optional" value={description} onChange={(e) => setDescription(e.target.value)} className="input" rows={3} />
          </Field>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="Status" htmlFor="project-status">
              <select id="project-status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className="input">
                {Object.values(ProjectStatus).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </select>
            </Field>
            <Field label="Deadline" htmlFor="project-deadline">
              <input id="project-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="input" />
            </Field>
          </div>
          <Field label={`Progress, ${progress}%`} htmlFor="project-progress">
            <input id="project-progress" type="range" min="0" max="100" value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="w-full cursor-pointer" style={{ accentColor: 'var(--primary)' }} />
          </Field>
          <Field label="Made with (separate with commas)" htmlFor="project-tech">
            <input id="project-tech" type="text" placeholder="React, Python" value={technologies} onChange={(e) => setTechnologies(e.target.value)} className="input" />
          </Field>
          <Field label="Repository link" htmlFor="project-url">
            <input id="project-url" type="url" placeholder="https://github.com/" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className="input" />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
