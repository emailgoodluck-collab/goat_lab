import assert from 'node:assert/strict';
import test from 'node:test';
import { FirestoreWalletReadError, readFirestoreWallet } from '../dist/firebase-firestore-rest.js';

test('wallet REST read forwards the user token and decodes only approved wallet fields', async () => {
    const previousProjectId = process.env.FIREBASE_WEB_PROJECT_ID;
    process.env.FIREBASE_WEB_PROJECT_ID = 'fantasy-edge-2hlqj';
    let requestedUrl;
    let requestedAuthorization;

    try {
        const wallet = await readFirestoreWallet('manager-123', 'firebase-id-token', async (url, init) => {
            requestedUrl = String(url);
            requestedAuthorization = new Headers(init?.headers).get('Authorization');
            return new Response(JSON.stringify({
                fields: {
                    coins: { integerValue: '75' },
                    availableEarningsMinor: { integerValue: '12345' },
                    updatedAt: { timestampValue: '2026-10-10T12:00:00Z' },
                    privateField: { stringValue: 'must not be returned' },
                },
            }), { status: 200 });
        });

        assert.equal(requestedUrl, 'https://firestore.googleapis.com/v1/projects/fantasy-edge-2hlqj/databases/(default)/documents/users/manager-123/wallets/primary');
        assert.equal(requestedAuthorization, 'Bearer firebase-id-token');
        assert.deepEqual(wallet, {
            coins: 75,
            availableEarningsMinor: 12345,
            updatedAt: '2026-10-10T12:00:00Z',
        });
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_WEB_PROJECT_ID;
        else process.env.FIREBASE_WEB_PROJECT_ID = previousProjectId;
    }
});

test('wallet REST read treats a missing wallet document as absent', async () => {
    const previousProjectId = process.env.FIREBASE_WEB_PROJECT_ID;
    process.env.FIREBASE_WEB_PROJECT_ID = 'fantasy-edge-2hlqj';

    try {
        const wallet = await readFirestoreWallet('manager-123', 'firebase-id-token', async () => {
            return new Response(null, { status: 404 });
        });
        assert.equal(wallet, null);
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_WEB_PROJECT_ID;
        else process.env.FIREBASE_WEB_PROJECT_ID = previousProjectId;
    }
});

test('wallet REST read reports Firestore rule denial explicitly', async () => {
    const previousProjectId = process.env.FIREBASE_WEB_PROJECT_ID;
    process.env.FIREBASE_WEB_PROJECT_ID = 'fantasy-edge-2hlqj';

    try {
        await assert.rejects(
            readFirestoreWallet('manager-123', 'firebase-id-token', async () => {
                return new Response(null, { status: 403 });
            }),
            (error) => error instanceof FirestoreWalletReadError && error.status === 403,
        );
    } finally {
        if (previousProjectId === undefined) delete process.env.FIREBASE_WEB_PROJECT_ID;
        else process.env.FIREBASE_WEB_PROJECT_ID = previousProjectId;
    }
});
