// ============================================
// LifeOS — Pro Plan Store
// ============================================

import { create } from 'zustand';
import { loadStripe } from '@stripe/stripe-js';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from './authStore';

// ---------------------------------------------------------------------------
// Stripe publishable key + price IDs (set in .env)
// ---------------------------------------------------------------------------
const STRIPE_PK = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined;
const MONTHLY_PRICE_ID = import.meta.env.VITE_STRIPE_MONTHLY_PRICE_ID as string | undefined;
const YEARLY_PRICE_ID = import.meta.env.VITE_STRIPE_YEARLY_PRICE_ID as string | undefined;

export type PlanType = 'free' | 'pro';

export type ProFeature =
  | 'unlimited-tasks'
  | 'unlimited-habits'
  | 'unlimited-notes'
  | 'integrations'
  | 'analytics-advanced'
  | 'journal-rich'
  | 'goals-milestones'
  | 'export'
  | 'ai-briefing'
  | 'global-search'
  | 'custom-accent'
  | 'finance-advanced'
  | 'gamification-advanced';

export interface ProState {
  plan: PlanType;
  planExpiresAt: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  checkoutLoading: boolean;
  portalLoading: boolean;
  error: string | null;

  // Computed
  isPro: () => boolean;
  hasFeature: (feature: ProFeature) => boolean;

  // Actions
  syncFromUser: (user: any) => void;
  resetPlan: () => void;
  clearError: () => void;
  loadPlan: () => Promise<void>;
  startCheckout: (billingCycle: 'monthly' | 'yearly') => Promise<void>;
  openBillingPortal: () => Promise<void>;
  /** Dev/test override — force plan locally without DB */
  _devSetPlan: (plan: PlanType) => void;
}

export const useProStore = create<ProState>((set, get) => ({
  plan: 'free',
  planExpiresAt: null,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  checkoutLoading: false,
  portalLoading: false,
  error: null,

  clearError: () => set({ error: null }),

  syncFromUser: (user) => {
    if (!user || user.isGuest) {
      get().resetPlan();
      return;
    }
    set({
      plan: (user.plan as PlanType) || 'free',
      stripeCustomerId: user.stripeCustomerId || null,
      stripeSubscriptionId: user.stripeSubscriptionId || null,
      planExpiresAt: user.planExpiresAt || null,
    });
  },

  resetPlan: () => {
    set({
      plan: 'free',
      planExpiresAt: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      checkoutLoading: false,
      portalLoading: false,
    });
  },

  isPro: () => {
    const { plan, planExpiresAt } = get();
    if (plan !== 'pro') return false;
    if (!planExpiresAt) return true; // lifetime or no expiry set
    return new Date(planExpiresAt) > new Date();
  },

  hasFeature: (feature: ProFeature) => {
    const isPro = get().isPro();
    // All pro features are behind the same paywall for simplicity
    const proFeatures: ProFeature[] = [
      'unlimited-tasks',
      'unlimited-habits',
      'unlimited-notes',
      'integrations',
      'analytics-advanced',
      'journal-rich',
      'goals-milestones',
      'export',
      'ai-briefing',
      'global-search',
      'custom-accent',
      'finance-advanced',
      'gamification-advanced',
    ];
    if (proFeatures.includes(feature)) return isPro;
    return true;
  },

  loadPlan: async () => {
    const { user, isGuest } = useAuthStore.getState();
    if (!user || isGuest || !isSupabaseConfigured) return;

    try {
      const { data, error } = await supabase!
        .from('users')
        .select('plan, stripe_customer_id, stripe_subscription_id, plan_expires_at')
        .eq('id', user.id)
        .single();

      if (!error && data) {
        set({
          plan: (data.plan as PlanType) || 'free',
          stripeCustomerId: data.stripe_customer_id || null,
          stripeSubscriptionId: data.stripe_subscription_id || null,
          planExpiresAt: data.plan_expires_at || null,
        });
      }
    } catch (e) {
      console.error('[proStore] Error loading plan:', e);
    }
  },

  startCheckout: async (billingCycle) => {
    const { user, isGuest, session } = useAuthStore.getState();
    if (!user || isGuest) {
      set({ error: 'Please sign in to upgrade to Pro.' });
      return;
    }

    if (!STRIPE_PK) {
      set({ error: 'Stripe is not configured. Please add VITE_STRIPE_PUBLISHABLE_KEY to your .env file.' });
      return;
    }

    const priceId = billingCycle === 'monthly' ? MONTHLY_PRICE_ID : YEARLY_PRICE_ID;
    if (!priceId) {
      set({ error: `Stripe price ID for ${billingCycle} is not configured in .env.` });
      return;
    }

    set({ checkoutLoading: true, error: null });

    try {
      // Call Supabase Edge Function to create a Checkout Session
      const { data, error } = await supabase!.functions.invoke('create-checkout-session', {
        body: {
          priceId,
          userId: user.id,
          userEmail: user.email,
          successUrl: `${window.location.origin}/settings?checkout=success`,
          cancelUrl: `${window.location.origin}/pricing`,
        },
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
      });

      if (error) throw error;

      // The Edge Function returns a Stripe-hosted checkout URL
      if (data.url) {
        window.location.href = data.url;
      } else if (data.sessionId) {
        // Fallback: load Stripe.js and redirect
        const stripe = await loadStripe(STRIPE_PK);
        if (!stripe) throw new Error('Stripe failed to load.');
        const result = await (stripe as any).redirectToCheckout({ sessionId: data.sessionId });
        if (result?.error) throw result.error;
      } else {
        throw new Error('No checkout URL returned from server.');
      }
    } catch (e: any) {
      console.error('[proStore] Checkout error:', e);
      set({ error: e?.message || 'Failed to start checkout. Please try again.' });
    } finally {
      set({ checkoutLoading: false });
    }
  },

  openBillingPortal: async () => {
    const { user, isGuest, session } = useAuthStore.getState();
    if (!user || isGuest) return;

    set({ portalLoading: true, error: null });

    try {
      const { data, error } = await supabase!.functions.invoke('create-portal-session', {
        body: {
          userId: user.id,
          returnUrl: `${window.location.origin}/settings`,
        },
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
      });

      if (error) throw error;
      window.location.href = data.url;
    } catch (e: any) {
      console.error('[proStore] Billing portal error:', e);
      set({ error: e?.message || 'Failed to open billing portal. Please try again.' });
    } finally {
      set({ portalLoading: false });
    }
  },

  _devSetPlan: (plan) => set({ plan }),
}));
