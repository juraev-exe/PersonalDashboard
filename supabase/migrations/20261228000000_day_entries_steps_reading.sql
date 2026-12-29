-- ==============================================================
-- LifeOS — My Day: steps, reading, and plan items made from tasks
-- Generated: 2026-12-28
-- Description: Two more kinds of day entries, and the task a plan item belongs to.
--              Safe to run more than once.
-- ==============================================================

ALTER TABLE public.day_entries ADD COLUMN IF NOT EXISTS task_id TEXT;

ALTER TABLE public.day_entries DROP CONSTRAINT IF EXISTS check_day_entry_kind;
ALTER TABLE public.day_entries ADD CONSTRAINT check_day_entry_kind
    CHECK (kind IN ('water', 'food', 'sleep', 'exercise', 'steps', 'reading', 'plan'));
