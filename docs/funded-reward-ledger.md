# Funded reward ledger

## Accounting rules

- Goal Diggers' intended revenue metric is app-wide monetizable engagement measured by its own substrate. It is not an operator-funded reward pool, player transfer, or squad draft/release action.
- Only cleared net revenue or a reconciled treasury reserve can fund the shared reward pool.
- Funding and user allocations are recorded in USD minor units (`amountMinor`, exponent 2) and use immutable event documents with unique references.
- Allocations are operator-authorized and cannot exceed the funded pool balance.
- Allocated rewards increase both `coins` and `fundedCoins`. Withdrawal now uses available USD earnings first and then the visible `coins` balance at the configured conversion rate; it no longer requires a separate conversion of `fundedCoins`.
- A conversion burns only funded coins and credits the same USD cents to `availableEarningsMinor`. Conversion does not initiate a withdrawal or on-chain transfer.
- When a withdrawal consumes coins, the Firestore transaction debits those coins, reserves the equivalent USD ledger amount, and creates a `COIN_WITHDRAWAL_RESERVATION` entry. Rejection releases the reserved USD value; it does not recreate the already-converted coins.
- Draft/release/clear reward minting has been removed. Operator allocation from a shared pool remains a separate implementation path and is not the intended app-wide engagement revenue calculation. Do not treat it as the owner's earnings policy.
- The API records authenticated forum posts, replies, and challenge actions as engagement measurements. These counters do not create earnings by themselves. For the initial allocation rule, one qualifying unit is one unique, successfully saved forum post or reply; challenge actions and all player/squad/roster operations are excluded.
- Engagement allocation rule: for a closed UTC month, allocate the actual funded pool in proportion to each user's qualifying server-verified engagement units. Calculate each share in integer USD minor units; distribute leftover cents by largest fractional remainder, breaking ties by user ID. One allocated cent becomes one coin, consistent with the existing 100-coins-per-dollar conversion. A zero-activity pool remains unallocated. This is not a fixed coin award per action and has no daily cap.
- Example: if the actual funded pool is $100 and two users have 250 and 750 qualifying units, their shares are $25 and $75, or 2,500 and 7,500 coins. The pool amount is a hypothetical illustration, not a claim about actual revenue or balances.
- `src/engagement-allocation.ts` implements deterministic arithmetic. `POST /api/rewards/allocate-engagement-period` applies it to the period's cleared-net-revenue pool and credits each wallet and ledger idempotently; partial runs can be retried. Treasury-reserve funding is not eligible for this engagement pool. The route is an operator-triggered monthly close, not a scheduled job.
- The current verified event feed is community-only. One unit is one successfully saved post or reply; it is a deliberately narrow first implementation, not a claim that every app surface is measured. A period with no eligible actions returns its revenue to the same period pool without minting coins. The route must only be invoked after that period's cleared-net-revenue reconciliation is complete.

## API

Set `REWARD_RECONCILIATION_TOKEN` only in the API service's secret environment. Keep it out of clients and logs.

### Reconcile received funds

`POST /api/rewards/fund` with `X-Reward-Reconciliation-Token`:

```json
{
  "referenceId": "receipt_2026_0001",
  "amountMinor": 10000,
  "sourceType": "cleared_net_revenue",
  "sourceReference": "accounting-receipt-0001",
  "engagementPeriod": "2026-09"
}
```

Amounts are cents: `10000` is USD 100.00. `engagementPeriod` is the closed UTC month whose cleared first-party revenue this receipt represents. Cleared-net-revenue funding requires this field and adds the amount to that month's engagement pool; treasury reserve funding is kept out of the engagement pool. Use a stable `referenceId`; repeating the exact request is idempotent, while reusing it with different values is rejected.

### Close a funded engagement month

`POST /api/rewards/allocate-engagement-period` with `X-Reward-Reconciliation-Token`:

```json
{ "period": "2026-09" }
```

Only a closed UTC month is accepted. The settlement reserves that period's actual cleared-net-revenue pool, computes shares from saved posts and replies, and writes each coin credit and earnings-ledger entry in one Firestore transaction. A stable period ID and deterministic per-user ledger IDs make retries safe. The operator should run this after all closed-month revenue has been reconciled.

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
  "coinsToConvert": 300,
  "idempotencyKey": "conversion_2026_0001"
}
```

The authenticated transaction checks that the user has both enough coins and enough funded coins, applies the 300-credit minimum, debits those credits, and credits 300 USD cents ($3.00) to the existing available-earnings ledger. The withdrawal request has its own $3.00 minimum and remains a separate step.

## Operational setup

1. Add a high-entropy `REWARD_RECONCILIATION_TOKEN` secret to the API host. Without it, operator routes intentionally return 404.
2. Deploy the API and Hosting build.
3. Verify test-account wallet reads and unauthenticated route protection.
4. Reconcile actual receipts before allocating any credits. Never use a UI metric or unverified balance as a funding source.
5. Do not run withdrawal submission or chain settlement as part of these steps.
