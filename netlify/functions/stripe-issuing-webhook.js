import Stripe from 'stripe';
import { Pool } from '@neondatabase/serverless';

const WALLET_ANCHOR = '4AB1u2f16V1Vno2fzN4GTN41MTSWjW4E3ViN4bg3qA4m';

function json(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

function getRawBody(event) {
  if (!event.body) return '';
  return event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!stripeKey || !webhookSecret) {
    return json(500, { ok: false, error: 'STRIPE_WEBHOOK_ENV_MISSING' });
  }

  const sigHeader =
    event.headers['stripe-signature'] || event.headers['Stripe-Signature'] || '';
  if (!sigHeader) {
    return json(400, { ok: false, error: 'MISSING_STRIPE_SIGNATURE' });
  }

  const stripe = new Stripe(stripeKey, { apiVersion: '2024-12-18.acacia' });
  const rawBody = getRawBody(event);

  let stripeEvent;
  try {
    stripeEvent = stripe.webhooks.constructEvent(rawBody, sigHeader, webhookSecret);
  } catch (err) {
    return json(400, {
      ok: false,
      error: 'WEBHOOK_SIGNATURE_VERIFICATION_FAILED',
      message: err instanceof Error ? err.message : 'Invalid signature',
    });
  }

  const dbUrl = (process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || '').trim();
  const pool = dbUrl ? new Pool({ connectionString: dbUrl }) : null;

  try {
    if (stripeEvent.type === 'issuing_authorization.request') {
      const auth = stripeEvent.data.object;
      const requestedAmountCents = Number(
        auth.pending_request?.amount ?? auth.amount ?? 0
      );
      const stripeCardId = auth.card?.id || auth.card;

      let approved = requestedAmountCents > 0;
      let spendingLimitCents = null;

      if (pool && stripeCardId) {
        const cardRes = await pool.query(
          `SELECT card_record_id, wallet_id, spending_limit_cents, status
           FROM wallet_virtual_cards
           WHERE stripe_card_id = $1`,
          [stripeCardId]
        );
        const cardRow = cardRes.rows[0];
        if (!cardRow || cardRow.status !== 'ACTIVE') {
          approved = false;
        } else {
          spendingLimitCents = Number(cardRow.spending_limit_cents);
          approved = requestedAmountCents > 0 && requestedAmountCents <= spendingLimitCents;
        }
      }

      if (pool) {
        await pool.query(
          `INSERT INTO wallet_bill_payments
             (payment_id, wallet_id, payment_rail, biller_category, biller_provider, subscriber_account, amount_cents, currency, idempotency_key, provider_reference, status)
           VALUES ($1, $2, 'VISA_CARD', 'OVERSEAS', $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [
            `auth_${auth.id}`,
            auth.metadata?.walletId || 'stripe_wallet_primary',
            auth.merchant_data?.name || 'Stripe Card Merchant',
            stripeCardId || 'unknown_card',
            Math.max(0, requestedAmountCents),
            auth.currency || 'usd',
            `webhook_${stripeEvent.id}`,
            auth.id,
            approved ? 'COMPLETED' : 'FAILED',
          ]
        );
      }

      // Synchronous response expected by Stripe Issuing real-time authorization
      return json(200, {
        approved,
        metadata: {
          settlementWallet: WALLET_ANCHOR,
          eventId: stripeEvent.id,
        },
      });
    }

    if (
      stripeEvent.type === 'issuing_authorization.created' ||
      stripeEvent.type === 'issuing_authorization.updated' ||
      stripeEvent.type === 'issuing_transaction.created'
    ) {
      const obj = stripeEvent.data.object;
      if (pool) {
        await pool.query(
          `INSERT INTO wallet_bill_payments
             (payment_id, wallet_id, payment_rail, biller_category, biller_provider, subscriber_account, amount_cents, currency, idempotency_key, provider_reference, status)
           VALUES ($1, $2, 'MASTERCARD_CARD', 'OVERSEAS', $3, $4, $5, $6, $7, $8, 'COMPLETED')
           ON CONFLICT (idempotency_key) DO UPDATE SET status = 'COMPLETED'`,
          [
            `evt_${obj.id}`,
            obj.metadata?.walletId || 'stripe_wallet_primary',
            obj.merchant_data?.name || 'Stripe Issuing Settlement',
            obj.card?.id || obj.card || 'stripe_card',
            Math.max(0, Number(obj.amount || 0)),
            obj.currency || 'usd',
            `evt_${stripeEvent.id}`,
            obj.id,
          ]
        );
      }
      return json(200, { ok: true, received: stripeEvent.type });
    }

    return json(200, { ok: true, ignored: stripeEvent.type });
  } catch (err) {
    return json(500, {
      ok: false,
      error: 'WEBHOOK_PROCESSING_ERROR',
      message: err instanceof Error ? err.message : 'Webhook failed',
    });
  }
}
