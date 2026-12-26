// ============================================
// Supabase Edge Function: stripe-webhook
// Deploy: supabase functions deploy stripe-webhook --no-verify-jwt
// (Stripe sends no Supabase login; the signature check below protects this function)
// ============================================
// deno-lint-ignore-file no-explicit-any

import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
});

const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;

Deno.serve(async (req) => {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return new Response('Missing stripe-signature header', { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  // Idempotency check
  const { data: existing } = await supabase
    .from('stripe_events')
    .select('id')
    .eq('id', event.id)
    .maybeSingle();

  if (existing) {
    console.log(`[stripe-webhook] Already processed event ${event.id}, skipping.`);
    return new Response(JSON.stringify({ received: true }), { status: 200 });
  }

  // Saves the plan from the subscription as it is in Stripe now. Events can arrive late, twice or
  // out of order, so the copy inside the event may be out of date.
  async function syncPlan(subscriptionId: string, sessionUserId?: string) {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const userId = sub.metadata?.supabase_user_id || sessionUserId;
    if (!userId) {
      console.error(`[stripe-webhook] No supabase_user_id for subscription ${sub.id}`);
      return;
    }

    const isActive = sub.status === 'active' || sub.status === 'trialing';
    let update = supabase.from('users').update(
      isActive
        ? {
            plan: 'pro',
            stripe_customer_id: sub.customer,
            stripe_subscription_id: sub.id,
            plan_expires_at: new Date(sub.current_period_end * 1000).toISOString(),
          }
        : { plan: 'free', stripe_subscription_id: null, plan_expires_at: null },
    ).eq('id', userId);

    // An old subscription ending must not take Pro away from a newer one
    if (!isActive) {
      update = update.or(`stripe_subscription_id.is.null,stripe_subscription_id.eq.${sub.id}`);
    }

    // supabase-js returns errors instead of throwing them
    const { error } = await update;
    if (error) throw new Error(`Could not save the plan for user ${userId}: ${error.message}`);

    console.log(`[stripe-webhook] Synced user ${userId}: status=${sub.status}`);
  }

  try {
    switch (event.type) {
      // ── Checkout finished → upgrade to Pro ────────────────────────────────
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (!session.subscription) break;
        await syncPlan(session.subscription as string, session.metadata?.supabase_user_id);
        break;
      }

      // ── Subscription renewed → update expiry ──────────────────────────────
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        if (!invoice.subscription) break;
        await syncPlan(invoice.subscription as string);
        break;
      }

      // ── Subscription changed or cancelled → refresh plan and expiry ───────
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        await syncPlan((event.data.object as Stripe.Subscription).id);
        break;
      }

      // ── Payment failed → log (could also send email) ───────────────────────
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        console.warn(`[stripe-webhook] Payment failed for customer ${invoice.customer}`);
        break;
      }

      default:
        console.log(`[stripe-webhook] Unhandled event type: ${event.type}`);
    }
  } catch (err: any) {
    console.error(`[stripe-webhook] Handler error for ${event.type}:`, err);
    // The event is not recorded, so Stripe's retry runs it again
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }

  // Record the event only now that it is done. If this fails, a repeat is harmless.
  const { error: logError } = await supabase.from('stripe_events').insert({
    id: event.id,
    type: event.type,
    data: event.data,
  });
  if (logError) console.error(`[stripe-webhook] Could not record ${event.id}:`, logError.message);

  return new Response(JSON.stringify({ received: true }), { status: 200 });
});
