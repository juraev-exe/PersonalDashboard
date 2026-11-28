import { describe, it, expect, beforeEach } from 'vitest';
import { useProStore } from './proStore';

describe('proStore', () => {
  beforeEach(() => {
    useProStore.getState().resetPlan();
  });

  it('initializes with free plan', () => {
    const state = useProStore.getState();
    expect(state.plan).toBe('free');
    expect(state.isPro()).toBe(false);
    expect(state.hasFeature('unlimited-tasks')).toBe(false);
  });

  it('correctly reports isPro for active subscription', () => {
    useProStore.getState()._devSetPlan('pro');
    expect(useProStore.getState().isPro()).toBe(true);
    expect(useProStore.getState().hasFeature('unlimited-tasks')).toBe(true);
    expect(useProStore.getState().hasFeature('global-search')).toBe(true);
  });

  it('respects plan expiration dates', () => {
    const pastDate = new Date(Date.now() - 1000 * 60 * 60).toISOString();
    useProStore.setState({ plan: 'pro', planExpiresAt: pastDate });
    expect(useProStore.getState().isPro()).toBe(false);

    const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
    useProStore.setState({ plan: 'pro', planExpiresAt: futureDate });
    expect(useProStore.getState().isPro()).toBe(true);
  });

  it('syncs plan information from user object', () => {
    const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
    useProStore.getState().syncFromUser({
      plan: 'pro',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_456',
      planExpiresAt: futureDate,
    });

    const state = useProStore.getState();
    expect(state.plan).toBe('pro');
    expect(state.stripeCustomerId).toBe('cus_123');
    expect(state.stripeSubscriptionId).toBe('sub_456');
    expect(state.isPro()).toBe(true);
  });

  it('resets to free plan on resetPlan', () => {
    useProStore.getState()._devSetPlan('pro');
    expect(useProStore.getState().isPro()).toBe(true);

    useProStore.getState().resetPlan();
    expect(useProStore.getState().plan).toBe('free');
    expect(useProStore.getState().isPro()).toBe(false);
  });
});
