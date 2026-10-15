# Goal Diggers Financial Settlement Contract

**Status:** Draft integration notes only; not the existing Goal Diggers on-chain contract and not enabled for live settlement  
**Scope:** Goal Diggers' independent contest-settlement ledger for Goal Diggers Fantasy  
**Policy version:** `goal-diggers-contest-settlement-v1`

This document is not the source, ABI, or authoritative specification for the existing Goal Diggers smart contract. It must not replace, duplicate, or override that contract. The deployed/source contract and its verified ABI are authoritative; reconcile its network, asset, accounting, authorization, and finality semantics with these notes before implementing any integration. This document is not a legal opinion, an approval to move funds, or evidence that a production dispatch interface is available.

## 1. System boundaries

- **Goal Diggers owns the contest subledger.** It is the system of record for contest pools, prize entitlements, the enterprise allocation, settlement instructions, and reconciliations. Its journal is independently namespaced and must not be merged with another product's ledger.
- **Corps Cash Engine is the designated rail boundary, not Goal Diggers' ledger.** A future adapter may submit approved instructions to it and record its authoritative result in Goal Diggers using a correlation reference. Neither system copies, imports, or treats the other's balances or journal as its own.
- **VECTOR is out of scope.** No VECTOR service, database, finance authorization, campaign budget, or ledger participates in this contract.
- **Stripe is out of scope.** The Stripe account used by the separate external-product project is not a Goal Diggers dependency, recipient, or fallback.

### Verified implementation boundary

The current Corps Cash Engine source describes its HTTP service as simulation-only. Its status reports that asset balances are unverified and withdrawals are disabled. Its telemetry endpoint records simulated counters; its withdrawal preflight is read-only; its explicit transfer command is limited to testnets. None of these is a production contest-settlement endpoint. Therefore the rail adapter defined below is **a future interface**, and live settlement must remain disabled until a production Corps Cash Engine API, authorization model, and finality signal are independently verified.

The existing Fantasy `allocateContestGrossPool` helper implements only the arithmetic split. It is not a persistent ledger, entry-fee collection, rail adapter, or payout route.

## 2. Pool allocation

For an approved contest gross pool in integer minor currency units, the allocation is:

| Beneficiary class | Share |
|---|---:|
| First place | 50% |
| Second place | 30% |
| Third place | 15% |
| Goal Diggers enterprise allocation | 5% |

The allocation is calculated from the **gross pool**, uses the contest's single ISO currency and minor-unit exponent, and must sum exactly to the gross pool. Apply the existing largest-remainder method for rounding; remainder ties follow the fixed order shown above. No FX conversion, fee deduction, or cross-contest netting is permitted by this contract.

An unresolved tie, cancellation, refund, dispute, or fee treatment places the contest in `REVIEW_REQUIRED`; do not invent a split or submit a transfer until an approved policy version resolves it.

## 3. Settlement instruction

Only the Goal Diggers server may create an instruction. It must derive the contest result, beneficiaries, pool amount, and currency from authoritative server-side records—not from browser-submitted amounts or winner claims.

Each instruction contains:

```json
{
  "policyVersion": "goal-diggers-contest-settlement-v1",
  "settlementId": "stable Goal Diggers settlement identifier",
  "contestId": "stable contest identifier",
  "contestRevision": 1,
  "currency": "ISO-4217 code",
  "currencyExponent": 2,
  "grossPoolMinor": 10000,
  "allocations": [
    {
      "beneficiaryClass": "first_place",
      "beneficiaryRef": "opaque, verified Goal Diggers recipient reference",
      "amountMinor": 5000
    },
    {
      "beneficiaryClass": "second_place",
      "beneficiaryRef": "opaque, verified Goal Diggers recipient reference",
      "amountMinor": 3000
    },
    {
      "beneficiaryClass": "third_place",
      "beneficiaryRef": "opaque, verified Goal Diggers recipient reference",
      "amountMinor": 1500
    },
    {
      "beneficiaryClass": "enterprise",
      "beneficiaryRef": "approved Goal Diggers enterprise recipient reference",
      "amountMinor": 500
    }
  ],
  "idempotencyKey": "goal-diggers:<contestId>:<contestRevision>"
}
```

The numbers above illustrate the schema only. A real instruction must use the calculated pool and approved recipient references. Do not put bank details, wallet secrets, private keys, or provider credentials in the instruction.

## 4. Preconditions and ledger rules

Before an instruction can become `READY`, Goal Diggers must verify all of the following:

1. The contest is finalized, its result is authoritative, and its revision is frozen.
2. The gross pool is fully funded and cleared in Goal Diggers' own accounting records.
3. Currency and minor-unit exponent are explicit and consistent across all allocations.
4. Every recipient is verified and eligible under the approved contest policy.
5. Tie, cancellation, refund, dispute, fee, and jurisdiction rules are resolved for this contest.
6. The approved policy version and independent operator authorization are recorded.
7. The Goal Diggers idempotency key is unique and has not been used for a different payload.
8. The rail's production readiness and settlement endpoint have been verified; simulation and testnet responses do not satisfy this condition.

Goal Diggers records an append-only, balanced journal for pool liability, prize payables, the enterprise payable, and rail clearing. A rail submission does not itself debit or credit a Goal Diggers recipient balance. Only an authoritative rail outcome can advance the corresponding payable, and the Goal Diggers journal records that outcome as a new entry. Corrections and reversals are compensating entries; existing entries are never edited or deleted.

## 5. Proposed rail adapter contract

The following is a target contract for a production Corps Cash Engine interface. **No such production route is verified in the current implementation.** Do not send this request to `/api/cashcore/telemetry` or the read-only withdrawal preflight.

```http
POST <verified Corps Cash Engine production settlement endpoint>
Authorization: <service identity, supplied out of band>
Idempotency-Key: goal-diggers:<contestId>:<contestRevision>
Content-Type: application/json
```

```json
{
  "settlementId": "stable Goal Diggers settlement identifier",
  "sourceRef": "approved Corps Cash Engine source reference",
  "currency": "ISO-4217 code",
  "totalAmountMinor": 10000,
  "transfers": [
    {
      "beneficiaryClass": "first_place",
      "beneficiaryRef": "verified first-place recipient reference",
      "amountMinor": 5000,
      "purpose": "goal_diggers_contest_prize"
    },
    {
      "beneficiaryClass": "second_place",
      "beneficiaryRef": "verified second-place recipient reference",
      "amountMinor": 3000,
      "purpose": "goal_diggers_contest_prize"
    },
    {
      "beneficiaryClass": "third_place",
      "beneficiaryRef": "verified third-place recipient reference",
      "amountMinor": 1500,
      "purpose": "goal_diggers_contest_prize"
    },
    {
      "beneficiaryClass": "enterprise",
      "beneficiaryRef": "approved Goal Diggers enterprise recipient reference",
      "amountMinor": 500,
      "purpose": "goal_diggers_enterprise_allocation"
    }
  ],
  "metadata": {
    "contestId": "stable contest identifier",
    "contestRevision": 1,
    "policyVersion": "goal-diggers-contest-settlement-v1"
  }
}
```

The rail must durably enforce idempotency, validate source funds and recipient eligibility, and return a stable rail reference plus an explicit state (`accepted`, `pending`, `settled`, or `failed`). A synchronous `accepted` response is **not** proof of settlement. Goal Diggers marks funds paid only after an authenticated, replay-protected final outcome or an independently verified rail query confirms the settled amount, currency, and recipients. Failed, partial, mismatched, or unknown outcomes remain held for reconciliation; they must not be reported as success.

Authentication, endpoint, callback-signing method, settlement-finality semantics, limits, and error schema must be agreed with and verified against the actual production Corps Cash Engine before implementation. Never expose service credentials to the browser.

## 6. Goal Diggers instruction lifecycle

```text
DRAFT -> REVIEW_REQUIRED -> READY -> HELD -> SUBMITTED -> SETTLED
             |                                         \-> FAILED -> HELD
             \-> REJECTED
SETTLED -> REVERSED (compensating entries only)
```

- `HELD` means the pool is reserved in Goal Diggers' ledger but no rail transfer is claimed.
- Repeated submissions with the same idempotency key and identical payload return the existing instruction and outcome.
- Reuse of a key with a different payload is rejected and audited.
- An uncertain timeout remains `SUBMITTED`/held until queried or reconciled; it is not retried with a new key.
- A partial rail result is held for operator reconciliation; no all-success status is inferred.
- Every state change records actor/service identity, timestamp, reason, policy version, payload hash, and rail reference where available.

## 7. Non-goals and launch blockers

These draft notes do not authorize entry fees, wagering, custody, withdrawals, or live payouts. They do not define legal eligibility or guarantee that a contest is lawful in any jurisdiction. They do not authorize use of simulation counters as funds.

Live settlement remains blocked until the operator approves and records:

- applicable operator and player jurisdictions and contest eligibility;
- tie-splitting and leaderboard correction rules;
- void, cancellation, refund, dispute, and chargeback handling;
- whether costs are outside the gross pool or borne by a named party;
- the exact Goal Diggers enterprise recipient reference and prize recipient verification;
- the production Corps Cash Engine endpoint, source-fund model, authentication, idempotency, limits, and finality/callback contract;
- durable database ownership, retention, reconciliation, and incident/rollback procedures.

Until those gates are closed and the production rail has passed non-monetary contract tests, the product remains free-to-play and points-only. Do not enable any production settlement route based on this document alone.

## 8. Existing implementation references

- Fantasy arithmetic only: [`src/financial-ledger.ts`](./src/financial-ledger.ts)
- Existing launch gate and 50/30/15/5 direction: [`FANTASY_PRODUCTION_BRIDGE.md`](./FANTASY_PRODUCTION_BRIDGE.md)
- Current Corps Cash Engine simulation boundary: [`cash-node/README.md`](../goat_lab/cups-core/cash-node/README.md)
- Current Corps Cash Engine status and telemetry implementation: [`cash-engine.go`](../goat_lab/cups-core/cash-node/cash-engine.go)
