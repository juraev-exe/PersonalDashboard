// ============================================
// LifeOS — Pricing Page
// ============================================

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Zap, Star, Shield, Search, BarChart3, BookOpen, Target, Trophy, Plug, Wand2, FileDown, Paintbrush, InfinityIcon } from 'lucide-react';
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

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function PricingPage() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');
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
  const savings = cycle === 'yearly' ? 'Save 38%' : null;

  const handleUpgrade = () => {
    if (!user || isGuest) {
      navigate('/');
      return;
    }
    startCheckout(cycle);
  };

  return (
    <div
      className="animate-fade-in"
      style={{ maxWidth: 960, margin: '0 auto', padding: '32px 16px' }}
    >
      {proError && (
        <div style={{
          marginBottom: 24,
          padding: '12px 16px',
          borderRadius: 8,
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          color: 'var(--color-status-red)',
          fontSize: 13,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}>
          <span>{proError}</span>
          <button
            onClick={clearError}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              fontWeight: 700,
              padding: '2px 6px',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        style={{ textAlign: 'center', marginBottom: 48 }}
      >
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 14px',
          borderRadius: 99,
          background: 'linear-gradient(135deg, rgba(92, 103, 245, 0.15), rgba(168, 85, 247, 0.15))',
          border: '1px solid rgba(92, 103, 245, 0.3)',
          color: 'var(--color-accent)',
          fontSize: 12,
          fontWeight: 700,
          marginBottom: 20,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}>
          <Zap size={11} fill="currentColor" />
          Simple Pricing
        </div>

        <h1 style={{
          fontSize: 42,
          fontWeight: 800,
          letterSpacing: '-0.03em',
          color: 'var(--color-text-primary)',
          lineHeight: 1.15,
          marginBottom: 12,
        }}>
          Build lasting daily momentum
        </h1>
        <p style={{ fontSize: 16, color: 'var(--color-text-muted)', maxWidth: 480, margin: '0 auto' }}>
          Build better habits, stay focused, and track your goals in one place.
        </p>

        {/* Billing toggle */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0,
          marginTop: 28,
          background: 'var(--color-bg-secondary)',
          border: '1px solid var(--color-border)',
          borderRadius: 10,
          padding: 4,
        }}>
          {(['monthly', 'yearly'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCycle(c)}
              style={{
                padding: '7px 20px',
                borderRadius: 7,
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                transition: 'all 0.2s ease',
                background: cycle === c
                  ? 'var(--color-brand-pro)'
                  : 'transparent',
                color: cycle === c ? 'var(--color-white)' : 'var(--color-text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {c === 'monthly' ? 'Monthly' : 'Yearly'}
              {c === 'yearly' && (
                <span style={{
                  fontSize: 10,
                  padding: '2px 6px',
                  borderRadius: 99,
                  background: cycle === 'yearly' ? 'rgba(255,255,255,0.2)' : 'rgba(92, 103, 245, 0.15)',
                  color: cycle === 'yearly' ? 'var(--color-white)' : 'var(--color-accent)',
                  fontWeight: 700,
                }}>
                  SAVE 38%
                </span>
              )}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Pricing cards */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {/* Free Card */}
        <motion.div variants={item}>
          <div className="glass-card" style={{ padding: 28 }}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }}>
                Free
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <span style={{ fontSize: 40, fontWeight: 800, color: 'var(--color-text-primary)', letterSpacing: '-0.03em' }}>$0</span>
                <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>/month</span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 8 }}>
                Core tasks, habits, focus timer, and local storage.
              </p>
            </div>

            <button
              onClick={() => navigate('/')}
              style={{
                width: '100%',
                padding: '10px 16px',
                borderRadius: 8,
                border: '1px solid var(--color-border)',
                background: 'transparent',
                color: 'var(--color-text-secondary)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                marginBottom: 24,
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-border-light)'; e.currentTarget.style.color = 'var(--color-text-primary)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
            >
              {isPro ? 'Current plan (Downgrade)' : 'Current plan'}
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {FREE_FEATURES.map((f, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 18, height: 18, borderRadius: '50%',
                    background: 'rgba(63, 185, 80, 0.15)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <Check size={10} color="#3fb950" strokeWidth={3} />
                  </div>
                  <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{f.text}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Pro Card */}
        <motion.div variants={item}>
          <div style={{
            position: 'relative',
            borderRadius: 16,
            padding: 2,
            background: 'var(--color-brand-pro)',
            boxShadow: '0 0 40px rgba(92, 103, 245, 0.25)',
          }}>
            {/* Most popular badge */}
            <div style={{
              position: 'absolute',
              top: -12,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'var(--color-brand-pro)',
              color: 'var(--color-white)',
              fontSize: 11,
              fontWeight: 700,
              padding: '4px 14px',
              borderRadius: 99,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              zIndex: 1,
              whiteSpace: 'nowrap',
            }}>
              <Star size={10} fill="var(--color-white)" />
              Most Popular
            </div>

            <div style={{
              background: 'var(--color-bg-primary)',
              borderRadius: 14,
              padding: 28,
            }}>
              <div style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Pro
                  </div>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    fontSize: 11, fontWeight: 700,
                    padding: '2px 8px', borderRadius: 99,
                    background: 'rgba(92, 103, 245, 0.12)',
                    color: 'var(--color-accent)',
                    border: '1px solid rgba(92, 103, 245, 0.25)',
                  }}>
                    <Zap size={9} fill="currentColor" /> 7-day free trial
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--color-text-primary)' }}>
                    {proPrice}
                  </span>
                  <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>/month</span>
                  {cycle === 'yearly' && (
                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)', marginLeft: 4 }}>
                      · {yearlyTotal} billed annually
                    </span>
                  )}
                </div>

                <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 8 }}>
                  Everything in Free, plus powerful Pro features.
                </p>
              </div>

              <button
                onClick={handleUpgrade}
                disabled={checkoutLoading || isPro}
                style={{
                  width: '100%',
                  padding: '11px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: isPro
                    ? 'rgba(63, 185, 80, 0.15)'
                    : 'var(--color-brand-pro)',
                  color: isPro ? 'var(--color-chart-emerald)' : 'var(--color-white)',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: isPro ? 'default' : 'pointer',
                  marginBottom: 24,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  boxShadow: isPro ? 'none' : '0 4px 14px rgba(92, 103, 245, 0.4)',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease',
                  opacity: checkoutLoading ? 0.7 : 1,
                }}
                onMouseEnter={(e) => {
                  if (!isPro && !checkoutLoading) {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(92, 103, 245, 0.5)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = isPro ? 'none' : '0 4px 14px rgba(92, 103, 245, 0.4)';
                }}
              >
                {isPro ? (
                  <><Check size={13} strokeWidth={3} /> Current Plan: Active</>
                ) : checkoutLoading ? (
                  <>Loading…</>
                ) : (
                  <><Zap size={13} fill="currentColor" /> Start Free 7-Day Trial</>
                )}
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {PRO_FEATURES.map((f, i) => {
                  const Icon = f.icon;
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 18, height: 18, borderRadius: '50%',
                        background: 'rgba(92, 103, 245, 0.15)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                        <Icon size={10} color="var(--color-accent)" strokeWidth={2.5} />
                      </div>
                      <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{f.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* FAQ / Trust signals */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.5 }}
        style={{
          marginTop: 56,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
        }}
      >
        {[
          { icon: Shield, title: 'Cancel anytime', desc: 'No contracts. Cancel from your billing settings at any time, instantly.' },
          { icon: Zap, title: '7-day free trial', desc: 'Try Pro free for 7 days. No charge until after your trial ends.' },
          { icon: Star, title: 'One-time setup', desc: 'Your data stays yours. Export everything, anytime, in multiple formats.' },
        ].map((t, i) => (
          <div key={i} className="glass-card" style={{ padding: '20px 24px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 9, flexShrink: 0,
              background: 'rgba(92, 103, 245, 0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <t.icon size={16} color="var(--color-accent)" />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: 4 }}>{t.title}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5 }}>{t.desc}</div>
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
}
