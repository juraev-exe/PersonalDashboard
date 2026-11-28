// ============================================
// Supabase Edge Function: stripe-webhook
// Deploy: supabase functions deploy stripe-webhook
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

  // Log the event first
  await supabase.from('stripe_events').insert({
    id: event.id,
    type: event.type,
    data: event.data,
  });

  try {
    switch (event.type) {
      // ── Payment succeeded → upgrade to Pro ────────────────────────────────
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        let userId = session.metadata?.supabase_user_id;

        // Fetch subscription to get current_period_end and fallback metadata
        let expiresAt: string | null = null;
        if (session.subscription) {
          const sub = await stripe.subscriptions.retrieve(session.subscription as string);
          expiresAt = new Date((sub.current_period_end ?? 0) * 1000).toISOString();
          if (!userId) {
            userId = sub.metadata?.supabase_user_id;
          }
        }

        if (!userId) {
          console.error('[stripe-webhook] No supabase_user_id in session or subscription metadata');
          break;
        }

        await supabase.from('users').update({
          plan: 'pro',
          stripe_customer_id: session.customer,
          stripe_subscription_id: session.subscription,
          plan_expires_at: expiresAt,
        }).eq('id', userId);

        console.log(`[stripe-webhook] Upgraded user ${userId} to Pro`);
        break;
      }

      // ── Subscription renewed → update expiry ──────────────────────────────
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = invoice.subscription as string;
        if (!subId) break;

        const sub = await stripe.subscriptions.retrieve(subId);
        const userId = sub.metadata?.supabase_user_id;
        if (!userId) break;

        const expiresAt = new Date((sub.current_period_end ?? 0) * 1000).toISOString();
        await supabase.from('users').update({
          plan: 'pro',
          plan_expires_at: expiresAt,
        }).eq('id', userId);

        console.log(`[stripe-webhook] Renewed Pro for user ${userId}, expires ${expiresAt}`);
        break;
      }

      // ── Subscription cancelled → downgrade ────────────────────────────────
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id;
        if (!userId) break;

        await supabase.from('users').update({
          plan: 'free',
          stripe_subscription_id: null,
          plan_expires_at: null,
        }).eq('id', userId);

        console.log(`[stripe-webhook] Downgraded user ${userId} to Free`);
        break;
      }

      // ── Payment failed → log (could also send email) ───────────────────────
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        console.warn(`[stripe-webhook] Payment failed for customer ${invoice.customer}`);
        break;
      }

      // ── Subscription updated → refresh expiry ─────────────────────────────
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id;
        if (!userId) break;

        const isActive = sub.status === 'active' || sub.status === 'trialing';
        const expiresAt = new Date((sub.current_period_end ?? 0) * 1000).toISOString();

        await supabase.from('users').update({
          plan: isActive ? 'pro' : 'free',
          plan_expires_at: isActive ? expiresAt : null,
        }).eq('id', userId);

        console.log(`[stripe-webhook] Updated sub for user ${userId}: status=${sub.status}`);
        break;
      }

      default:
        console.log(`[stripe-webhook] Unhandled event type: ${event.type}`);
    }
  } catch (err: any) {
    console.error(`[stripe-webhook] Handler error for ${event.type}:`, err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), { status: 200 });
});
