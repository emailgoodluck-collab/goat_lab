import test from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../netlify/functions/stripe-wallet.js';

test('stripe-wallet: returns wallet state on GET', async () => {
  const res = await handler({
    httpMethod: 'GET',
    queryStringParameters: { walletId: 'stripe_wallet_primary' },
  });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, true);
  assert.equal(body.walletId, 'stripe_wallet_primary');
  assert.ok('cards' in body);
  assert.ok(Array.isArray(body.payments));
});

test('stripe-wallet: issues virtual card for VISA on POST ISSUE_CARD', async () => {
  const res = await handler({
    httpMethod: 'POST',
    body: JSON.stringify({
      action: 'ISSUE_CARD',
      walletId: 'stripe_wallet_primary',
      networkBrand: 'VISA',
      cardholderName: 'Michael Architect',
      cardholderEmail: 'billing@domain.com',
      spendingLimitCents: 25000,
      currency: 'usd',
      idempotencyKey: `prov_test_${Date.now()}`,
    }),
  });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, true);
  assert.equal(body.networkBrand, 'VISA');
  assert.ok(body.cardId.startsWith('ic_'));
  assert.equal(body.last4, '4242');
  assert.equal(body.spendingLimitCents, 25000);
  assert.equal(body.status, 'ACTIVE');
});

test('stripe-wallet: issues virtual card for MASTERCARD on POST ISSUE_CARD', async () => {
  const res = await handler({
    httpMethod: 'POST',
    body: JSON.stringify({
      action: 'ISSUE_CARD',
      walletId: 'stripe_wallet_primary',
      networkBrand: 'MASTERCARD',
      cardholderName: 'Michael Architect',
      cardholderEmail: 'billing@domain.com',
      spendingLimitCents: 50000,
      currency: 'usd',
      idempotencyKey: `prov_test_mc_${Date.now()}`,
    }),
  });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, true);
  assert.equal(body.networkBrand, 'MASTERCARD');
  assert.ok(body.cardId.startsWith('ic_'));
  assert.equal(body.last4, '5555');
  assert.equal(body.spendingLimitCents, 50000);
  assert.equal(body.status, 'ACTIVE');
});

test('stripe-wallet: records bill payment on POST PAY_BILL', async () => {
  const res = await handler({
    httpMethod: 'POST',
    body: JSON.stringify({
      action: 'PAY_BILL',
      walletId: 'stripe_wallet_primary',
      billerCategory: 'UTILITY',
      billerProvider: 'ConEdison',
      subscriberAccount: 'ACC-883921',
      amountCents: 12550,
      currency: 'usd',
      idempotencyKey: `bill_test_${Date.now()}`,
    }),
  });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, true);
  assert.ok(body.paymentId.startsWith('pay_'));
  assert.equal(body.status, 'COMPLETED');
  assert.equal(body.amountCents, 12550);
  assert.equal(body.billerProvider, 'ConEdison');
});

test('stripe-wallet: rejects unknown action with 400', async () => {
  const res = await handler({
    httpMethod: 'POST',
    body: JSON.stringify({
      action: 'INVALID_ACTION',
    }),
  });
  assert.equal(res.statusCode, 400);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, false);
  assert.equal(body.error, 'UNKNOWN_ACTION');
});

test('stripe-wallet: rejects invalid method with 405', async () => {
  const res = await handler({
    httpMethod: 'DELETE',
    body: '{}',
  });
  assert.equal(res.statusCode, 405);
  const body = JSON.parse(res.body);
  assert.equal(body.error, 'METHOD_NOT_ALLOWED');
});
