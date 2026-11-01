# Goal Diggers Fantasy

Goal Diggers Fantasy is part of Goal Diggers' first-party activity-monetization platform. The product is intended to turn activity in the enterprise into monetization value and user earnings under the enterprise's own rules; users do not need to deposit money just to earn. The fantasy app also provides manager squads and lineups, community challenges, leaderboard/history views, and wallet accounting.

## Production surfaces

- **Source repository:** [emailgoodluck-collab/goat_lab](https://github.com/emailgoodluck-collab/goat_lab), branch `main`.
- **API:** Render web service `fantasy-api`, configured in `render.yaml` and built with `Dockerfile.express`.
- **Web client:** Firebase Hosting, configured in `firebase.json`.
- **Authentication:** Firebase Authentication; the API verifies Firebase ID tokens.
- **Application data:** PostgreSQL for fantasy managers, squads, challenge records, and archived scoring data. Firebase is also configured for authentication and Firestore.

Keep the API and Hosting route configuration aligned when adding or changing endpoints. Firebase Hosting currently forwards only the routes explicitly listed in its rewrites to the Firebase Function; verify the configured API base for all other client requests.

## Local development

Install the Node dependencies, then use:

```powershell
npm run dev:firestorm
npm run dev
```

Build the API and browser client:

```powershell
npm run build
```

Run the build and test suite:

```powershell
npm test
```

`npm start` runs the fantasy database migration before starting the API. Configure the required service environment variables using the deployment platform's secret manager; do not put credentials in this repository.

## Deployment notes

- Render auto-deploy is configured for `main`; validate the exact commit and service health before treating a change as live.
- Firebase Hosting and Functions have separate configuration in `firebase.json`. Deploy only the intended targets, and verify that every client API route resolves to its intended backend.

## Earning and withdrawal in the current code

The intended model is that Goal Diggers' own substrate measures monetizable engagement across the app and grows the user's coin earnings. Those coins are the user's earnings: they may convert/withdraw them or leave them in the app. The revenue engine is separate from the Corps Cash Engine, which is a payout rail, not the source of earnings. Official player-data transfers, player drafts, and roster management are not the revenue engine.

Authenticated navigation, interface clicks, and form interactions are recorded separately by `POST /api/fantasy/me/activity`; these measurements do not update wallet balances or establish earnings. The app-wide engagement-to-coin formula remains unimplemented.

The API records authenticated forum posts, replies, challenge creation, and challenge responses against the verified Firebase UID. For the initial formula, one qualifying unit is one unique, successfully saved forum post or reply; challenge actions and all player/squad/roster operations are excluded. For a closed UTC month, each user receives `funded pool cents × their qualifying engagement units ÷ all qualifying units`; largest-remainder rounding assigns leftover cents deterministically. Each funded cent becomes one coin, matching the existing 100-coins-per-dollar conversion. The calculation does not award a fixed number of coins per action and does not impose a daily cap.

The rule now has an idempotent operator-triggered settlement route, `POST /api/rewards/allocate-engagement-period`. Cleared-net-revenue receipts are assigned to a closed UTC engagement period when reconciled; treasury-reserve funds are excluded. After period reconciliation, the route reserves that month's pool and atomically credits coins and ledger entries per user. If interrupted, the same request can be retried without duplicate credits. The current qualifying feed remains limited to server-recorded community posts and replies, so this is not yet a complete app-wide engagement feed. No engagement credits are created unless the period has actual cleared-net-revenue funds. The incorrect fixed rewards for player draft/release and squad-clear operations remain removed. A withdrawal uses existing available earnings first, then reserves the shortfall from the user's visible coin balance at the existing conversion rate.

A withdrawal request is rejected as `insufficient_available_earnings` when the user's available account earnings are less than the requested amount (including when the available amount is zero). The minimum is $3.00. Requests also require a saved BNB Smart Chain BEP-20 payout address, a USD earnings ledger, and a working withdrawal queue database. If accepted, the request still needs admin review. This repository's `render.yaml` deploys the fantasy API but does not define a CashCore payout worker; unless a separate worker is deployed and configured, an approved request can remain queued rather than reach the user's wallet.

The intended path is app engagement/progression → internal revenue/coin calculation → the user's coin earnings → optional direct withdrawal or conversion → review and payout. Do not replace engagement attribution with player-draft rewards or claim an individual account has no earnings without checking that account through an authorized path. See [FANTASY_PRODUCTION_BRIDGE.md](./FANTASY_PRODUCTION_BRIDGE.md) for the source-level mismatch.
