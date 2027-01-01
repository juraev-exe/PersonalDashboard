// ============================================
// LifeOS — Goals Tracking Page
// ============================================

import React, { useState, useEffect } from 'react';
import { useGoalStore } from '../stores/goalStore';
import type { Goal } from '../types';
import { deleteWithUndo } from '../services/deleteWithUndo';
import { Pencil, Plus, Target, Trash2, Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import PageBanner from '../components/scene/PageBanner';
import Field from '../components/ui/Field';
import Modal from '../components/ui/Modal';
import Rolling from '../components/ui/Rolling';
import { toneFor } from '../utils/tones';

export default function GoalsPage() {
  const goals = useGoalStore((s) => s.goals);
  const loadGoals = useGoalStore((s) => s.loadGoals);
  const addGoal = useGoalStore((s) => s.addGoal);
  const updateGoal = useGoalStore((s) => s.updateGoal);
  const deleteGoal = useGoalStore((s) => s.deleteGoal);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetValue, setTargetValue] = useState(100);
  const [currentValue, setCurrentValue] = useState(0);
  const [unit, setUnit] = useState('%');
  const [category, setCategory] = useState('Personal');
  const [deadline, setDeadline] = useState('');

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const handleOpenAdd = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setTargetValue(100);
    setCurrentValue(0);
    setUnit('%');
    setCategory('Personal');
    setDeadline('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description);
    setTargetValue(goal.targetValue);
    setCurrentValue(goal.currentValue);
    setUnit(goal.unit);
    setCategory(goal.category);
    setDeadline(goal.deadline || '');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      title,
      description,
      targetValue,
      currentValue,
      unit,
      category,
      deadline: deadline || undefined,
      status: (currentValue >= targetValue ? 'completed' : 'active') as any,
    };

    if (editingGoal) {
      updateGoal(editingGoal.id, data);
    } else {
      addGoal(data);
    }
    setIsModalOpen(false);
  };

  const reached = goals.filter((g) => g.status === 'completed').length;

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Goals" subtitle={goals.length ? `${goals.length - reached} in progress, ${reached} reached` : "What you're working towards."}>
        <button type="button" onClick={handleOpenAdd} className="btn btn-primary"><Plus size={16} /> New goal</button>
      </PageBanner>

      {goals.length === 0 ? (
        <div className="tendly-card px-5 py-12 text-center">
          <p className="card-title">No goals yet</p>
          <p className="card-sub">Pick something you can count, like pages, kilometres or money saved.</p>
          <button type="button" onClick={handleOpenAdd} className="btn btn-secondary mt-4">Add a goal</button>
        </div>
      ) : (
        <div className="grid gap-5 max-md:gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const progress = Math.min(Math.round((goal.currentValue / goal.targetValue) * 100), 100);
            const done = goal.status === 'completed';
            return (
              <motion.article layout key={goal.id} className="tendly-card p-5 flex flex-col gap-4 min-w-0" data-tone={done ? 'green' : toneFor(goal.category)}>
                <div className="flex items-start gap-3">
                  <span className="tone-tile">{done ? <Trophy size={20} /> : <Target size={20} />}</span>
                  <div className="flex-1 min-w-0">
                    <h2 className="card-title break-words">{goal.title}</h2>
                    <p className="card-sub">{goal.category}{goal.deadline ? `, by ${format(new Date(goal.deadline), 'd MMM yyyy')}` : ''}</p>
                  </div>
                  <span className="flex shrink-0 -mr-2 -mt-1">
                    <button type="button" onClick={() => handleOpenEdit(goal)} aria-label={`Edit ${goal.title}`} className="btn btn-icon btn-ghost"><Pencil size={14} /></button>
                    <button type="button" aria-label={`Delete ${goal.title}`} onClick={() => void deleteWithUndo({ collection: 'goals', item: goal, name: goal.title, remove: deleteGoal, reload: loadGoals })} className="btn btn-icon btn-ghost"><Trash2 size={14} /></button>
                  </span>
                </div>
                {goal.description && <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>{goal.description}</p>}
                <div className="mt-auto">
                  <div className="flex items-baseline justify-between gap-3 mb-2.5">
                    <span className="figure text-[38px] text-foreground"><Rolling text={`${progress}%`} /></span>
                    <span className="text-[13px] text-muted-foreground tabular-nums">{goal.currentValue.toLocaleString()} of {goal.targetValue.toLocaleString()} {goal.unit}</span>
                  </div>
                  <div className="progress-bar" style={{ height: 9 }}><div className="progress-bar-fill" style={{ width: `${progress}%` }} /></div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGoal ? 'Edit goal' : 'New goal'}
        maxWidth={460}
        footer={
          <>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" form="goal-form" className="btn btn-primary">Save</button>
          </>
        }
      >
        <form id="goal-form" onSubmit={handleSave} className="flex flex-col gap-4">
          <Field label="Goal" htmlFor="goal-title">
            <input id="goal-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Read 24 books" required />
          </Field>
          <Field label="Description" htmlFor="goal-description">
            <textarea id="goal-description" value={description} onChange={(e) => setDescription(e.target.value)} className="input" placeholder="Optional" rows={2} />
          </Field>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="So far" htmlFor="goal-current">
              <input id="goal-current" type="number" value={currentValue} onChange={(e) => setCurrentValue(Number(e.target.value))} className="input" required />
            </Field>
            <Field label="Target" htmlFor="goal-target">
              <input id="goal-target" type="number" value={targetValue} onChange={(e) => setTargetValue(Number(e.target.value))} className="input" required />
            </Field>
            <Field label="Counted in" htmlFor="goal-unit">
              <input id="goal-unit" type="text" value={unit} onChange={(e) => setUnit(e.target.value)} className="input" placeholder="books, km, %" />
            </Field>
            <Field label="Category" htmlFor="goal-category">
              <select id="goal-category" value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                <option>Personal</option>
                <option>Study</option>
                <option>Health</option>
                <option>Career</option>
                <option>Finance</option>
              </select>
            </Field>
          </div>
          <Field label="Deadline (optional)" htmlFor="goal-deadline">
            <input id="goal-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="input" />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
