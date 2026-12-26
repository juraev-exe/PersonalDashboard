-- ==============================================================
-- LifeOS — My Day
-- Generated: 2026-12-26
-- Description: Water, food, sleep, exercise and daily plan entries.
--              Safe to run more than once.
-- ==============================================================

CREATE TABLE IF NOT EXISTS public.day_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    date DATE NOT NULL,
    amount INTEGER DEFAULT 0 NOT NULL, -- ml of water, kcal of food, minutes of sleep or exercise
    title TEXT DEFAULT ''::text NOT NULL,
    start_time TEXT, -- 'HH:mm' on the user's clock
    end_time TEXT,
    done BOOLEAN DEFAULT false NOT NULL,
    deleted BOOLEAN DEFAULT false NOT NULL, -- kept so other devices learn about the removal
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT check_day_entry_kind CHECK (kind IN ('water', 'food', 'sleep', 'exercise', 'plan')),
    CONSTRAINT day_entry_amount_non_negative CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_day_entries_user ON public.day_entries(user_id, date);

ALTER TABLE public.day_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own day entries" ON public.day_entries;
CREATE POLICY "Users manage own day entries" ON public.day_entries
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
