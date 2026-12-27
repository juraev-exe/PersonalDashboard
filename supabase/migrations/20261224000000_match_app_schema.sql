-- ==============================================================
-- LifeOS — Match the database to what the app sends
-- Generated: 2026-12-24
-- Description: Adds the columns and tables the app already uses, and the
--              achievement list. It includes what the two migrations before
--              it add, so it also works where those were never run.
--              Safe to run more than once. Changes no existing rows.
-- ==============================================================

-- ==========================================
-- 1. Where a task or habit was imported from
-- ==========================================
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS notion_id TEXT;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS todo_id TEXT;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS todo_list_id TEXT;
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS notion_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_user_notion
    ON public.tasks(user_id, notion_id)
    WHERE notion_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_habits_user_notion
    ON public.habits(user_id, notion_id)
    WHERE notion_id IS NOT NULL;

-- ==========================================
-- 2. Plan and payments
-- ==========================================
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT 'free'::text NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer
    ON public.users(stripe_customer_id)
    WHERE stripe_customer_id IS NOT NULL;

-- People may edit their own row, so without this anyone could give themselves
-- Pro. Only the payment functions (service_role) may write the plan columns.
REVOKE INSERT, UPDATE ON public.users FROM anon, authenticated;
GRANT INSERT (id, name, email, avatar, level, xp, total_xp, created_at) ON public.users TO authenticated;
GRANT UPDATE (name, email, avatar, level, xp, total_xp) ON public.users TO authenticated;

-- Written by the Stripe webhook only. RLS with no policy keeps everyone else out.
CREATE TABLE IF NOT EXISTS public.stripe_events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    processed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    data JSONB
);

-- ==========================================
-- 3. Finance
-- ==========================================
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    category TEXT NOT NULL,
    description TEXT DEFAULT ''::text NOT NULL,
    date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT check_transaction_type CHECK (type IN ('income', 'expense')),
    CONSTRAINT amount_positive CHECK (amount > 0)
);

-- ==========================================
-- 4. Detox: habits to break and screen time
-- ==========================================
CREATE TABLE IF NOT EXISTS public.bad_habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#f85149'::text NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bad_habit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES public.bad_habits(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    occurred BOOLEAN DEFAULT false NOT NULL
);

CREATE TABLE IF NOT EXISTS public.screentime_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    hours NUMERIC NOT NULL,
    category TEXT NOT NULL,
    CONSTRAINT hours_in_a_day CHECK (hours >= 0 AND hours <= 24)
);

CREATE INDEX IF NOT EXISTS idx_transactions_user ON public.transactions(user_id, date);
CREATE INDEX IF NOT EXISTS idx_bad_habits_user ON public.bad_habits(user_id);
CREATE INDEX IF NOT EXISTS idx_bad_habit_logs_user ON public.bad_habit_logs(user_id, date);
CREATE INDEX IF NOT EXISTS idx_bad_habit_logs_habit ON public.bad_habit_logs(habit_id, date);
CREATE INDEX IF NOT EXISTS idx_screentime_logs_user ON public.screentime_logs(user_id, date);

-- ==========================================
-- 5. Row Level Security: owners only
-- ==========================================
ALTER TABLE public.stripe_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bad_habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bad_habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.screentime_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own transactions" ON public.transactions;
CREATE POLICY "Users manage own transactions" ON public.transactions FOR ALL USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own bad habits" ON public.bad_habits;
CREATE POLICY "Users manage own bad habits" ON public.bad_habits FOR ALL USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own bad habit logs" ON public.bad_habit_logs;
CREATE POLICY "Users manage own bad habit logs" ON public.bad_habit_logs FOR ALL USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own screentime logs" ON public.screentime_logs;
CREATE POLICY "Users manage own screentime logs" ON public.screentime_logs FOR ALL USING (auth.uid() = user_id);

-- ==========================================
-- 6. Achievements the app can unlock
-- ==========================================
INSERT INTO public.achievements (id, title, description, icon, xp_reward, condition) VALUES
('first_pomodoro', 'First Focus', 'Complete your first Pomodoro session', '🎯', 50, 'pomodoros >= 1'),
('ten_pomodoros', 'Getting Focused', 'Complete 10 Pomodoro sessions', '🔥', 100, 'pomodoros >= 10'),
('fifty_pomodoros', 'Focus Master', 'Complete 50 Pomodoro sessions', '⚡', 250, 'pomodoros >= 50'),
('hundred_pomodoros', 'Unstoppable', 'Complete 100 Pomodoro sessions', '💎', 500, 'pomodoros >= 100'),
('first_task', 'Task Starter', 'Complete your first task', '✅', 25, 'tasks >= 1'),
('ten_tasks', 'Productive', 'Complete 10 tasks', '📋', 100, 'tasks >= 10'),
('fifty_tasks', 'Task Machine', 'Complete 50 tasks', '🏆', 250, 'tasks >= 50'),
('hundred_tasks', 'Centurion', 'Complete 100 tasks', '👑', 500, 'tasks >= 100'),
('streak_7', 'Week Warrior', 'Maintain a 7-day streak', '🔥', 150, 'streak >= 7'),
('streak_30', 'Monthly Champion', 'Maintain a 30-day streak', '🏅', 500, 'streak >= 30'),
('streak_100', 'Legend', 'Maintain a 100-day streak', '🌟', 1000, 'streak >= 100'),
('hundred_hours', 'Century Club', 'Accumulate 100 hours of focus time', '⏰', 500, 'focusHours >= 100'),
('all_prayers_day', 'Devoted', 'Complete all 5 prayers in a day', '🕌', 75, 'dailyPrayers >= 5'),
('all_habits_day', 'Disciplined', 'Complete all habits in a day', '💪', 75, 'dailyHabits >= all')
ON CONFLICT (id) DO NOTHING;

-- Make the API see the new columns and tables right away.
NOTIFY pgrst, 'reload schema';
