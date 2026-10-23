# Goal Diggers Fantasy

Goal Diggers Fantasy is a fantasy-football application with a browser client, authenticated API, manager squads and lineups, community challenges, leaderboard/history views, and wallet accounting.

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
- Reward funding and allocation require operator reconciliation. Engagement scores alone do not create funded earnings. Do not represent a contest entry, prize pool, conversion, or payout as active unless a corresponding production flow and funding source are implemented and verified.
