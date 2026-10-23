# Funded reward ledger

## Accounting rules

- Activity, fantasy points, and engagement are allocation signals, not money.
- Only cleared net revenue or a reconciled treasury reserve can fund the shared reward pool.
- Funding and user allocations are recorded in USD minor units (`amountMinor`, exponent 2) and use immutable event documents with unique references.
- Allocations are operator-authorized and cannot exceed the funded pool balance.
- Allocated rewards increase both `coins` and `fundedCoins`; existing unfunded coins are not withdrawable.
- A conversion burns only funded coins and credits the same USD cents to `availableEarningsMinor`. Conversion does not initiate a withdrawal or on-chain transfer.
- The automatic participant-pool percentage and activity formula are intentionally not selected. Until defined, operators must not allocate a pool based only on engagement.

## API

Set `REWARD_RECONCILIATION_TOKEN` only in the API service's secret environment. Keep it out of clients and logs.

### Reconcile received funds

`POST /api/rewards/fund` with `X-Reward-Reconciliation-Token`:

```json
{
  "referenceId": "receipt_2026_0001",
  "amountMinor": 10000,
  "sourceType": "cleared_net_revenue",
  "sourceReference": "accounting-receipt-0001"
}
```

Amounts are cents: `10000` is USD 100.00. Use a stable `referenceId`; repeating the exact request is idempotent, while reusing it with different values is rejected.

### Allocate a funded reward

`POST /api/rewards/allocate` with the same reconciliation header:

```json
{
  "referenceId": "campaign_2026_week_01_manager_uid",
  "userId": "firebase-user-uid",
  "amountMinor": 1000,
  "allocationBasis": "weekly_points:125"
}
```

This example allocates USD 10.00 (1,000 cents), represented as 1,000 credits at 100 credits per USD. The transaction atomically debits the funded pool, credits the user's wallet, and records allocation and user-ledger events.

### Convert funded coins

Authenticated `POST /api/fantasy/me/convert-coins`:

```json
{
  "coinsToConvert": 1000,
  "idempotencyKey": "conversion_2026_0001"
}
```

The authenticated transaction checks that the user has both enough coins and enough funded coins, applies the 1,000-credit minimum, debits those credits, and credits 1,000 USD cents ($10.00) to the existing withdrawal ledger. The withdrawal flow remains separate.

## Operational setup

1. Add a high-entropy `REWARD_RECONCILIATION_TOKEN` secret to the API host. Without it, operator routes intentionally return 404.
2. Deploy the API and Hosting build.
3. Verify test-account wallet reads and unauthenticated route protection.
4. Reconcile actual receipts before allocating any credits. Never use a UI metric or unverified balance as a funding source.
5. Do not run withdrawal submission or chain settlement as part of these steps.
