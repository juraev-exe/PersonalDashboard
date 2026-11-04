// ============================================
// LifeOS — ProGate: Feature Paywall Wrapper
// ============================================

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Lock, X } from 'lucide-react';
import { useProStore, type ProFeature } from '../stores/proStore';
import { useNavigate } from 'react-router-dom';

interface ProGateProps {
  feature: ProFeature;
  children: React.ReactNode;
  /** If true, shows a smaller inline locked badge instead of full blur overlay */
  inline?: boolean;
  /** Custom CTA label */
  ctaLabel?: string;
  /** Custom description shown in the paywall overlay */
  description?: string;
}

const featureLabels: Record<ProFeature, string> = {
  'unlimited-tasks': 'Unlimited Tasks',
  'unlimited-habits': 'Unlimited Habits',
  'unlimited-notes': 'Unlimited Notes',
  'integrations': 'Integrations (Notion, Microsoft)',
  'analytics-advanced': 'Advanced Analytics',
  'journal-rich': 'Rich Journal Editor',
  'goals-milestones': 'Goal Milestones',
  'export': 'Data Export',
  'ai-briefing': 'AI Daily Briefing',
  'global-search': 'Global Search (Cmd+K)',
  'custom-accent': 'Custom Accent Colors',
  'finance-advanced': 'Advanced Finance Tools',
  'gamification-advanced': 'Advanced Gamification',
};

export default function ProGate({
  feature,
  children,
  inline = false,
  ctaLabel = 'Upgrade to Pro',
  description,
}: ProGateProps) {
  const hasFeature = useProStore((s) => s.hasFeature);
  const navigate = useNavigate();
  const [showOverlay, setShowOverlay] = useState(false);

  if (hasFeature(feature)) {
    return <>{children}</>;
  }

  const featureLabel = featureLabels[feature];
  const defaultDesc = `${featureLabel} is a LifeOS Pro feature. Upgrade to unlock unlimited access.`;

  // ── Inline variant ─────────────────────────────────────────────────────────
  if (inline) {
    return (
      <button
        onClick={() => navigate('/pricing')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          padding: '4px 10px',
          borderRadius: 6,
          background: 'linear-gradient(135deg, rgba(92, 103, 245, 0.12), rgba(168, 85, 247, 0.12))',
          border: '1px solid rgba(92, 103, 245, 0.3)',
          color: 'var(--color-accent)',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <Zap size={11} fill="currentColor" />
        Pro
      </button>
    );
  }

  // ── Full blur overlay variant ───────────────────────────────────────────────
  return (
    <div style={{ position: 'relative' }}>
      {/* Blurred content underneath */}
      <div
        style={{
          filter: 'blur(4px)',
          pointerEvents: 'none',
          userSelect: 'none',
          opacity: 0.5,
        }}
        aria-hidden="true"
      >
        {children}
      </div>

      {/* Lock overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10,
          borderRadius: 'var(--radius-lg)',
          background: 'rgba(0,0,0,0.15)',
          backdropFilter: 'blur(1px)',
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 16,
            padding: '24px 28px',
            textAlign: 'center',
            maxWidth: 300,
            boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
          }}
        >
          {/* Icon */}
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'linear-gradient(135deg, rgba(92, 103, 245, 0.2), rgba(168, 85, 247, 0.2))',
            border: '1px solid rgba(92, 103, 245, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
          }}>
            <Lock size={18} color="var(--color-accent)" />
          </div>

          {/* Label */}
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: 6 }}>
            {featureLabel}
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5, marginBottom: 18 }}>
            {description || defaultDesc}
          </div>

          {/* CTA */}
          <button
            onClick={() => navigate('/pricing')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              padding: '9px 16px',
              borderRadius: 8,
              background: 'linear-gradient(135deg, #5c67f5, #a855f7)',
              border: 'none',
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(92, 103, 245, 0.4)',
              transition: 'transform 0.1s ease, box-shadow 0.1s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(92, 103, 245, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 14px rgba(92, 103, 245, 0.4)';
            }}
          >
            <Zap size={13} fill="currentColor" />
            {ctaLabel}
          </button>
        </motion.div>
      </div>
    </div>
  );
}
