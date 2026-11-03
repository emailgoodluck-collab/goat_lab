import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import express from "express";
import test from "node:test";
import { createWithdrawalRoutes } from "../dist/withdrawal-routes.js";
import { getFirebaseAdminAuth, getFirestoreDb } from "../dist/firebase-admin.js";
import { getWithdrawalSqlPool } from "../dist/fantasy-sql.js";

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const testProjectId = "demo-goat-lab-withdrawal";
const testDatabaseName = "goat_lab_withdrawal_test";
const payoutAddress = `0x${"1".repeat(40)}`;
const ledger = (availableEarningsMinor) => ({
    availableEarningsMinor,
    lockedEarningsMinor: 0,
    escrowedWagersMinor: 0,
    pendingWithdrawalMinor: 0,
    paidOutMinor: 0,
    currency: "USD",
    currencyExponent: 2,
});

function emulatorHost(value, name) {
    if (!value) throw new Error(`${name} must point to the local Firebase emulator.`);
    const url = new URL(`http://${value}`);
    if (!["127.0.0.1", "localhost", "::1"].includes(url.hostname)) {
        throw new Error(`${name} must use a loopback address; production endpoints are not allowed.`);
    }
    return url.host;
}

function localDatabaseUrl(value, name) {
    if (!value) throw new Error(`${name} must point to the disposable local test database.`);
    const url = new URL(value);
    if (!["127.0.0.1", "localhost", "::1"].includes(url.hostname)
        || url.pathname !== `/${testDatabaseName}`) {
        throw new Error(`${name} must use a loopback host and database ${testDatabaseName}.`);
    }
    return url;
}

async function createEmulatorUser(email) {
    const host = emulatorHost(process.env.FIREBASE_AUTH_EMULATOR_HOST, "FIREBASE_AUTH_EMULATOR_HOST");
    const response = await fetch(
        `http://${host}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email,
                password: "emulator-only-password-123",
                returnSecureToken: true,
            }),
        },
    );
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.equal(typeof body.localId, "string");
    assert.equal(typeof body.idToken, "string");
    return { uid: body.localId, token: body.idToken };
}

async function requestJson(baseUrl, route, { token, method = "GET", body } = {}) {
    const response = await fetch(`${baseUrl}${route}`, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { response, body: await response.json() };
}

test("authenticated withdrawal, review, queue projection, and settlement use only local emulators", async (t) => {
    assert.equal(process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT, testProjectId);
    const authEmulator = emulatorHost(process.env.FIREBASE_AUTH_EMULATOR_HOST, "FIREBASE_AUTH_EMULATOR_HOST");
    const firestoreEmulator = emulatorHost(process.env.FIRESTORE_EMULATOR_HOST, "FIRESTORE_EMULATOR_HOST");
    assert.equal(authEmulator, process.env.FIREBASE_AUTH_EMULATOR_HOST);
    assert.equal(firestoreEmulator, process.env.FIRESTORE_EMULATOR_HOST);

    const adminUrl = localDatabaseUrl(
        process.env.WITHDRAWAL_TEST_ADMIN_DATABASE_URL,
        "WITHDRAWAL_TEST_ADMIN_DATABASE_URL",
    );
    const adminPool = new Pool({ connectionString: adminUrl.toString() });
    let apiPool;
    let server;
    const suffix = `${process.pid}-${Date.now()}`;
    const testRole = `gdf_withdrawal_test_${process.pid}_${Date.now()}`;
    const users = [];
    const createdRequestIds = [];

    try {
        const databaseSchema = readFileSync(
            path.join(projectDirectory, "database", "cashcore-withdrawal-worker.sql"),
            "utf8",
        );
        const grants = readFileSync(
            path.join(projectDirectory, "database", "cashcore-withdrawal-role-grants.sql"),
            "utf8",
        );
        await adminPool.query(databaseSchema);
        await adminPool.query(grants);

        const rolePassword = `test${crypto.randomUUID().replaceAll("-", "")}`;
        await adminPool.query(
            `CREATE ROLE ${testRole} LOGIN PASSWORD '${rolePassword}'`,
        );
        await adminPool.query(`GRANT gdf_withdrawal_api TO ${testRole}`);
        const apiUrl = new URL(adminUrl);
        apiUrl.username = testRole;
        apiUrl.password = rolePassword;
        process.env.WITHDRAWAL_DATABASE_URL = apiUrl.toString();

        const user = await createEmulatorUser(`withdrawal-user-${suffix}@example.test`);
        const regularReviewer = await createEmulatorUser(`withdrawal-reviewer-${suffix}@example.test`);
        const adminReviewer = await createEmulatorUser(`withdrawal-admin-${suffix}@example.test`);
        users.push(user, regularReviewer, adminReviewer);

        const db = getFirestoreDb();
        const adminAuth = getFirebaseAdminAuth();
        await Promise.all([
            db.collection("users").doc(user.uid).set({
                payoutNetwork: "bnb-smart-chain-bep20-usdt",
                payoutAddress,
            }),
            db.collection("users").doc(user.uid).collection("wallets").doc("primary").set({
                ...ledger(100),
                coins: 500,
                fundedCoins: 500,
            }),
            db.doc(`admins/roles/members/${adminReviewer.uid}`).set({ role: "admin" }),
        ]);

        apiPool = getWithdrawalSqlPool();
        const { rows: roleRows } = await apiPool.query("SELECT current_user");
        assert.equal(roleRows[0].current_user, testRole);

        const app = express();
        app.use(express.json());
        app.use("/api/withdrawals", createWithdrawalRoutes());
        server = app.listen(0);
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });
        const address = server.address();
        assert.ok(address && typeof address === "object");
        const baseUrl = `http://127.0.0.1:${address.port}/api/withdrawals`;

        const unauthenticated = await requestJson(baseUrl, "/request", {
            method: "POST",
            body: { amountMinor: 300, idempotencyKey: "test-withdrawal-key-001" },
        });
        assert.equal(unauthenticated.response.status, 401);

        const belowMinimum = await requestJson(baseUrl, "/request", {
            token: user.token,
            method: "POST",
            body: { amountMinor: 299, idempotencyKey: "test-withdrawal-key-002" },
        });
        assert.equal(belowMinimum.response.status, 400);

        const idempotencyKey = "test-withdrawal-key-001";
        const firstRequest = await requestJson(baseUrl, "/request", {
            token: user.token,
            method: "POST",
            body: { amountMinor: 300, idempotencyKey },
        });
        assert.equal(firstRequest.response.status, 201, JSON.stringify(firstRequest.body));
        const requestId = firstRequest.body.request.requestId;
        createdRequestIds.push(requestId);
        assert.equal(firstRequest.body.request.status, "REQUESTED");
        assert.equal(firstRequest.body.request.dispatchStatus, "pending_approval");
        assert.equal(firstRequest.body.request.walletAddress, payoutAddress);
        assert.equal("coinsReserved" in firstRequest.body.request, false);

        const nonAdminQueue = await requestJson(baseUrl, "/admin/queue", {
            token: regularReviewer.token,
        });
        assert.equal(nonAdminQueue.response.status, 403);
        assert.equal(nonAdminQueue.body.error, "admin_role_required");

        const adminQueue = await requestJson(baseUrl, "/admin/queue", {
            token: adminReviewer.token,
        });
        assert.equal(adminQueue.response.status, 200, JSON.stringify(adminQueue.body));
        assert.equal(adminQueue.body.success, true);
        assert.equal(adminQueue.body.requests.some((request) => request.requestId === requestId), true);

        const walletRef = db.collection("users").doc(user.uid).collection("wallets").doc("primary");
        let walletSnapshot = await walletRef.get();
        assert.equal(walletSnapshot.data().availableEarningsMinor, 0);
        assert.equal(walletSnapshot.data().pendingWithdrawalMinor, 300);
        assert.equal(walletSnapshot.data().coins, 300);
        assert.equal(walletSnapshot.data().fundedCoins, 300);
        const coinReservation = await db.collection("users").doc(user.uid)
            .collection("ledger_entries").doc(`withdrawal_coins_${requestId}`).get();
        assert.equal(coinReservation.data().type, "COIN_WITHDRAWAL_RESERVATION");
        assert.equal(coinReservation.data().coinsReserved, 200);
        assert.equal(coinReservation.data().amountMinor, 200);

        let queueResult = await adminPool.query(
            `SELECT user_id, destination_address, usdt_amount_units::text, status,
                    balance_reservation_id, balance_reserved_at
             FROM withdrawal_requests WHERE id = $1`,
            [requestId],
        );
        assert.equal(queueResult.rowCount, 1);
        assert.equal(queueResult.rows[0].user_id, user.uid);
        assert.equal(queueResult.rows[0].destination_address, payoutAddress);
        assert.equal(queueResult.rows[0].usdt_amount_units, "3000000000000000000");
        assert.equal(queueResult.rows[0].status, "pending_approval");
        assert.equal(queueResult.rows[0].balance_reservation_id, requestId);
        assert.ok(queueResult.rows[0].balance_reserved_at);

        const duplicateRequest = await requestJson(baseUrl, "/request", {
            token: user.token,
            method: "POST",
            body: { amountMinor: 300, idempotencyKey },
        });
        assert.equal(duplicateRequest.response.status, 201);
        assert.equal(duplicateRequest.body.request.requestId, requestId);
        walletSnapshot = await walletRef.get();
        assert.equal(walletSnapshot.data().availableEarningsMinor, 0);
        assert.equal(walletSnapshot.data().pendingWithdrawalMinor, 300);
        assert.equal(walletSnapshot.data().coins, 300);

        const idempotencyConflict = await requestJson(baseUrl, "/request", {
            token: user.token,
            method: "POST",
            body: { amountMinor: 400, idempotencyKey },
        });
        assert.equal(idempotencyConflict.response.status, 409);

        const insufficient = await requestJson(baseUrl, "/request", {
            token: user.token,
            method: "POST",
            body: { amountMinor: 800, idempotencyKey: "test-withdrawal-key-003" },
        });
        assert.equal(insufficient.response.status, 409);

        const nonAdminReview = await requestJson(baseUrl, "/review", {
            token: regularReviewer.token,
            method: "POST",
            body: { requestId, decision: "APPROVED" },
        });
        assert.equal(nonAdminReview.response.status, 403);

        const approval = await requestJson(baseUrl, "/review", {
            token: adminReviewer.token,
            method: "POST",
            body: { requestId, decision: "APPROVED" },
        });
        assert.equal(approval.response.status, 200, JSON.stringify(approval.body));
        assert.equal(approval.body.request.dispatchStatus, "approved");
        queueResult = await adminPool.query(
            "SELECT status, approved_by, approved_at FROM withdrawal_requests WHERE id = $1",
            [requestId],
        );
        assert.equal(queueResult.rows[0].status, "approved");
        assert.equal(queueResult.rows[0].approved_by, adminReviewer.uid);
        assert.ok(queueResult.rows[0].approved_at);

        const rejectedRequest = await requestJson(baseUrl, "/request", {
            token: user.token,
            method: "POST",
            body: { amountMinor: 300, idempotencyKey: "test-withdrawal-key-004" },
        });
        assert.equal(rejectedRequest.response.status, 201);
        const rejectedId = rejectedRequest.body.request.requestId;
        createdRequestIds.push(rejectedId);

        const rejection = await requestJson(baseUrl, "/review", {
            token: adminReviewer.token,
            method: "POST",
            body: { requestId: rejectedId, decision: "REJECTED" },
        });
        assert.equal(rejection.response.status, 200);
        assert.equal(rejection.body.request.status, "REJECTED");
        queueResult = await adminPool.query(
            "SELECT status, last_error_code FROM withdrawal_requests WHERE id = $1",
            [rejectedId],
        );
        assert.equal(queueResult.rows[0].status, "rejected");
        assert.equal(queueResult.rows[0].last_error_code, "operator_rejected");
        walletSnapshot = await walletRef.get();
        assert.equal(walletSnapshot.data().availableEarningsMinor, 300);
        assert.equal(walletSnapshot.data().pendingWithdrawalMinor, 300);
        assert.equal(walletSnapshot.data().coins, 0);

        await adminPool.query(
            `UPDATE withdrawal_requests
             SET status = 'paid', tx_nonce = 1, raw_signed_tx = decode('deadbeef', 'hex'),
                 tx_hash = $2, confirmation_count = 2
             WHERE id = $1`,
            [requestId, `0x${"a".repeat(64)}`],
        );
        const belowFinality = await requestJson(baseUrl, "/me", { token: user.token });
        assert.equal(belowFinality.response.status, 409);
        assert.equal(belowFinality.body.error, "dispatch_finality_unverified");
        walletSnapshot = await walletRef.get();
        assert.equal(walletSnapshot.data().pendingWithdrawalMinor, 300);
        assert.equal(walletSnapshot.data().paidOutMinor, 0);

        await adminPool.query(
            "UPDATE withdrawal_requests SET confirmation_count = 3 WHERE id = $1",
            [requestId],
        );
        const history = await requestJson(baseUrl, "/me", { token: user.token });
        assert.equal(history.response.status, 200, JSON.stringify(history.body));
        const settledRequest = history.body.requests.find((request) => request.requestId === requestId);
        assert.equal(settledRequest.status, "CONFIRMED");
        assert.equal(settledRequest.confirmationCount, 3);
        walletSnapshot = await walletRef.get();
        assert.equal(walletSnapshot.data().availableEarningsMinor, 300);
        assert.equal(walletSnapshot.data().pendingWithdrawalMinor, 0);
        assert.equal(walletSnapshot.data().paidOutMinor, 300);

        t.diagnostic("All Firestore and SQL writes were confined to demo emulators and the local test database.");
    } finally {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((error) => error ? reject(error) : resolve());
            });
        }
        if (apiPool) await apiPool.end();
        for (const requestId of createdRequestIds) {
            await adminPool.query("DELETE FROM withdrawal_requests WHERE id = $1", [requestId]);
        }
        if (users.length > 0) {
            const db = getFirestoreDb();
            for (const user of users) {
                await db.doc(`admins/roles/members/${user.uid}`).delete();
                await db.collection("users").doc(user.uid).collection("wallets").doc("primary").delete();
                await db.collection("users").doc(user.uid).delete();
                await db.collection("withdrawal_requests").where("uid", "==", user.uid).get()
                    .then((snapshot) => Promise.all(snapshot.docs.map((doc) => doc.ref.delete())));
                await getFirebaseAdminAuth().deleteUser(user.uid);
            }
        }
        await adminPool.query(`DROP ROLE IF EXISTS ${testRole}`);
        await adminPool.end();
    }
});
