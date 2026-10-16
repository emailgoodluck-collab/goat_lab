# Fantasy production bridge

Firebase Hosting serves the live Firestorm SPA, and the fantasy API is hosted on Render so it can use PostgreSQL without requiring Firebase Functions billing. This code snapshot also supports local development and Firebase Functions emulation.

## API implementation

- `src/server.ts` is the Express API used by the Render Docker service and local development.
- `functions/index.js` is retained for local Firebase Functions emulation; no production Cloud Function is deployed.
- Browser requests use the Render API base from `public/api-config.js`. Firebase Hosting serves static application files and does not rewrite `/api/**` to an undeployed function.
- The routed fantasy app opens on a game-space gallery. Destination pages use an in-app icon dock; the Goal Diggers legal/footer block is shown only on the gallery/home route.
- Goal Diggers fantasy players, drafted squads, and confirmed gameweek picks are stored in PostgreSQL by `src/fantasy-sql.ts`; their schema is in `database/fantasy-schema.sql`.
- Season squad locks are keyed by `FANTASY_SEASON_KEY` (defaults to `2026/27`); set it when configuring a different season so managers can register a fresh squad without overwriting prior season locks.
- `npm run db:migrate:fantasy` applies that schema using `DATABASE_URL`. The constructor-only `/constructor/api/fantasy/sync` route synchronizes the player registry from the official FPL feed. Player refreshes do not overwrite squad ownership.
- `npm run db:import:fpl-history` fetches the five most recent completed official FPL gameweeks and upserts each player's official gameweek points into `fpl_gameweek_player_scores` in one SQL transaction. It is safe to rerun and does not create historical GDF manager picks, challenge results, wagers, or wallet entries. The import has been run and verified against the temporary Render database `gdf-fantasy-history`: GW1–GW5 contain 610, 626, 654, 659, and 667 player rows. That free database expires on November 6, 2026 and is not linked to a web service.
- Authenticated read-only endpoints expose the archive: `GET /api/fantasy/history` lists imported gameweeks and their row counts; `GET /api/fantasy/history/:gameweek/scores` returns official player IDs and points for one imported week. Both use the configured `DATABASE_URL`; no squad, challenge, wallet, or payout data is written. Before deploying, use a durable database and configure `DATABASE_URL` and `DATABASE_SSL` as runtime secrets. `render.yaml` declares those settings as unsynchronized and does not contain credentials.
- The local Fantasy hub includes an `FPL History` view that consumes those authenticated endpoints, lets managers select a gameweek, and sorts the archived official player scores. It labels the archive as player points only; it does not imply that historical GDF manager standings or picks are available.
- Authenticated fantasy endpoints use Firebase Auth only to verify identity, then read and write fantasy state in PostgreSQL. The season roster is validated and locked independently; drafting, auto-pick replacement, and clearing are blocked after that lock, while player transfers remain available.
- The Draft Room can auto-pick a complete 15-player roster within position, club, and budget limits, and allows a different squad to be generated before locking. Team Selection separately saves a formation, starting XI, and captain for the current gameweek; weekly confirmation requires a locked season roster.
- Signed-out visitors can use the full draft and lineup flow in browser-local guest mode. Guest selections, roster locks, transfers, and gameweek picks are stored separately in that browser's local storage; they are not written to PostgreSQL or synced to other devices. Signing in switches to the separate account-backed squad; local guest picks are not automatically transferred. The live Hosting domain still needs to be authorized in Firebase Authentication for account sign-in to work.
- Authenticated community posts, replies, manager display names, and score-challenge invitations are stored in PostgreSQL tables declared in `database/fantasy-schema.sql`. Replies update the post count in the same SQL transaction. The Forum currently exposes only the Banter Ground and refreshes posts every 15 seconds while open; it is polling, not a real-time subscription.
- The authenticated Forum manager directory reads Firebase Authentication account IDs and display names, omits email addresses, and overlays saved PostgreSQL profile names. Accounts without a display name appear as “New manager” until the user saves a profile.
- Existing Firestore forum posts and challenges are not copied by this schema change; they remain in Firestore and will not appear in the PostgreSQL-backed routes until separately migrated.
- The authenticated `/api/fantasy/leaderboard` route ranks users with confirmed picks using official FPL live points for their confirmed starting XI, doubling the captain score. It applies competition ranking for ties and caches the feed result for 60 seconds. Manager names are read from PostgreSQL profiles populated from verified sign-in claims. Automatic bench substitutions are not modeled. This route requires both the FPL feed and configured PostgreSQL to be reachable; no rank is synthesized from browser data.
- Score-challenge invitations can be sent from a community post and accepted or declined. Accepting requires both managers to have confirmed starting XIs; the acceptance records those lineups and pins the challenge to the live or next FPL gameweek. Challenge scores use the recorded XIs and official FPL points with captain points doubled. The final score is persisted idempotently when an accepted challenge is next fetched after its gameweek is final. Older accepted invitations without lineup snapshots show as unavailable. This feature does not hold funds, create wagers, or trigger payouts.
- The authenticated `/api/fantasy/me/wallet` route reads `users/{uid}/wallets/primary` from Firestore. The profile can save a manager name, profile note, and BNB Smart Chain BEP-20 wallet address through owner-authenticated API routes. These settings do not initiate a transfer. Wallet reads and profile updates remain unavailable when the API runs in Firebase auth-verification-only mode without Firebase Admin credentials.
- The profile displays the stored coin count, but coin-to-USD conversion is not configured; claiming coins, cash wagering, and withdrawals remain disabled. The profile describes the requested $3 minimum and once-per-week withdrawal policy as future guidance only. There is no weekly request enforcement or submission endpoint in this snapshot.
- The pure `src/financial-ledger.ts` helpers implement available/locked/escrowed/pending-withdrawal/paid-out ledger transitions and enforce a 300-minor-unit minimum for a two-decimal currency. They do not call a provider or write Firestore by themselves.
- No wallet document or withdrawal request was deleted by these code changes. The old withdrawal request submission and provider execution path has not been restored in this workspace.
- This workspace does not identify the connection between enterprise compute metrics and credited revenue. That is a local integration gap, not a conclusion about the enterprise's earnings model or user entitlements.
- The old `/api/arena/engagement` endpoint, which accepted caller-supplied community weights/pot values and created `PENDING_DISBURSEMENT` payout-shaped records, has also been removed. No engagement event currently creates a server-authoritative GDF_YIELD award.
- There are no Stripe or Stripe Connect dependencies in either package manifest. This is an inventory of this code snapshot, not a statement about the enterprise's other systems.
- The supplied EVM snippet generated a transaction-looking hash without signing or broadcasting a transaction. It must not be used to report a completed transfer. Any production payout implementation must be connected to the enterprise's designated settlement system and must report the outcome from that system.
- The current local snapshot does not connect the engagement counters to the enterprise compute-metric source or settlement system. Arcade and squad activity therefore no longer modifies the wallet balance in the browser.
- The operator has directed that a contest gross pool be allocated 50% / 30% / 15% to first/second/third place and 5% to the enterprise. `allocateContestGrossPool` implements only this exact arithmetic in integer minor units using largest-remainder rounding, so the four shares always sum to the input gross pool. This helper is not connected to an entry-fee, wallet, or settlement route and must not be treated as enabling cash contests or payouts.

## Financial launch gate

The safe operating mode remains **free-to-play and points-only**. Score challenges do not accept entry fees, create wagers, reserve funds, credit earnings, or pay prizes. Wallet data is read-only legacy data; no withdrawal processing or settlement provider is connected. Retired payout routes must remain absent (404), and the existing financial-route regression test guards that behavior. Do not enable financial features or describe a stored wallet field as payable earnings.

The 50/30/15/5 arithmetic is now defined against the gross contest pool, with 5% allocated to the enterprise. The pure allocator uses largest-remainder rounding, with ties in fractional remainders resolved in placement order (first, second, third, enterprise). Before any cash contest is launched, the operator must still approve: (1) whether entry fees and cash prizes are permitted and the applicable operator/player jurisdictions; (2) who bears processor fees, chargebacks, and failed or reversed transfers; (3) how tied winners split place allocations and how canceled/void contests and refunds work; and (4) an eligible settlement provider, completed business onboarding, and authoritative success/failure webhook handling. Provider discovery has not established that any provider will approve this fantasy-contest activity. Until these decisions are approved and reviewed, no money movement is permitted.

The Render API container applies the idempotent PostgreSQL schema before starting the server. It must be able to reach the PostgreSQL server, and its database user must be allowed to create the schema tables and indexes. A database reachable only on a developer's local machine is not suitable for the deployed service. Configure `DATABASE_URL` (and `DATABASE_SSL` where required) as runtime secrets and verify connectivity from the service environment.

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

Database-backed integration checks additionally require a running PostgreSQL instance configured through `DATABASE_URL`; the Firebase emulator alone does not validate fantasy persistence.

The emulator project is isolated from production. The current API change requires a Render release and the PostgreSQL schema migration; it does not require enabling Firebase billing or deploying Cloud Functions.
