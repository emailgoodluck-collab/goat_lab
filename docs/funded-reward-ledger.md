# Funded reward ledger

## Accounting rules

- Goal Diggers' intended revenue metric is app-wide monetizable engagement measured by its own substrate. It is not an operator-funded reward pool, player transfer, or squad draft/release action.
- Authenticated app navigation and interface events credit one coin and one funded coin per accepted event. The API derives the UID from Firebase authentication, restricts event types, and uses a unique event UUID for idempotent wallet and immutable ledger writes. Fantasy roster operations do not qualify. Client-reported events are not independent proof of monetizable revenue.
- Only cleared net revenue or a reconciled treasury reserve can fund the shared reward pool.
- Funding and user allocations are recorded in USD minor units (`amountMinor`, exponent 2) and use immutable event documents with unique references.
- Allocations are operator-authorized and cannot exceed the funded pool balance.
- Allocated rewards increase both `coins` and `fundedCoins`. Withdrawals reserve available USD earnings only; coins must be converted first through the authenticated conversion endpoint.
- A conversion burns only funded coins and credits the same USD cents to `availableEarningsMinor`. Conversion does not initiate a withdrawal or on-chain transfer.
- A withdrawal never consumes coins. Its Firestore transaction reserves the requested USD amount from available earnings, and rejection releases that USD reservation.
- Draft/release/clear reward minting has been removed. Operator allocation from a shared pool remains a separate implementation path and is not the intended app-wide engagement revenue calculation. Do not treat it as the owner's earnings policy.
- The API records authenticated forum posts, replies, and challenge actions as community-engagement measurements. Those counters remain separate from app activity credits. For the batch allocation rule, one qualifying unit is one unique, successfully saved forum post or reply; challenge actions and all player/squad/roster operations are excluded.
- Engagement allocation rule: for a closed UTC month or gameweek, allocate the actual funded pool in proportion to each user's qualifying server-verified engagement units. Calculate each share in integer USD minor units; distribute leftover cents by largest fractional remainder, breaking ties by user ID. One allocated cent becomes one coin, consistent with the existing 100-coins-per-dollar conversion. A zero-activity pool remains unallocated. This is not a fixed coin award per action and has no daily cap.
- Example: if the actual funded pool is $100 and two users have 250 and 750 qualifying units, their shares are $25 and $75, or 2,500 and 7,500 coins. The pool amount is a hypothetical illustration, not a claim about actual revenue or balances.
- `POST /api/fantasy/me/activity` credits native app activity idempotently to the authenticated wallet and writes an immutable ledger entry. Separately, `src/engagement-allocation.ts` implements deterministic batch arithmetic. `POST /api/rewards/allocate-engagement-period` applies it to a period's cleared-net-revenue pool and credits each wallet and ledger idempotently; partial runs can be retried. Treasury-reserve funding is not eligible for this batch engagement pool.
- Period IDs can be closed UTC months (`2026-09`) or official gameweeks (`gw-2026-27-9`, using `FANTASY_SEASON_KEY`). For a gameweek, the first API/worker observation of the official FPL `finished` flag records a durable window from that gameweek's official deadline to the observation time.
- The Render Express process starts `src/engagement-settlement-worker.ts` and polls every 15 minutes. It records finished-gameweek windows and automatically allocates only gameweek pools already funded with cleared net revenue. Revenue reconciliation/funding remains a separate required step; the worker does not invent or source revenue.
- This worker runs in the existing Render web service. That service is configured on the Free plan and can sleep when idle, so the in-process timer is best-effort, not a guaranteed always-on scheduler. Strict settlement-time execution requires an always-on worker or external scheduler.
- The Arena Prime page has no prediction submission API. The current qualifying events remain successfully saved forum posts and replies; static prediction cards, page views, challenges, and roster actions are not counted as prediction submissions.
- Forum engagement events are stored in PostgreSQL. Wallet coins and immutable earning ledger entries, including native activity credits, are stored in Firestore (`users/{uid}/wallets/primary` and `users/{uid}/ledger_entries`), not in PostgreSQL `Users.balance`.
- A period with no eligible actions returns its revenue to the same period pool without minting coins. Settlement must only use cleared-net-revenue reconciled for that period.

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

Amounts are cents: `10000` is USD 100.00. `engagementPeriod` identifies the closed UTC month or finished official gameweek whose cleared first-party revenue this receipt represents. Cleared-net-revenue funding requires this field and adds the amount to that period's engagement pool; treasury reserve funding is kept out of the engagement pool. Use a stable `referenceId`; repeating the exact request is idempotent, while reusing it with different values is rejected.

### Close a funded engagement period

`POST /api/rewards/allocate-engagement-period` with `X-Reward-Reconciliation-Token`:

```json
{ "period": "2026-09" }
```

For a gameweek, use a period ID such as `{ "period": "gw-2026-27-9" }`. Monthly closes remain manually callable for compatibility. Settlement reserves that period's actual cleared-net-revenue pool, computes shares from saved posts and replies, and writes each coin credit and earnings-ledger entry in one Firestore transaction. A stable period ID and deterministic per-user ledger IDs make retries safe. The worker automatically processes funded gameweek periods after the official FPL event is finished.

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
