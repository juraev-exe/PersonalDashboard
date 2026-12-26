import { beforeEach, describe, expect, it, vi } from 'vitest';

// The webhook runs on Deno, so its Deno and esm.sh parts are replaced here.
type Row = Record<string, unknown>;

const db = {
  users: [] as Row[],
  stripe_events: [] as Row[],
  failNextUserUpdate: false,
};
const retrieveSubscription = vi.fn();
let handler: (req: Request) => Promise<Response>;

/** Like supabase-js: a failed query resolves with `error`, it does not throw. */
function from(table: 'users' | 'stripe_events') {
  const filters: ((row: Row) => boolean)[] = [];
  let values: Row | null = null;
  const matching = () => db[table].filter((row) => filters.every((matches) => matches(row)));

  const query = {
    select: () => query,
    update: (next: Row) => {
      values = next;
      return query;
    },
    eq: (column: string, value: unknown) => {
      filters.push((row) => row[column] === value);
      return query;
    },
    or: (conditions: string) => {
      const tests = conditions.split(',').map((condition) => condition.split('.'));
      filters.push((row) =>
        tests.some(([column, op, value]) =>
          op === 'is' ? row[column] === null : row[column] === value,
        ),
      );
      return query;
    },
    maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
    insert: async (row: Row) => {
      db[table].push(row);
      return { error: null };
    },
    then: (resolve: (result: { error: { message: string } | null }) => void) => {
      if (db.failNextUserUpdate) {
        db.failNextUserUpdate = false;
        return resolve({ error: { message: 'database unavailable' } });
      }
      matching().forEach((row) => Object.assign(row, values));
      resolve({ error: null });
    },
  };
  return query;
}

vi.mock('https://esm.sh/stripe@14.21.0?target=deno', () => ({
  default: class {
    static createFetchHttpClient() {}
    webhooks = { constructEventAsync: async (body: string) => JSON.parse(body) };
    subscriptions = { retrieve: retrieveSubscription };
  },
}));
vi.mock('https://esm.sh/@supabase/supabase-js@2', () => ({ createClient: () => ({ from }) }));

// A glob import keeps the Deno file out of this project's typecheck.
const [loadWebhook] = Object.values(
  import.meta.glob('../../../supabase/functions/stripe-webhook/index.ts'),
);

const PERIOD_END = 1_900_000_000;
const EXPIRES_AT = new Date(PERIOD_END * 1000).toISOString();

const subscription = (id: string, status: string) => ({
  id,
  status,
  customer: 'cus_1',
  current_period_end: PERIOD_END,
  metadata: { supabase_user_id: 'user-1' },
});

const checkoutCompleted = {
  id: 'evt_checkout',
  type: 'checkout.session.completed',
  data: {
    object: { customer: 'cus_1', subscription: 'sub_1', metadata: { supabase_user_id: 'user-1' } },
  },
};

const subscriptionDeleted = (id: string) => ({
  id: `evt_deleted_${id}`,
  type: 'customer.subscription.deleted',
  data: { object: subscription(id, 'canceled') },
});

const deliver = (event: unknown) =>
  handler(
    new Request('https://example.test/stripe-webhook', {
      method: 'POST',
      headers: { 'stripe-signature': 'test' },
      body: JSON.stringify(event),
    }),
  );

const user = () => db.users[0];

beforeEach(async () => {
  db.users = [
    {
      id: 'user-1',
      plan: 'free',
      stripe_customer_id: null,
      stripe_subscription_id: null,
      plan_expires_at: null,
    },
  ];
  db.stripe_events = [];
  db.failNextUserUpdate = false;
  retrieveSubscription.mockReset();
  retrieveSubscription.mockImplementation(async (id: string) => subscription(id, 'active'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});

  vi.stubGlobal('Deno', {
    env: { get: () => 'test' },
    serve: (next: typeof handler) => {
      handler = next;
    },
  });
  vi.resetModules();
  await loadWebhook();
});

describe('stripe-webhook', () => {
  it('gives Pro on the retry when the first save fails', async () => {
    db.failNextUserUpdate = true;

    expect((await deliver(checkoutCompleted)).status).toBe(500);
    expect(user().plan).toBe('free');

    expect((await deliver(checkoutCompleted)).status).toBe(200);
    expect(user()).toMatchObject({
      plan: 'pro',
      stripe_customer_id: 'cus_1',
      stripe_subscription_id: 'sub_1',
      plan_expires_at: EXPIRES_AT,
    });
  });

  it('gives Pro on the retry when Stripe could not be reached at first', async () => {
    retrieveSubscription.mockRejectedValueOnce(new Error('timeout'));

    expect((await deliver(checkoutCompleted)).status).toBe(500);
    expect((await deliver(checkoutCompleted)).status).toBe(200);
    expect(user().plan).toBe('pro');
  });

  it('handles an event only once after it succeeds', async () => {
    await deliver(checkoutCompleted);
    expect((await deliver(checkoutCompleted)).status).toBe(200);

    expect(retrieveSubscription).toHaveBeenCalledTimes(1);
    expect(db.stripe_events).toHaveLength(1);
  });

  it('does not give Pro back when a late retry arrives after cancelling', async () => {
    retrieveSubscription.mockResolvedValue(subscription('sub_1', 'canceled'));

    expect((await deliver(checkoutCompleted)).status).toBe(200);
    expect(user().plan).toBe('free');
  });

  it('returns to Free when the subscription ends', async () => {
    await deliver(checkoutCompleted);
    retrieveSubscription.mockResolvedValue(subscription('sub_1', 'canceled'));

    await deliver(subscriptionDeleted('sub_1'));
    expect(user()).toMatchObject({
      plan: 'free',
      stripe_subscription_id: null,
      plan_expires_at: null,
    });
  });

  it('keeps Pro when an older subscription ends', async () => {
    await deliver(checkoutCompleted);
    retrieveSubscription.mockResolvedValue(subscription('sub_old', 'canceled'));

    await deliver(subscriptionDeleted('sub_old'));
    expect(user()).toMatchObject({ plan: 'pro', stripe_subscription_id: 'sub_1' });
  });
});
