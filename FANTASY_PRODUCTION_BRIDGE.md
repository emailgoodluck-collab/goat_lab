# Fantasy production bridge

Firebase Hosting serves the Firestorm SPA. The Express API runs separately on Cloud Run as `fantasy-api`.

## One-time Google Cloud setup

1. Install or update Google Cloud CLI.
2. Authenticate the account that owns `fantasy-edge-2hlqj`:

```powershell
gcloud auth login
gcloud config set project fantasy-edge-2hlqj
```

3. Ensure the Cloud Run runtime service account can access Firestore and Firebase Auth. Grant it a least-privilege role in Google Cloud IAM, such as `Cloud Datastore User`, and do not put a service-account JSON key in the container.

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

Never commit Firebase admin JSON keys, browser profiles, or runtime secrets.
