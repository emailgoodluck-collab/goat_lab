# Fantasy production bridge

The currently deployed MVP is Firebase-only:

- Firebase Hosting serves the Firestorm SPA.
- Firebase Authentication and Firestore remain the intended identity/data layer.
- With no external API origin configured, the browser uses the local MVP player board and local selection persistence.
- The live app does not claim that local data is durable Firestore data.

This mode intentionally avoids Google Cloud billing. It is suitable for validating the fantasy draft, community rooms, and navigation with a small group. It is not yet suitable for shared authenticated squads, real-money withdrawals, or authoritative competitive scoring.

## Optional trusted API

`src/server.ts` and `Dockerfile.express` provide the trusted Firebase Admin API for a later external host. Render is currently blocked by that account's payment-verification requirement, so the API is not live.

When a viable host is available:

1. Deploy the Docker service with Firebase Admin credentials supplied only as server environment variables.
2. Set the public `window.__FANTASY_API_BASE__` value in `public/api-config.js`.
3. Supply the public Firebase web configuration in the same file for browser sign-in.
4. Deploy Hosting again.
5. Verify ID-token authentication, server-side fantasy validation, and Firestore writes before enabling shared play.

The browser Firebase configuration is public client configuration. Never place Firebase Admin credentials, service-account JSON, payment secrets, or private keys in `public/`.

## Verify the current Firebase-only deployment

```powershell
curl.exe -I https://fantasy-edge-2hlqj.web.app/
curl.exe -I https://fantasy-edge-2hlqj.web.app/fantasy
curl.exe -I https://fantasy-edge-2hlqj.web.app/draft
curl.exe -I https://fantasy-edge-2hlqj.web.app/community
```

These routes should resolve to the deployed SPA. The Draft Room should render a local MVP board rather than fail on an unavailable `/api/runtime-config` endpoint.

Withdrawals remain test-only until the trusted API has idempotency, approval workflow, audit logging, reconciliation, KYC/AML controls, and server-side authority.
