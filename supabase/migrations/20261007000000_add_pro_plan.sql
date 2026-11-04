-- ============================================
-- LifeOS Pro — Supabase Migration
-- Run this in: Supabase Dashboard → SQL Editor
-- ============================================

-- 1. Add plan/subscription columns to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;

-- 2. Stripe events log (idempotency guard + audit trail)
CREATE TABLE IF NOT EXISTS stripe_events (
  id          TEXT        PRIMARY KEY,
  type        TEXT        NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data        JSONB
);

-- 3. Index for fast customer lookups
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

-- 4. Row Level Security: users can only read their own plan status
-- (already covered by existing users RLS policies, no extra needed)

-- ============================================
-- Supabase Edge Function Secrets to Set:
-- supabase secrets set STRIPE_SECRET_KEY=sk_live_xxx
-- supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_xxx
-- supabase secrets set SUPABASE_SERVICE_ROLE_KEY=xxx
-- ============================================
