# Fantasy production bridge

Firebase Hosting serves the live Firestorm SPA, and the fantasy API is hosted on Render so it can use PostgreSQL without requiring Firebase Functions billing. This code snapshot also supports local development and Firebase Functions emulation.

## Weekly fantasy picks and manager views

Weekly picks are stored against the official numeric FPL gameweek. Team Selection targets the current gameweek until its official deadline, then advances to the next gameweek; the leaderboard continues scoring the current or most recently completed week. The API enforces the deadline, preserves a confirmed lineup snapshot when the season squad changes after lock, and invalidates the leaderboard cache when an editable pick changes. Older picks stored under the legacy `current` key are only associated with a numbered week when their confirmation timestamp falls between that week's official adjacent deadlines.

The authenticated manager-lineup endpoint returns the saved formation, starting XI, substitutes, captain, and official per-player gameweek points. The leaderboard and gameweek history use that snapshot, not the manager's current season roster. Releasing these changes requires both the Render API and Firebase Hosting surfaces; the PostgreSQL schema is unchanged.

## Product intent and current earnings path

Goal Diggers' intended earnings model is first-party: its own substrate measures monetizable engagement across the app and grows the user's coin earnings from that activity. The coins are the user's earnings; users may convert/withdraw them or keep them in the app. Users do not need to deposit money to earn. The revenue engine is separate from the Corps Cash Engine: CashCore is the withdrawal/payout rail, not the source of earnings. Official player-data transfers and squad drafting/roster management are fantasy operations, not revenue-generating wallet activities.

Authenticated `POST /api/fantasy/me/activity` credits one coin and one funded coin per accepted navigation, interface, or form-activity event under the verified Firebase UID. The wallet update and immutable ledger entry are atomic, and event UUIDs make retries idempotent. Fantasy roster operations do not mint coins. Community engagement remains measured separately.

`src/fantasy-sql.ts` separately records successful forum posts, replies, challenge creation, and challenge responses in `fantasy_engagement_events`; `GET /api/fantasy/me/engagement` exposes those counts. `src/engagement-allocation.ts` implements the pro-rata, largest-remainder allocator for a closed UTC month or official gameweek, using that period's reconciled cleared-net-revenue pool. The Express API starts `src/engagement-settlement-worker.ts`, which polls every 15 minutes and automatically settles only already-funded gameweek pools after FPL marks the event finished. The Arena Prime page has no prediction submission endpoint, so prediction volume is not currently measured or eligible. This worker runs in the Render web service, which is declared on the Free plan and may sleep while idle; strict always-on settlement timing needs an always-on worker or external scheduler.

Arena Prime live fixture scores use the official Fantasy Premier League fixture feed through `GET /api/arena/live-scores`. The endpoint selects the current or next FPL gameweek by default, accepts a validated `gameweek` query parameter, includes score/status/kickoff/source/fetch time, and caches upstream data briefly. The Arena page polls this API every 30 seconds; upstream failures display an unavailable state rather than a fabricated or stale score.

The withdrawal path uses the user's existing `availableEarningsMinor` first. If that is short, it reserves the equivalent shortfall from the visible `coins` balance at 100 coins per US dollar, then reserves the full request in the same Firestore transaction. Coin deductions are recorded in the user's ledger. Optional conversion remains available, but is no longer required before withdrawing coins. Neither conversion nor withdrawal measures engagement or generates earnings.

`GET /api/fantasy/me/wallet` returns authenticated USD wallet fields, a weekly app-activity summary rounded down to 100-coin bands, and eligible recent ledger history. It does not return the exact `coins` or `fundedCoins` totals, conversion capacity derived from coins, or individual native-activity credit entries. `POST /api/fantasy/me/activity` still performs the same idempotent wallet and ledger transaction, but responds only that the event was recorded. The profile displays the weekly summary, community activity, conversion history, and withdrawal requests; it does not initiate a withdrawal when showing history. The conversion form accepts a requested amount, which the server validates against the authoritative balance.

The presentation/API change does not alter the current withdrawal transaction: when available USD earnings are short, a withdrawal request may still reserve coins directly. Therefore the conversion button is not currently the exclusive path from coins to a withdrawal; changing that would alter financial behavior and is outside this display-only change.

The withdrawal and coin-conversion minimums are both $3.00. At the existing 100-coins-per-US-dollar rate, a $3 withdrawal requires 300 coins when no available USD earnings remain. A request returns `insufficient_available_earnings` if available USD plus the value of the visible coin balance is below the requested amount. It also requires a valid saved BNB Smart Chain BEP-20 payout address, a USD earnings ledger, and a reachable withdrawal queue database. The source code does not establish any individual user's current balance; that must be checked for that signed-in account.

## API implementation

- `src/server.ts` is the Express API used by the Render Docker service and local development.
- `functions/index.js` exposes the Express API in `us-central1`; Firebase Hosting routes the authenticated profile and manager-directory endpoints to that function.
- Browser profile and manager-directory requests use the same-origin Firebase Hosting rewrites. Forum and fantasy data endpoints continue to use the Render API base from `public/api-config.js`, backed by PostgreSQL.
- The routed fantasy app opens on a game-space gallery. Destination pages use an in-app icon dock; the Goal Diggers legal/footer block is shown only on the gallery/home route.
- Goal Diggers fantasy players, drafted squads, and confirmed gameweek picks are stored in PostgreSQL by `src/fantasy-sql.ts`; their schema is in `database/fantasy-schema.sql`.
- The public player registry is refreshed from the official FPL bootstrap feed when its newest SQL sync is 15 minutes old or older. Only players from the most recent successful sync are offered for drafting; older player rows remain available to resolve saved squad and gameweek snapshots. If the official feed cannot refresh a stale registry, the player endpoint reports an error instead of presenting stale prices or stats as current.
- Season squad locks are keyed by `FANTASY_SEASON_KEY` (defaults to `2026/27`); set it when configuring a different season so managers can register a fresh squad without overwriting prior season locks.
- `npm run db:migrate:fantasy` applies that schema using `DATABASE_URL`. The constructor-only `/constructor/api/fantasy/sync` route synchronizes the player registry from the official FPL feed. Player refreshes do not overwrite squad ownership.
- `npm run db:import:fpl-history` fetches the five most recent completed official FPL gameweeks and upserts each player's official gameweek points into `fpl_gameweek_player_scores` in one SQL transaction. It is safe to rerun and does not create historical GDF manager picks, challenge results, wagers, or wallet entries. The import has been run and verified against the temporary Render database `gdf-fantasy-history`: GW1–GW5 contain 610, 626, 654, 659, and 667 player rows. That free database expires on November 6, 2026 and is not linked to a web service.
- Authenticated read-only endpoints expose the archive: `GET /api/fantasy/history` lists imported gameweeks and their row counts; `GET /api/fantasy/history/:gameweek/scores` returns official player IDs and points; `GET /api/fantasy/history/:gameweek/managers` computes weekly and cumulative standings from confirmed lineup snapshots stored under numeric gameweek keys. Incomplete lineups are excluded rather than scored partially. These routes use the configured `DATABASE_URL`; no wallet or payout data is written. Before deploying, use a durable database and configure `DATABASE_URL` and `DATABASE_SSL` as runtime secrets. `render.yaml` declares those settings as unsynchronized and does not contain credentials.
- Historical GDF manager points cannot be backfilled from the official FPL archive alone. Existing picks stored under `current` are not treated as snapshots for past weeks. Configure `FANTASY_GAMEWEEK_KEY` to the actual numeric gameweek before managers confirm that week's lineup; if past picks were not saved per week, the archive correctly reports no manager standings for it.
- The local Fantasy hub lets managers select a gameweek and see both official player scores and available GDF manager points. Cumulative points include only weeks with complete confirmed snapshots and imported official scores.
- Authenticated fantasy endpoints use Firebase Auth only to verify identity, then read and write fantasy state in PostgreSQL. The season roster is validated and locked independently; drafting, auto-pick replacement, and clearing are blocked after that lock, while player transfers remain available.
- The Draft Room can auto-pick a complete 15-player roster within position, club, and budget limits, and allows a different squad to be generated before locking. Team Selection separately saves a formation, starting XI, and captain for the current gameweek; weekly confirmation requires a locked season roster.
- Signed-out visitors can use the full draft and lineup flow in browser-local guest mode. Guest selections, roster locks, transfers, and gameweek picks are stored separately in that browser's local storage; they are not written to PostgreSQL or synced to other devices. Signing in switches to the separate account-backed squad; local guest picks are not automatically transferred. The live Hosting domain still needs to be authorized in Firebase Authentication for account sign-in to work.
- Authenticated community posts, replies, manager display names, and score-challenge invitations are stored in PostgreSQL tables declared in `database/fantasy-schema.sql`. Replies update the post count in the same SQL transaction. The Forum currently exposes only the Banter Ground and refreshes posts every 15 seconds while open; it is polling, not a real-time subscription.
- The authenticated Forum manager directory reads Firebase Authentication account IDs and display names, omits email addresses, and overlays saved PostgreSQL profile names. Accounts without a display name appear as “New manager” until the user saves a profile.
- Existing Firestore forum posts and challenges are not copied by this schema change; they remain in Firestore and will not appear in the PostgreSQL-backed routes until separately migrated.
- The authenticated `/api/fantasy/leaderboard` route ranks users with confirmed picks using official FPL live points for their confirmed starting XI, doubling the captain score. It applies competition ranking for ties and caches the feed result for 60 seconds. Manager names are read from PostgreSQL profiles populated from verified sign-in claims. Automatic bench substitutions are not modeled. This route requires both the FPL feed and configured PostgreSQL to be reachable; no rank is synthesized from browser data.
- Score-challenge invitations can be sent from a community post and accepted or declined. Accepting requires both managers to have confirmed starting XIs; the acceptance records those lineups and pins the challenge to the live or next FPL gameweek. Challenge scores use the recorded XIs and official FPL points with captain points doubled. The final score is persisted idempotently when an accepted challenge is next fetched after its gameweek is final. Older accepted invitations without lineup snapshots show as unavailable. These points-only challenges remain separate from the escrow-backed wager endpoints.
- `POST /api/fantasy/wagers/pools/{weekly|monthly}/join` lets an authenticated manager enter the shared official standings pool before the period's first deadline. The first entry sets a fixed coin-equivalent stake; later entries must match. `POST /api/fantasy/wagers/head-to-head` creates an invitation for a specific manager, and the recipient must accept before the official gameweek deadline. Both managers must have confirmed valid starting XIs.
- A wager atomically reserves funded coins first, then available USD earnings for any remaining value, from `users/{uid}/wallets/primary`. The same transaction updates `escrowedWagersMinor` and writes an idempotent `WAGER_STAKE_DEBIT` ledger entry. Reserved funds are unavailable to conversion or withdrawal. A decline, eligible pre-deadline cancellation, tied head-to-head, under-subscribed pool, or tie affecting a paid pool place returns each participant's stake to its original coin/USD sources.
- Head-to-head settlement uses the saved lineup snapshots and official FPL points only after the event is both `finished` and `data_checked`; missing player scores keep settlement pending. The winner receives both stakes as available USD earnings, while a tie refunds both stakes. Weekly and monthly pools use final official manager scores; with at least three entries and unique top-three places, 50% / 30% / 15% is credited to the top three and 5% is recorded in the immutable `platform_ledger_entries` contest-revenue ledger. The pool capacity is 150 entries to keep each atomic Firestore settlement below the transaction write limit. These awards and withdrawals use existing wallet funds; they do not depend on deposits or an external prize pool.
- `src/server.ts` runs a five-minute wager-settlement worker and authenticated wager reads also check for final official results. The Render service may sleep on its declared Free plan, so settlement can be delayed until it wakes or a manager opens the wager page; the source does not promise always-on settlement timing.
- The authenticated `/api/fantasy/me/wallet` route reads `users/{uid}/wallets/primary` from Firestore. Users can save a manager name, profile note, and BNB Smart Chain BEP-20 wallet address; withdrawal requests are bound to that saved address and cannot supply an alternate destination.
- `POST /api/withdrawals/request` uses available USD earnings first, then deducts enough visible coins to cover any shortfall at 100 coins per US dollar, and reserves the USD-cent ledger in a Firestore transaction with a deterministic idempotency key. Coin deductions are recorded in the account ledger. It writes a matching row to the PostgreSQL `withdrawal_requests` queue, which is created by the regular startup migration. A retrying reconciler repairs queue-sync gaps. The request is BSC BEP-20 USDT only, with a $3.00 minimum; the profile shows status and transaction hash.
- `POST /api/withdrawals/review` requires a Firebase-authenticated operator with an explicit `role: "admin"` document at `admins/roles/members/{uid}`. Approval/rejection is transactionally state-checked; rejection releases the reserved ledger funds. Ordinary sign-in does not grant financial-review privileges. Assign or revoke admin roles only through a trusted Firebase Admin process.
- The Render start wrapper applies schemas with `DATABASE_MIGRATION_URL`, then removes that variable before starting the API. `DATABASE_URL` must be a restricted runtime login inheriting `gdf_fantasy_api`; `WITHDRAWAL_DATABASE_URL` must be a separate restricted login inheriting `gdf_withdrawal_api`; CashCore uses `BSC_DATABASE_URL` inheriting `gdf_cashcore_worker`. Apply `database/cashcore-withdrawal-role-grants.sql` as the schema owner and assign those login roles explicitly. The Fantasy and queue API roles cannot read `raw_signed_tx`.
- The authenticated `GET /api/withdrawals/me` route only returns the signed-in user's requests. A queue row is reflected as paid in the Firestore ledger only after the dispatcher marks it `paid`, provides a transaction hash, and reports at least three confirmations; destination, amount, and user are checked against the reserved request before the ledger is completed.
- `render.yaml` defines the fantasy API and does not define a CashCore payout worker. If no separate worker is deployed and configured, a withdrawal can pass request creation and review yet remain queued. This is a separate blocker from a user's available earnings.
- The old `/api/arena/engagement` endpoint, which accepted caller-supplied community weights/pot values and created `PENDING_DISBURSEMENT` payout-shaped records, was removed. The new community event counter records successful server-side actions only; it is not the app-wide engagement revenue engine described above.
- There are no Stripe or Stripe Connect dependencies in either package manifest. This is an inventory of this code snapshot, not a statement about the enterprise's other systems.
- The supplied EVM snippet generated a transaction-looking hash without signing or broadcasting a transaction. It must not be used to report a completed transfer. Any production payout implementation must be connected to the enterprise's designated settlement system and must report the outcome from that system.
- The inspected source still has no general path from app-wide engagement metrics to user coin earnings. The fixed squad-action reward implementation is the wrong scope and must not be expanded or presented as the intended policy.
- The operator-directed 50% / 30% / 15% / 5% contest-pool policy is applied only to the weekly and monthly escrow pools, using integer minor units and largest-remainder rounding so all shares sum to the gross pool. Head-to-head wagers remain peer-to-peer with no enterprise share.

## What happens after a withdrawal request

The API uses available USD earnings first, deducts any remaining value from visible coins at the configured rate, and reserves the requested amount in the withdrawal queue. An administrator must approve or reject it. Rejection returns the reserved amount to the available wallet balance. Approval does not itself send money: the CashCore worker must dispatch the approved request, and the ledger is marked paid only after the worker records a transaction hash and at least three confirmations.

In plain terms:

1. **Not enough account value:** the request is rejected with `insufficient_available_earnings` if the available USD earnings plus the coin value at the configured rate do not cover it.
2. **Request accepted but not paid:** it is awaiting review or dispatch. An approved request can remain queued while the CashCore worker is disabled or not configured.
3. **The app-wide revenue engine is absent:** fantasy roster actions no longer mint coins, and the current source does not calculate the user's earnings from monetizable engagement across the app.

These are distinct account and payout states. Withdrawal uses the account's existing earnings; it does not produce them. Wager escrow and settlement are separate from conversion, withdrawal review, and transfer dispatch. The older score-challenge feature remains points-only.

The Render API container applies the idempotent fantasy and withdrawal PostgreSQL schemas before starting the server. `DATABASE_MIGRATION_URL` is used only by the migration child process and is removed before the restricted API process starts; startup rejects reuse of the same database username. Configure it as a schema-owner secret; `DATABASE_URL` and `WITHDRAWAL_DATABASE_URL` are restricted logins. Profile settings and wallet reservations use the existing Firebase Authentication and Firestore project; Firebase Admin credentials are required for the withdrawal API and queue reconciler.

The pre-change JavaScript and stylesheet in `public/` were byte-for-byte verified against the live Firebase Hosting assets on 2026-10-14. Rebuild the frontend with `npm run build:frontend` and deploy Firebase Hosting to release client changes; this does not deploy the Render API.

Firebase sign-in also requires the Hosting domain to be present in the production project's Firebase Authentication > Settings > Authorized domains list. The `auth/unauthorized-domain` error is a Firebase project setting, not a client-side lineup failure; adding the domain in `firebase.json` alone does not update the live Auth allowlist. The current site domain is `fantasy-edge-2hlqj.web.app`.

Never place Firebase Admin credentials, service-account JSON, database URLs, payment secrets, or private keys in `public/`. The browser Firebase configuration is public client configuration.

## Local validation

Compile before linting, as requested:

```powershell
npm run build
npm run lint
npm test
```

Database-backed integration checks additionally require a running PostgreSQL instance. Use `DATABASE_MIGRATION_URL` for schema setup and restricted `DATABASE_URL`/`WITHDRAWAL_DATABASE_URL` credentials for runtime; the Firebase emulator alone does not validate fantasy persistence.

The emulator project is isolated from production. The current API change requires a Render release and the PostgreSQL schema migration; it does not require enabling Firebase billing or deploying Cloud Functions.

`npm run test:withdrawal-integration` exercises authenticated request creation, exact ledger reservation and SQL queue projection, idempotent retries/conflicts, insufficient-balance and non-admin rejection, admin approval/rejection, and finality-gated ledger reconciliation. It requires the Firebase Auth and Firestore emulators plus a disposable local PostgreSQL database; the test refuses non-loopback emulator/database endpoints and uses the demo project ID below. In PowerShell, start PostgreSQL and the emulators in separate terminals:

```powershell
docker run -d --name goat-lab-withdrawal-test-db `
  -e POSTGRES_HOST_AUTH_METHOD=trust `
  -e POSTGRES_DB=goat_lab_withdrawal_test `
  -p 127.0.0.1:55432:5432 postgres:16-alpine

npx -y firebase-tools@latest emulators:start `
  --only auth,firestore --project demo-goat-lab-withdrawal
```

Then run the integration test with only local endpoints configured:

```powershell
$env:GCLOUD_PROJECT = "demo-goat-lab-withdrawal"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:WITHDRAWAL_TEST_ADMIN_DATABASE_URL = "postgres://postgres@127.0.0.1:55432/goat_lab_withdrawal_test"
npm run test:withdrawal-integration
```

The test provisions and removes clearly named emulator users and a restricted test SQL login. Its finality case manually marks a local queue row paid with a test-only transaction hash; it does not run CashCore, access production balances, sign, or broadcast a transaction, and does not verify a real BSC transfer. Stop the local services after testing (`docker stop goat-lab-withdrawal-test-db` and Ctrl+C in the emulator terminal).

## Deterministic telemetry helper

`src/sovereign-telemetry.ts` exports `SovereignExecutionEngine` for in-process diagnostics and canvas visualization. It validates node IDs and finite pulse values, rounds pulses to six decimal places, returns frozen state/snapshot objects, sorts snapshots for stable output, and accepts an injectable clock for reproducible tests. Node status can move only `IMMUTABLE` → `LOCKED` → `EXECUTING`. `renderToCanvas()` draws the current snapshot; `flushToSubstrate()` only formats a stable string and does not persist or transmit it.

The zero `entropyIndex` is a fixed deterministic marker, not a physical entropy measurement. The helper is in-memory and is not an authoritative database, audit log, identity system, earnings ledger, or payout/settlement component. Do not use its output to credit balances or authorize withdrawals.

Focused coverage is in `tests/sovereign-telemetry.test.mjs`; `npm test` builds the module before running the tests, and `npm run lint` includes it.
