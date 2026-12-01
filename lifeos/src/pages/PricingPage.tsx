// ============================================
// LifeOS — Pricing Page (Hallmark · Coral-inspired stationery layout)
// ============================================

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Zap,
  Star,
  Shield,
  Search,
  BarChart3,
  BookOpen,
  Target,
  Trophy,
  Plug,
  Wand2,
  FileDown,
  Paintbrush,
  InfinityIcon,
} from 'lucide-react';
import { useProStore } from '../stores/proStore';
import { useAuthStore } from '../stores/authStore';
import { useNavigate } from 'react-router-dom';

const FREE_FEATURES = [
  { icon: Check, text: 'Dashboard with all widgets' },
  { icon: Check, text: 'Up to 50 tasks' },
  { icon: Check, text: 'Up to 5 habits' },
  { icon: Check, text: 'Up to 20 notes' },
  { icon: Check, text: 'Basic journal' },
  { icon: Check, text: 'Goals tracking' },
  { icon: Check, text: '7-day analytics' },
  { icon: Check, text: 'Pomodoro timer' },
  { icon: Check, text: 'Prayers tracker' },
  { icon: Check, text: 'Projects board' },
];

const PRO_FEATURES = [
  { icon: InfinityIcon, text: 'Unlimited tasks, habits & notes' },
  { icon: Plug, text: 'Notion & Microsoft To Do sync' },
  { icon: BarChart3, text: '90-day analytics + AI insights' },
  { icon: BookOpen, text: 'Rich journal editor + daily prompts' },
  { icon: Target, text: 'Goal milestones + task linking' },
  { icon: Search, text: 'Global search (Cmd+K)' },
  { icon: Wand2, text: 'AI Daily Briefing' },
  { icon: FileDown, text: 'Data export (PDF / CSV / JSON)' },
  { icon: Trophy, text: 'Skill trees + weekly XP challenges' },
  { icon: Paintbrush, text: 'Custom accent colors' },
  { icon: Shield, text: 'Priority support' },
];

const TRUST_ITEMS = [
  {
    icon: Shield,
    title: 'Cancel anytime',
    desc: 'No contracts. Cancel from your billing settings at any time, instantly.',
  },
  {
    icon: Zap,
    title: '7-day free trial',
    desc: 'Try Pro free for 7 days. No charge until after your trial ends.',
  },
  {
    icon: Star,
    title: 'One-time setup',
    desc: 'Your data stays yours. Export everything, anytime, in multiple formats.',
  },
];

export default function PricingPage() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
  const shouldReduceMotion = useReducedMotion();
  const isPro = useProStore((s) => s.isPro());
  const startCheckout = useProStore((s) => s.startCheckout);
  const checkoutLoading = useProStore((s) => s.checkoutLoading);
  const proError = useProStore((s) => s.error);
  const clearError = useProStore((s) => s.clearError);
  const user = useAuthStore((s) => s.user);
  const isGuest = useAuthStore((s) => s.isGuest);
  const navigate = useNavigate();

  const proPrice = cycle === 'monthly' ? '$7.99' : '$4.99';
  const yearlyTotal = '$59.99';

  const handleUpgrade = () => {
    if (!user || isGuest) {
      navigate('/');
      return;
    }
    startCheckout(cycle);
  };

  return (
    <div
      className="mx-auto w-full max-w-[960px] px-4 py-8 sm:py-10 motion-reduce:transition-none"
    >
      {proError && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-[13px]"
          style={{
            background: 'var(--color-danger-soft)',
            borderColor: 'var(--color-danger-border)',
            color: 'var(--color-status-red)',
          }}
        >
          <span>{proError}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss error"
            className="cursor-pointer rounded px-2 py-1 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'transparent', color: 'inherit' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Editorial Header + Groove Billing Toggle */}
      <motion.header
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mb-8 flex flex-col gap-6 border-b pb-7 md:flex-row md:items-end md:justify-between motion-reduce:transition-none"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="max-w-[540px]">
          <p
            className="mb-2 text-[13px] font-medium"
            style={{ color: 'var(--color-text-muted)' }}
          >
            LifeOS plans
          </p>
          <h1
            className="font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[40px]"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Build lasting daily momentum
          </h1>
          <p
            className="mt-3 text-[15px] leading-[1.55]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            Build better habits, stay focused, and track your goals in one place.
          </p>
        </div>

        {/* Groove billing selector */}
        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex shrink-0 items-center self-start rounded-xl border p-1 md:self-auto"
          style={{
            background: 'var(--color-bg-tertiary)',
            borderColor: 'var(--color-border)',
          }}
        >
          {(['monthly', 'yearly'] as const).map((c) => {
            const active = cycle === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                aria-pressed={active}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  background: active ? 'var(--color-bg-card)' : 'transparent',
                  color: active ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                  boxShadow: active ? '0 1px 2px var(--color-shadow-sm)' : 'none',
                }}
              >
                <span>{c === 'monthly' ? 'Monthly' : 'Yearly'}</span>
                {c === 'yearly' && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      background: active ? 'var(--color-accent-soft)' : 'var(--color-bg-card)',
                      color: 'var(--color-accent)',
                    }}
                  >
                    Save 38%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </motion.header>

      {/* Two-Column Stationery Ledger */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="grid grid-cols-1 gap-6 md:grid-cols-2 motion-reduce:transition-none"
      >
        {/* Free Sheet */}
        <section
          aria-label="Free plan"
          className="flex flex-col rounded-xl border p-7"
          style={{
            background: 'var(--color-bg-card)',
            borderColor: 'var(--color-border)',
            boxShadow: '0 1px 2px var(--color-shadow-sm)',
          }}
        >
          <div className="mb-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                className="font-display text-[16px] font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Free
              </h2>
              <span
                className="text-[12px] font-medium"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Local-first
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span
                className="font-mono text-[42px] font-semibold leading-none tracking-[-0.04em] tabular-nums"
                style={{ color: 'var(--color-text-primary)' }}
              >
                $0
              </span>
              <span
                className="text-[13px]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                /month
              </span>
            </div>

            <p
              className="mt-3 text-[13px] leading-[1.5]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Core tasks, habits, focus timer, and local storage.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-6 w-full cursor-pointer whitespace-nowrap rounded-lg border px-4 py-2.5 text-[13px] font-semibold transition-colors hover:bg-[var(--color-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: 'var(--color-bg-primary)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
          >
            {isPro ? 'Current plan (Downgrade)' : 'Current plan'}
          </button>

          <ul
            className="flex flex-col gap-3 border-t pt-5"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {FREE_FEATURES.map((f, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex size-5 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: 'var(--color-emerald-glow)',
                    color: 'var(--color-emerald)',
                  }}
                >
                  <Check size={11} strokeWidth={2.75} />
                </span>
                <span
                  className="text-[13px]"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {f.text}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Pro Sheet */}
        <section
          aria-label="Pro plan"
          className="flex flex-col rounded-xl border p-7"
          style={{
            background: 'var(--color-bg-card)',
            borderColor: 'var(--primary)',
            boxShadow: '0 8px 24px -12px var(--color-shadow-md)',
          }}
        >
          <div className="mb-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                className="font-display text-[16px] font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Pro
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-medium"
                style={{
                  background: 'var(--color-accent-soft)',
                  color: 'var(--color-accent)',
                }}
              >
                <Zap size={11} aria-hidden="true" />
                7-day free trial
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span
                className="font-mono text-[42px] font-semibold leading-none tracking-[-0.04em] tabular-nums"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {proPrice}
              </span>
              <span
                className="text-[13px]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                /month
              </span>
              {cycle === 'yearly' && (
                <span
                  className="ml-1 font-mono text-[12px] tabular-nums"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  ({yearlyTotal} billed annually)
                </span>
              )}
            </div>

            <p
              className="mt-3 text-[13px] leading-[1.5]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Everything in Free, plus cloud sync, 90-day analytics, and AI briefings.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUpgrade}
            disabled={checkoutLoading || isPro}
            className="mb-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: isPro ? 'var(--color-emerald-glow)' : 'var(--primary)',
              color: isPro ? 'var(--color-emerald)' : 'var(--primary-foreground)',
              boxShadow: isPro ? 'none' : '0 1px 2px var(--color-shadow-sm)',
            }}
          >
            {isPro ? (
              <>
                <Check size={14} strokeWidth={2.75} aria-hidden="true" />
                <span>Current Plan: Active</span>
              </>
            ) : checkoutLoading ? (
              <span>Loading…</span>
            ) : (
              <>
                <Zap size={14} aria-hidden="true" />
                <span>Start Free 7-Day Trial</span>
              </>
            )}
          </button>

          <ul
            className="flex flex-col gap-3 border-t pt-5"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {PRO_FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <li key={i} className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: 'var(--color-accent-soft)',
                      color: 'var(--color-accent)',
                    }}
                  >
                    <Icon size={11} strokeWidth={2.25} />
                  </span>
                  <span
                    className="text-[13px]"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {f.text}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </motion.div>

      {/* Ruled Trust Strip (no extra cards) */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15, duration: 0.35 }}
        className="mt-10 grid grid-cols-1 gap-6 border-t pt-7 sm:grid-cols-3 motion-reduce:transition-none"
        style={{ borderColor: 'var(--color-border)' }}
      >
        {TRUST_ITEMS.map((t, i) => (
          <div key={i} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border"
              style={{
                background: 'var(--color-bg-tertiary)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-accent)',
              }}
            >
              <t.icon size={15} />
            </span>
            <div>
              <h3
                className="text-[13px] font-semibold"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {t.title}
              </h3>
              <p
                className="mt-1 text-[12px] leading-[1.5]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                {t.desc}
              </p>
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
}
