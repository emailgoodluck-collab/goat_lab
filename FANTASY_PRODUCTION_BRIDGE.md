# Fantasy production bridge

Firebase Hosting serves the live Firestorm SPA, and the fantasy API is hosted on Render so it can use PostgreSQL without requiring Firebase Functions billing. This code snapshot also supports local development and Firebase Functions emulation.

## Weekly fantasy picks and manager views

Weekly picks are stored against the official numeric FPL gameweek. Team Selection targets the current gameweek until its official deadline, then advances to the next gameweek; the leaderboard continues scoring the current or most recently completed week. The API enforces the deadline, preserves a confirmed lineup snapshot when the season squad changes after lock, and invalidates the leaderboard cache when an editable pick changes. Older picks stored under the legacy `current` key are only associated with a numbered week when their confirmation timestamp falls between that week's official adjacent deadlines.

The authenticated manager-lineup endpoint returns the saved formation, starting XI, substitutes, captain, and official per-player gameweek points. The leaderboard and gameweek history use that snapshot, not the manager's current season roster. Releasing these changes requires both the Render API and Firebase Hosting surfaces; the PostgreSQL schema is unchanged.

## API implementation

- `src/server.ts` is the Express API used by the Render Docker service and local development.
- `functions/index.js` exposes the Express API in `us-central1`; Firebase Hosting routes the authenticated profile and manager-directory endpoints to that function.
- Browser profile and manager-directory requests use the same-origin Firebase Hosting rewrites. Forum and fantasy data endpoints continue to use the Render API base from `public/api-config.js`, backed by PostgreSQL.
- The routed fantasy app opens on a game-space gallery. Destination pages use an in-app icon dock; the Goal Diggers legal/footer block is shown only on the gallery/home route.
- Goal Diggers fantasy players, drafted squads, and confirmed gameweek picks are stored in PostgreSQL by `src/fantasy-sql.ts`; their schema is in `database/fantasy-schema.sql`.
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
- Score-challenge invitations can be sent from a community post and accepted or declined. Accepting requires both managers to have confirmed starting XIs; the acceptance records those lineups and pins the challenge to the live or next FPL gameweek. Challenge scores use the recorded XIs and official FPL points with captain points doubled. The final score is persisted idempotently when an accepted challenge is next fetched after its gameweek is final. Older accepted invitations without lineup snapshots show as unavailable. This feature does not hold funds, create wagers, or trigger payouts.
- The authenticated `/api/fantasy/me/wallet` route reads `users/{uid}/wallets/primary` from Firestore. Users can save a manager name, profile note, and BNB Smart Chain BEP-20 wallet address; withdrawal requests are bound to that saved address and cannot supply an alternate destination.
- `POST /api/withdrawals/request` reserves the user's USD-cent ledger in a Firestore transaction and uses a deterministic idempotency key. It writes a matching row to the PostgreSQL `withdrawal_requests` queue, which is created by the regular startup migration. A retrying reconciler repairs queue-sync gaps. The request is BSC BEP-20 USDT only, with a $3.00 minimum; the profile shows status and transaction hash.
- `POST /api/withdrawals/review` requires a Firebase-authenticated operator with an explicit `role: "admin"` document at `admins/roles/members/{uid}`. Approval/rejection is transactionally state-checked; rejection releases the reserved ledger funds. Ordinary sign-in does not grant financial-review privileges. Assign or revoke admin roles only through a trusted Firebase Admin process.
- The Render start wrapper applies schemas with `DATABASE_MIGRATION_URL`, then removes that variable before starting the API. `DATABASE_URL` must be a restricted runtime login inheriting `gdf_fantasy_api`; `WITHDRAWAL_DATABASE_URL` must be a separate restricted login inheriting `gdf_withdrawal_api`; CashCore uses `BSC_DATABASE_URL` inheriting `gdf_cashcore_worker`. Apply `database/cashcore-withdrawal-role-grants.sql` as the schema owner and assign those login roles explicitly. The Fantasy and queue API roles cannot read `raw_signed_tx`.
- The authenticated `GET /api/withdrawals/me` route only returns the signed-in user's requests. A queue row is reflected as paid in the Firestore ledger only after the dispatcher marks it `paid`, provides a transaction hash, and reports at least three confirmations; destination, amount, and user are checked against the reserved request before the ledger is completed.
- The existing CashCore worker remains disabled by default and must be deployed and explicitly configured separately. This code change does not install treasury secrets, apply production changes, enable dispatch, sign/broadcast a transaction, or prove BSC liquidity. A real payout remains unavailable until the worker, least-privilege database access, Firebase Admin credentials, and explicit treasury/RPC configuration are verified in the production environment.
- This workspace does not identify the connection between enterprise compute metrics and credited revenue. That is a local integration gap, not a conclusion about the enterprise's earnings model or user entitlements.
- The old `/api/arena/engagement` endpoint, which accepted caller-supplied community weights/pot values and created `PENDING_DISBURSEMENT` payout-shaped records, has also been removed. No engagement event currently creates a server-authoritative GDF_YIELD award.
- There are no Stripe or Stripe Connect dependencies in either package manifest. This is an inventory of this code snapshot, not a statement about the enterprise's other systems.
- The supplied EVM snippet generated a transaction-looking hash without signing or broadcasting a transaction. It must not be used to report a completed transfer. Any production payout implementation must be connected to the enterprise's designated settlement system and must report the outcome from that system.
- The current local snapshot does not connect the engagement counters to the enterprise compute-metric source or settlement system. Arcade and squad activity therefore no longer modifies the wallet balance in the browser.
- The operator has directed that a contest gross pool be allocated 50% / 30% / 15% to first/second/third place and 5% to the enterprise. `allocateContestGrossPool` implements only this exact arithmetic in integer minor units using largest-remainder rounding, so the four shares always sum to the input gross pool. This helper is not connected to an entry-fee, wallet, or settlement route and must not be treated as enabling cash contests or payouts.

## Financial launch gate

Score challenges remain free-to-play and points-only; they do not accept entry fees, create wagers, or pay prizes. The authenticated withdrawal workflow now reserves existing USD ledger earnings, queues a fixed BSC BEP-20 USDT request, and requires an explicit admin review. These code paths are not evidence of treasury liquidity or a production transfer. Until the separately deployed dispatcher is configured and verified, approved requests remain queued and withdrawals are not live-settled.

The 50/30/15/5 arithmetic is now defined against the gross contest pool, with 5% allocated to the enterprise. The pure allocator uses largest-remainder rounding, with ties in fractional remainders resolved in placement order (first, second, third, enterprise). Before any cash contest is launched, the operator must still approve: (1) whether entry fees and cash prizes are permitted and the applicable operator/player jurisdictions; (2) who bears processor fees, chargebacks, and failed or reversed transfers; (3) how tied winners split place allocations and how canceled/void contests and refunds work; and (4) an eligible settlement provider, completed business onboarding, and authoritative success/failure webhook handling. Provider discovery has not established that any provider will approve this fantasy-contest activity. Until these decisions are approved and reviewed, no money movement is permitted.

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
`npm run test:withdrawal-integration` exercises authenticated request creation, exact ledger reservation and SQL queue projection, idempotent retries/conflicts, insufficient-balance and non-admin rejection, admin approval/rejection, and finality-gated ledger reconciliation. It requires Firebase Auth and Firestore emulators plus a disposable local PostgreSQL database; the test refuses non-loopback emulator/database endpoints and uses the demo project ID below.

```powershell
docker run -d --name goat-lab-withdrawal-test-db `
  -e POSTGRES_HOST_AUTH_METHOD=trust `
  -e POSTGRES_DB=goat_lab_withdrawal_test `
  -p 127.0.0.1:55432:5432 postgres:16-alpine

npx -y firebase-tools@latest emulators:start `
  --only auth,firestore --project demo-goat-lab-withdrawal
```

In a third terminal:

```powershell
$env:GCLOUD_PROJECT = "demo-goat-lab-withdrawal"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:WITHDRAWAL_TEST_ADMIN_DATABASE_URL = "postgres://postgres@127.0.0.1:55432/goat_lab_withdrawal_test"
npm run test:withdrawal-integration
```

The test creates and removes uniquely named emulator users and a restricted SQL login. Its finality case sets a local queue row to `paid` with a test-only transaction hash; it does not run CashCore, access production balances, sign, broadcast, or establish that a real transfer occurred. Stop the database with `docker stop goat-lab-withdrawal-test-db` and stop emulators with Ctrl+C.
