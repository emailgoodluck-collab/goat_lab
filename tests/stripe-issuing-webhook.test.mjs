import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { handler } from '../netlify/functions/stripe-issuing-webhook.js';

test('stripe-issuing-webhook: rejects non-POST requests with 405', async () => {
  const res = await handler({
    httpMethod: 'GET',
    headers: {},
  });
  assert.equal(res.statusCode, 405);
  const body = JSON.parse(res.body);
  assert.equal(body.error, 'METHOD_NOT_ALLOWED');
});

test('stripe-issuing-webhook: rejects missing environment variables with 500', async () => {
  const origKey = process.env.STRIPE_SECRET_KEY;
  const origSec = process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_WEBHOOK_SECRET;

  try {
    const res = await handler({
      httpMethod: 'POST',
      headers: {},
    });
    assert.equal(res.statusCode, 500);
    const body = JSON.parse(res.body);
    assert.equal(body.error, 'STRIPE_WEBHOOK_ENV_MISSING');
  } finally {
    if (origKey) process.env.STRIPE_SECRET_KEY = origKey;
    if (origSec) process.env.STRIPE_WEBHOOK_SECRET = origSec;
  }
});

test('stripe-issuing-webhook: rejects missing signature header with 400', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake';

  const res = await handler({
    httpMethod: 'POST',
    headers: {},
    body: JSON.stringify({ type: 'test' }),
  });
  assert.equal(res.statusCode, 400);
  const body = JSON.parse(res.body);
  assert.equal(body.error, 'MISSING_STRIPE_SIGNATURE');
});

test('stripe-issuing-webhook: rejects invalid signature with 400', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake';

  const res = await handler({
    httpMethod: 'POST',
    headers: { 'stripe-signature': 't=123,v1=invalidsig' },
    body: JSON.stringify({ type: 'test' }),
  });
  assert.equal(res.statusCode, 400);
  const body = JSON.parse(res.body);
  assert.equal(body.error, 'WEBHOOK_SIGNATURE_VERIFICATION_FAILED');
});

test('stripe-issuing-webhook: handles issuing_authorization.request with valid signature', async () => {
  const testSecretKey = 'sk_test_fake12345';
  const testWebhookSecret = 'whsec_test_secret_12345';
  process.env.STRIPE_SECRET_KEY = testSecretKey;
  process.env.STRIPE_WEBHOOK_SECRET = testWebhookSecret;

  const stripe = new Stripe(testSecretKey, { apiVersion: '2024-12-18.acacia' });
  const payload = {
    id: 'evt_test_auth_req',
    object: 'event',
    type: 'issuing_authorization.request',
    data: {
      object: {
        id: 'iauth_test_123',
        amount: 2500,
        currency: 'usd',
        card: { id: 'ic_test_card_123' },
        merchant_data: { name: 'Acme International' },
        metadata: { walletId: 'stripe_wallet_primary' },
      },
    },
  };

  const rawBody = JSON.stringify(payload);
  const sigHeader = stripe.webhooks.generateTestHeaderString({
    payload: rawBody,
    secret: testWebhookSecret,
  });

  const res = await handler({
    httpMethod: 'POST',
    headers: { 'stripe-signature': sigHeader },
    body: rawBody,
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.approved, true);
  assert.equal(body.metadata.settlementWallet, '4AB1u2f16V1Vno2fzN4GTN41MTSWjW4E3ViN4bg3qA4m');
  assert.equal(body.metadata.eventId, 'evt_test_auth_req');
});

test('stripe-issuing-webhook: handles issuing_transaction.created event', async () => {
  const testSecretKey = 'sk_test_fake12345';
  const testWebhookSecret = 'whsec_test_secret_12345';
  process.env.STRIPE_SECRET_KEY = testSecretKey;
  process.env.STRIPE_WEBHOOK_SECRET = testWebhookSecret;

  const stripe = new Stripe(testSecretKey, { apiVersion: '2024-12-18.acacia' });
  const payload = {
    id: 'evt_test_tx_created',
    object: 'event',
    type: 'issuing_transaction.created',
    data: {
      object: {
        id: 'itx_test_456',
        amount: 5000,
        currency: 'usd',
        card: 'ic_test_card_123',
        merchant_data: { name: 'Cloud SaaS Provider' },
        metadata: { walletId: 'stripe_wallet_primary' },
      },
    },
  };

  const rawBody = JSON.stringify(payload);
  const sigHeader = stripe.webhooks.generateTestHeaderString({
    payload: rawBody,
    secret: testWebhookSecret,
  });

  const res = await handler({
    httpMethod: 'POST',
    headers: { 'stripe-signature': sigHeader },
    body: rawBody,
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, true);
  assert.equal(body.received, 'issuing_transaction.created');
});

test('stripe-issuing-webhook: handles unrecognized events gracefully', async () => {
  const testSecretKey = 'sk_test_fake12345';
  const testWebhookSecret = 'whsec_test_secret_12345';
  process.env.STRIPE_SECRET_KEY = testSecretKey;
  process.env.STRIPE_WEBHOOK_SECRET = testWebhookSecret;

  const stripe = new Stripe(testSecretKey, { apiVersion: '2024-12-18.acacia' });
  const payload = {
    id: 'evt_test_other',
    object: 'event',
    type: 'customer.created',
    data: { object: { id: 'cus_123' } },
  };

  const rawBody = JSON.stringify(payload);
  const sigHeader = stripe.webhooks.generateTestHeaderString({
    payload: rawBody,
    secret: testWebhookSecret,
  });

  const res = await handler({
    httpMethod: 'POST',
    headers: { 'stripe-signature': sigHeader },
    body: rawBody,
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, true);
  assert.equal(body.ignored, 'customer.created');
});
