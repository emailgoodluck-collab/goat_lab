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

### Local withdrawal approval desk

The standalone desk in `tools/admin-approval-desk` is not part of Firebase Hosting. It is emulator-only: it creates a disposable admin identity in the Firebase Auth/Firestore emulators and calls a loopback API. Never configure it with production endpoints. Its approve/reject buttons change only emulator records; approval does not send a transfer.

Start the Auth and Firestore emulators and disposable PostgreSQL database using [the local validation setup](./FANTASY_PRODUCTION_BRIDGE.md#local-validation). Run the withdrawal integration test once to create the local queue schema and restricted role, then create its local login:

```powershell
docker exec goat-lab-withdrawal-test-db psql -U postgres -d goat_lab_withdrawal_test -c "CREATE ROLE gdf_withdrawal_test LOGIN"
docker exec goat-lab-withdrawal-test-db psql -U postgres -d goat_lab_withdrawal_test -c "GRANT gdf_withdrawal_api TO gdf_withdrawal_test"
```

Start the API in one PowerShell terminal:

```powershell
$env:GCLOUD_PROJECT = "demo-goat-lab-withdrawal"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:WITHDRAWAL_DATABASE_URL = "postgres://gdf_withdrawal_test@127.0.0.1:55432/goat_lab_withdrawal_test"
$env:ALLOWED_ORIGINS = "http://127.0.0.1:4173"
$env:PORT = "8081"
$env:HOST = "127.0.0.1"
npm run dev
```

In another terminal, run `npm run dev:admin-approval-desk` and open `http://127.0.0.1:4173/`. The authenticated `GET /api/withdrawals/admin/queue` endpoint returns up to 50 pending requests and requires an `admin` role. The Firebase emulators, API, desk, and database must all remain on loopback.

## Deployment notes

- Render auto-deploy is configured for `main`; validate the exact commit and service health before treating a change as live.
- Firebase Hosting and Functions have separate configuration in `firebase.json`. Deploy only the intended targets, and verify that every client API route resolves to its intended backend.

## Earning and withdrawal in the current code

The intended model is that Goal Diggers' own substrate measures monetizable engagement across the app and grows the user's coin earnings. Those coins are the user's earnings: they may convert/withdraw them or leave them in the app. The revenue engine is separate from the Corps Cash Engine, which is a payout rail, not the source of earnings. Official player-data transfers, player drafts, and roster management are not the revenue engine.

Authenticated client-side navigation, interface clicks, committed form-control changes, and submissions post to `POST /api/fantasy/me/activity`. Each accepted event credits one coin and one funded coin to the verified Firebase account in the same Firestore transaction as its immutable ledger entry. Event UUIDs make retries idempotent. Fantasy roster operations do not earn these credits.

The separate community measurement still records successful forum posts, replies, challenge creation, and challenge responses against the verified Firebase UID. The closed-period allocator remains available for a reconciled revenue pool; it is not required for native navigation or interface-action credits.

The batch settlement route remains `POST /api/rewards/allocate-engagement-period`. Cleared-net-revenue receipts are assigned to a closed UTC engagement period when reconciled; treasury-reserve funds are excluded. After period reconciliation, the route reserves that month's pool and atomically credits coins and ledger entries per user. If interrupted, the same request can be retried without duplicate credits. This batch path is separate from native activity credits. The incorrect fixed rewards for player draft/release and squad-clear operations remain removed. Coin conversion is the only path from coins to USD; withdrawals use available USD earnings only.

A withdrawal request is rejected as `insufficient_available_earnings` when the user's available USD earnings are less than the requested amount, even when the user has coins; convert coins first. The minimum is $3.00. Requests also require a saved BNB Smart Chain BEP-20 payout address, a USD earnings ledger, and a working withdrawal queue database. If accepted, the request still needs admin review. This repository's `render.yaml` deploys the fantasy API but does not define a CashCore payout worker; unless a separate worker is deployed and configured, an approved request can remain queued rather than reach the user's wallet.

The intended path is app engagement/progression → internal revenue/coin calculation → the user's coin earnings → optional coin conversion to available USD or in-app spending → optional withdrawal of available USD → review and payout. Do not replace engagement attribution with player-draft rewards or claim an individual account has no earnings without checking that account through an authorized path. See [FANTASY_PRODUCTION_BRIDGE.md](./FANTASY_PRODUCTION_BRIDGE.md) for the source-level mismatch.
