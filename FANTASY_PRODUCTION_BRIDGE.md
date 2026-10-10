# Fantasy production bridge

Firebase Hosting serves the Firestorm SPA. The Express API runs separately on Cloud Run as `fantasy-api`.

## One-time Google Cloud setup

1. Install or update Google Cloud CLI.
2. Authenticate the account that owns `fantasy-edge-2hlqj`:

```powershell
gcloud auth login
gcloud config set project fantasy-edge-2hlqj
```

3. The API verifies Firebase ID tokens without a service-account key. The wallet read forwards the caller's verified ID token to Firestore so Firestore Security Rules authorize access as that user; it does not require Firestore Admin credentials.

4. Set the Firebase web API key in the current PowerShell session:

```powershell
$env:FIREBASE_WEB_API_KEY = 'your-firebase-web-api-key'
```

## Deploy the API

Run from the repository root:

```powershell
.\deploy_fantasy_cloudrun.ps1
```

The script builds `Dockerfile.express`, deploys Cloud Run service `fantasy-api` in `us-central1`, and uses Application Default Credentials at runtime.

## Attach Hosting to the API

After the Cloud Run deploy succeeds, publish the Hosting rewrite:

```powershell
firebase deploy --only hosting
```

`firebase.json` routes `/api/**` to Cloud Run and all other paths to the SPA.

## Verify

```powershell
curl.exe https://fantasy-edge-2hlqj.web.app/api/fantasy/players
curl.exe -i -X POST https://fantasy-edge-2hlqj.web.app/api/fantasy/draft -H 'Content-Type: application/json' --data-raw '{}'
```

The player request should return the Firestore catalogue. The draft request should return `401 auth_required` because it has no Firebase bearer token.

## Season squad and weekly lineup

`FANTASY_SEASON_KEY` identifies the season roster lock and defaults to `2026/27`. Managers can auto-pick or replace an unlocked 15-player roster, then call `POST /api/fantasy/squad/lock` to register it. Drafting, clearing, or replacing is blocked after registration; transfers remain allowed. Weekly formation and starting-XI confirmation is a separate action and requires a locked season roster.

Never commit Firebase admin JSON keys, browser profiles, or runtime secrets.

## Wallet access

`GET /api/fantasy/me/wallet` reads `/users/{uid}/wallets/primary` through the Firestore REST API using the same Firebase ID token that the caller supplied. Firestore Security Rules enforce the existing owner-only read rule. Existing wallet balances remain in Firestore; the API does not substitute empty balances if Firestore is unavailable or denies access. No Firebase Admin service-account key or billing change is required for this read path.
