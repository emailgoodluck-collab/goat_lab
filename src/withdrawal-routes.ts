import { createHash } from "node:crypto";
import { Request, Response, Router } from "express";
import type { DocumentData } from "firebase-admin/firestore";
import { z } from "zod";
import { AUTHORITATIVE_CONVERSION_POLICY, convertGameCreditsToUsdMinor } from "./conversion-policy.js";
import { getFirebaseAdminAuth, getFirestoreDb } from "./firebase-admin.js";
import { completeWithdrawal, parseEarningsLedger, releaseWithdrawal, reserveWithdrawal, MIN_WITHDRAWAL_MINOR_UNITS } from "./financial-ledger.js";
import { getWithdrawalSqlPool } from "./fantasy-sql.js";

const BSC_USDT_NETWORK = "bnb-smart-chain-bep20-usdt";
const requestSchema = z.object({
    amountMinor: z.number().int().positive().max(100_000_000),
    idempotencyKey: z.string().min(16).max(128).regex(/^[A-Za-z0-9_-]+$/),
});
const reviewSchema = z.object({
    requestId: z.string().min(1).max(128),
    decision: z.enum(["APPROVED", "REJECTED"]),
    reviewerNote: z.string().max(280).optional(),
});

interface WithdrawalRequestRecord {
    requestId: string;
    uid: string;
    idempotencyKey: string;
    amountMinor: number;
    coinsReserved: number;
    asset: "USDT";
    network: typeof BSC_USDT_NETWORK;
    walletAddress: string;
    currency: "USD";
    currencyExponent: 2;
    balanceReservationId: string;
    reservedAt: string;
    status: "REQUESTED" | "APPROVED" | "REJECTED" | "CONFIRMED";
    createdAt: string;
    updatedAt: string;
    reviewedBy?: string;
    reviewedAt?: string;
    txHash?: string;
    dispatchSyncState?: "pending" | "synced";
}

interface DispatchRow {
    id: string;
    user_id: string;
    destination_address: string;
    usdt_amount_units: string;
    status: string;
    tx_hash: string | null;
    confirmation_count: number;
    last_error_code: string | null;
}

class WithdrawalError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
    ) {
        super(code);
    }
}

async function requireWithdrawalQueueDatabase(): Promise<void> {
    if (!process.env.WITHDRAWAL_DATABASE_URL?.trim()) {
        throw new WithdrawalError(503, "withdrawal_database_unavailable");
    }
    try {
        await getWithdrawalSqlPool().query("SELECT id FROM withdrawal_requests LIMIT 0");
    } catch (error) {
        console.error("Withdrawal queue database readiness check failed:", error);
        throw new WithdrawalError(503, "withdrawal_database_unavailable");
    }
}

function requestDocumentId(uid: string, idempotencyKey: string): string {
    return `wd_${createHash("sha256").update(`${uid}:${idempotencyKey}`).digest("hex")}`;
}

export function coinsRequiredForUsdMinor(amountMinor: number): number {
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
        throw new WithdrawalError(400, "invalid_withdrawal_amount");
    }
    const creditsPerUsd = BigInt(AUTHORITATIVE_CONVERSION_POLICY.creditsPerUsdt);
    const minorUnitsPerUsd = 100n;
    const requiredCredits = BigInt(amountMinor) * creditsPerUsd;
    if (requiredCredits % minorUnitsPerUsd !== 0n) {
        throw new WithdrawalError(400, "withdrawal_amount_not_representable");
    }
    const coins = Number(requiredCredits / minorUnitsPerUsd);
    if (!Number.isSafeInteger(coins)) {
        throw new WithdrawalError(400, "invalid_withdrawal_amount");
    }
    return coins;
}

export function adminRoleDocumentPath(uid: string): string {
    return `admins/roles/members/${uid}`;
}

export function toUsdtBaseUnits(amountMinor: number): string {
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
        throw new Error("invalid_withdrawal_amount");
    }
    return (BigInt(amountMinor) * 10n ** 16n).toString();
}

function firestoreRequestData(value: DocumentData, requestId: string): WithdrawalRequestRecord {
    return { ...value, requestId } as WithdrawalRequestRecord;
}

function mapLedgerError(error: unknown): WithdrawalError | undefined {
    const message = error instanceof Error ? error.message : "";
    if (message === "below_minimum_withdrawal") {
        return new WithdrawalError(400, "withdrawal_minimum_not_met");
    }
    if (message === "insufficient_available_earnings") {
        return new WithdrawalError(409, message);
    }
    if (message === "pending_withdrawal_balance_mismatch") {
        return new WithdrawalError(409, "wallet_state_mismatch");
    }
    if (message === "invalid_currency" || message === "invalid_currency_exponent") {
        return new WithdrawalError(409, "withdrawal_currency_unsupported");
    }
    if (message.startsWith("invalid_") || message === "ledger_amount_overflow") {
        return new WithdrawalError(409, "withdrawal_ledger_unavailable");
    }
    return undefined;
}

async function requireAuthenticatedUser(req: Request, res: Response): Promise<string | null> {
    const match = (req.header("authorization") || "").match(/^Bearer\s+(.+)$/i);
    if (!match) {
        res.status(401).json({ success: false, error: "auth_required" });
        return null;
    }

    let auth: ReturnType<typeof getFirebaseAdminAuth>;
    try {
        auth = getFirebaseAdminAuth();
    } catch (error) {
        console.error("Withdrawal Firebase auth initialization failed:", error);
        res.status(503).json({ success: false, error: "auth_service_unavailable" });
        return null;
    }

    try {
        return (await auth.verifyIdToken(match[1])).uid;
    } catch (error) {
        console.error("Withdrawal Firebase token verification failed:", error);
        res.status(401).json({ success: false, error: "invalid_auth_token" });
        return null;
    }
}

function sendError(res: Response, error: unknown, operation: string) {
    if (error instanceof WithdrawalError) {
        return res.status(error.status).json({ success: false, error: error.code });
    }
    console.error(`${operation} failed:`, error);
    return res.status(503).json({ success: false, error: "withdrawal_service_unavailable" });
}

function dispatchStatusFor(request: WithdrawalRequestRecord): string {
    if (request.status === "REJECTED") return "rejected";
    if (request.status === "APPROVED") return "approved";
    return "pending_approval";
}

async function ensureDispatchRow(request: WithdrawalRequestRecord): Promise<DispatchRow> {
    if (request.status === "CONFIRMED") {
        throw new WithdrawalError(503, "settled_queue_record_missing");
    }
    const status = dispatchStatusFor(request);
    const approved = status === "approved";
    const pool = getWithdrawalSqlPool();
    await pool.query(
        `INSERT INTO withdrawal_requests (
            id, user_id, idempotency_key, destination_address, usdt_amount_units,
            status, balance_reservation_id, balance_reserved_at, approved_by, approved_at
        ) VALUES ($1, $2, $3, $4, $5::numeric, $6, $7, $8::timestamptz, $9, $10::timestamptz)
        ON CONFLICT (id) DO NOTHING`,
        [
            request.requestId,
            request.uid,
            request.idempotencyKey,
            request.walletAddress,
            toUsdtBaseUnits(request.amountMinor),
            status,
            request.balanceReservationId,
            request.reservedAt,
            approved ? request.reviewedBy || null : null,
            approved ? request.reviewedAt || null : null,
        ],
    );

    let result = await pool.query<DispatchRow>(
        `SELECT id, user_id, destination_address, usdt_amount_units::text,
                status, tx_hash, confirmation_count, last_error_code
         FROM withdrawal_requests WHERE id = $1`,
        [request.requestId],
    );
    if (result.rowCount !== 1) {
        throw new WithdrawalError(503, "withdrawal_queue_sync_pending");
    }

    const row = result.rows[0];
    if (row.user_id !== request.uid
        || row.destination_address.toLowerCase() !== request.walletAddress.toLowerCase()
        || row.usdt_amount_units !== toUsdtBaseUnits(request.amountMinor)) {
        throw new WithdrawalError(409, "withdrawal_idempotency_conflict");
    }

    if (request.status === "APPROVED" && row.status === "pending_approval") {
        await pool.query(
            `UPDATE withdrawal_requests
             SET status = 'approved', approved_by = $2, approved_at = $3::timestamptz, updated_at = now()
             WHERE id = $1 AND status = 'pending_approval'`,
            [request.requestId, request.reviewedBy, request.reviewedAt],
        );
    } else if (request.status === "REJECTED" && row.status === "pending_approval") {
        await pool.query(
            `UPDATE withdrawal_requests
             SET status = 'rejected', last_error_code = 'operator_rejected', updated_at = now()
             WHERE id = $1 AND status = 'pending_approval'`,
            [request.requestId],
        );
    }

    result = await pool.query<DispatchRow>(
        `SELECT id, user_id, destination_address, usdt_amount_units::text,
                status, tx_hash, confirmation_count, last_error_code
         FROM withdrawal_requests WHERE id = $1`,
        [request.requestId],
    );
    if (result.rowCount !== 1) {
        throw new WithdrawalError(503, "withdrawal_queue_sync_pending");
    }
    const dispatch = result.rows[0];
    const db = getFirestoreDb();
    const ref = db.collection("withdrawal_requests").doc(request.requestId);
    await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) throw new WithdrawalError(409, "withdrawal_record_missing");
        const current = snapshot.data() || {};
        if (current.status === request.status && current.updatedAt === request.updatedAt) {
            transaction.update(ref, {
                dispatchSyncState: "synced",
                dispatchSyncedAt: new Date().toISOString(),
            });
        }
    });
    return dispatch;
}

async function reconcilePaidRequest(requestId: string, uid: string, dispatch: DispatchRow): Promise<void> {
    if (dispatch.status !== "paid") return;
    if (!dispatch.tx_hash || !/^0x[a-fA-F0-9]{64}$/.test(dispatch.tx_hash)
        || dispatch.confirmation_count < 3) {
        throw new WithdrawalError(409, "dispatch_finality_unverified");
    }

    const db = getFirestoreDb();
    const requestRef = db.collection("withdrawal_requests").doc(requestId);
    const walletRef = db.collection("users").doc(uid).collection("wallets").doc("primary");
    const now = new Date().toISOString();
    await db.runTransaction(async (transaction) => {
        const [requestSnapshot, walletSnapshot] = await Promise.all([
            transaction.get(requestRef),
            transaction.get(walletRef),
        ]);
        if (!requestSnapshot.exists) throw new WithdrawalError(409, "withdrawal_record_missing");
        const request = requestSnapshot.data() as WithdrawalRequestRecord;
        if (request.uid !== uid) throw new WithdrawalError(404, "withdrawal_not_found");
        if (dispatch.user_id !== uid
            || dispatch.destination_address.toLowerCase() !== request.walletAddress.toLowerCase()
            || dispatch.usdt_amount_units !== toUsdtBaseUnits(request.amountMinor)) {
            throw new WithdrawalError(409, "withdrawal_dispatch_mismatch");
        }
        if (request.status === "CONFIRMED") return;
        if (request.status !== "APPROVED") {
            throw new WithdrawalError(409, "withdrawal_state_mismatch");
        }

        const ledger = completeWithdrawal(
            parseEarningsLedger(walletSnapshot.data() || {}),
            request.amountMinor,
        );
        transaction.set(walletRef, { ...ledger, updatedAt: now }, { merge: true });
        transaction.update(requestRef, {
            status: "CONFIRMED",
            txHash: dispatch.tx_hash,
            confirmationCount: dispatch.confirmation_count,
            settledAt: now,
            updatedAt: now,
        });
    });
}

function publicRequest(request: WithdrawalRequestRecord, dispatch?: DispatchRow) {
    const dispatchStatus = dispatch?.status || dispatchStatusFor(request);
    return {
        requestId: request.requestId,
        amountMinor: request.amountMinor,
        asset: request.asset,
        network: request.network,
        walletAddress: request.walletAddress,
        status: request.status === "CONFIRMED" || dispatchStatus === "paid"
            ? "CONFIRMED"
            : dispatchStatus === "rejected"
                ? "REJECTED"
                : dispatchStatus === "manual_review" || dispatchStatus === "failed"
                    ? "MANUAL_REVIEW"
                    : ["approved", "signing", "broadcast", "confirming"].includes(dispatchStatus)
                        ? "PROCESSING"
                        : request.status,
        dispatchStatus,
        txHash: dispatch?.tx_hash || request.txHash || null,
        confirmationCount: dispatch?.confirmation_count || 0,
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
    };
}

export function createWithdrawalRoutes(): Router {
    const router = Router();

    router.post("/request", async (req, res) => {
        const uid = await requireAuthenticatedUser(req, res);
        if (!uid) return;
        const parsed = requestSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: "invalid_withdrawal_request" });
        }
        if (parsed.data.amountMinor < MIN_WITHDRAWAL_MINOR_UNITS) {
            return res.status(400).json({ success: false, error: "withdrawal_minimum_not_met" });
        }
        res.setHeader("Cache-Control", "private, no-store");

        try {
            await requireWithdrawalQueueDatabase();
            const db = getFirestoreDb();
            const requestId = requestDocumentId(uid, parsed.data.idempotencyKey);
            const requestRef = db.collection("withdrawal_requests").doc(requestId);
            const profileRef = db.collection("users").doc(uid);
            const walletRef = profileRef.collection("wallets").doc("primary");
            const now = new Date().toISOString();
            let request: WithdrawalRequestRecord | undefined;

            await db.runTransaction(async (transaction) => {
                const [existingSnapshot, profileSnapshot, walletSnapshot] = await Promise.all([
                    transaction.get(requestRef),
                    transaction.get(profileRef),
                    transaction.get(walletRef),
                ]);
                if (existingSnapshot.exists) {
                    const existing = firestoreRequestData(existingSnapshot.data() || {}, requestId);
                    if (existing.uid !== uid
                        || existing.idempotencyKey !== parsed.data.idempotencyKey
                        || existing.amountMinor !== parsed.data.amountMinor) {
                        throw new WithdrawalError(409, "withdrawal_idempotency_conflict");
                    }
                    request = existing;
                    return;
                }

                const profile = profileSnapshot.data() || {};
                const walletAddress = typeof profile.payoutAddress === "string" ? profile.payoutAddress.trim() : "";
                if (profile.payoutNetwork !== BSC_USDT_NETWORK
                    || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
                    throw new WithdrawalError(409, "saved_bsc_payout_address_required");
                }
                const wallet = walletSnapshot.data();
                if (!wallet || wallet.currency !== "USD" || wallet.currencyExponent !== 2) {
                    throw new WithdrawalError(409, "withdrawal_ledger_unavailable");
                }
                const existingLedger = parseEarningsLedger(wallet);
                const coinShortfallMinor = Math.max(
                    0,
                    parsed.data.amountMinor - existingLedger.availableEarningsMinor,
                );
                const coinsReserved = coinsRequiredForUsdMinor(coinShortfallMinor);
                const coins = Number(wallet.coins ?? 0);
                if (!Number.isSafeInteger(coins) || coins < 0) {
                    throw new WithdrawalError(409, "withdrawal_ledger_unavailable");
                }
                if (coins < coinsReserved) {
                    throw new WithdrawalError(409, "insufficient_available_earnings");
                }
                const coinValueMinor = coinsReserved > 0
                    ? convertGameCreditsToUsdMinor(coinsReserved)
                    : 0;
                if (coinValueMinor !== coinShortfallMinor) {
                    throw new WithdrawalError(400, "withdrawal_amount_not_representable");
                }
                const ledgerWithCoinValue = {
                    ...existingLedger,
                    availableEarningsMinor: existingLedger.availableEarningsMinor + coinValueMinor,
                };
                if (!Number.isSafeInteger(ledgerWithCoinValue.availableEarningsMinor)) {
                    throw new WithdrawalError(409, "withdrawal_ledger_unavailable");
                }
                const ledger = reserveWithdrawal(ledgerWithCoinValue, parsed.data.amountMinor);
                request = {
                    requestId,
                    uid,
                    idempotencyKey: parsed.data.idempotencyKey,
                    amountMinor: parsed.data.amountMinor,
                    coinsReserved,
                    asset: "USDT",
                    network: BSC_USDT_NETWORK,
                    walletAddress,
                    currency: "USD",
                    currencyExponent: 2,
                    balanceReservationId: requestId,
                    reservedAt: now,
                    status: "REQUESTED",
                    createdAt: now,
                    updatedAt: now,
                    dispatchSyncState: "pending",
                };
                const walletUpdate: Record<string, unknown> = {
                    ...ledger,
                    coins: coins - coinsReserved,
                    updatedAt: now,
                };
                if (Number.isSafeInteger(wallet.fundedCoins) && Number(wallet.fundedCoins) >= 0) {
                    walletUpdate.fundedCoins = Math.max(0, Number(wallet.fundedCoins) - coinsReserved);
                }
                transaction.set(walletRef, walletUpdate, { merge: true });
                if (coinsReserved > 0) {
                    const coinEntryRef = profileRef.collection("ledger_entries").doc(`withdrawal_coins_${requestId}`);
                    transaction.create(coinEntryRef, {
                        type: "COIN_WITHDRAWAL_RESERVATION",
                        referenceId: requestId,
                        coinsReserved,
                        amountMinor: coinValueMinor,
                        currency: "USD",
                        currencyExponent: 2,
                        createdAt: now,
                    });
                }
                transaction.create(requestRef, request);
            });

            if (!request) throw new WithdrawalError(503, "withdrawal_record_not_created");
            const dispatch = await ensureDispatchRow(request);
            return res.status(201).json({ success: true, request: publicRequest(request, dispatch) });
        } catch (error) {
            return sendError(res, error instanceof WithdrawalError ? error : mapLedgerError(error) || error, "Withdrawal request");
        }
    });

    router.post("/review", async (req, res) => {
        const reviewerId = await requireAuthenticatedUser(req, res);
        if (!reviewerId) return;
        const parsed = reviewSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: "invalid_review_request" });
        }
        res.setHeader("Cache-Control", "private, no-store");

        try {
            await requireWithdrawalQueueDatabase();
            const db = getFirestoreDb();
            const roleRef = db.doc(adminRoleDocumentPath(reviewerId));
            const requestRef = db.collection("withdrawal_requests").doc(parsed.data.requestId);
            const now = new Date().toISOString();
            let request: WithdrawalRequestRecord | undefined;

            await db.runTransaction(async (transaction) => {
                const [roleSnapshot, requestSnapshot] = await Promise.all([
                    transaction.get(roleRef),
                    transaction.get(requestRef),
                ]);
                if (roleSnapshot.data()?.role !== "admin") {
                    throw new WithdrawalError(403, "admin_role_required");
                }
                if (!requestSnapshot.exists) throw new WithdrawalError(404, "request_not_found");
                const current = firestoreRequestData(requestSnapshot.data() || {}, parsed.data.requestId);
                if (current.status === parsed.data.decision) {
                    request = current;
                    return;
                }
                if (current.status !== "REQUESTED") {
                    throw new WithdrawalError(409, "invalid_withdrawal_state");
                }

                if (parsed.data.decision === "REJECTED") {
                    const walletRef = db.collection("users").doc(current.uid).collection("wallets").doc("primary");
                    const walletSnapshot = await transaction.get(walletRef);
                    const ledger = releaseWithdrawal(
                        parseEarningsLedger(walletSnapshot.data() || {}),
                        current.amountMinor,
                    );
                    transaction.set(walletRef, { ...ledger, updatedAt: now }, { merge: true });
                }

                request = {
                    ...current,
                    status: parsed.data.decision,
                    updatedAt: now,
                    ...(parsed.data.decision === "APPROVED"
                        ? { reviewedBy: reviewerId, reviewedAt: now }
                        : {}),
                };
                transaction.update(requestRef, {
                    status: request.status,
                    reviewedBy: reviewerId,
                    reviewerNote: parsed.data.reviewerNote || "",
                    reviewedAt: now,
                    updatedAt: now,
                    dispatchSyncState: "pending",
                });
            });

            if (!request) throw new WithdrawalError(503, "withdrawal_record_not_updated");
            const dispatch = await ensureDispatchRow(request);
            return res.status(200).json({ success: true, request: publicRequest(request, dispatch) });
        } catch (error) {
            return sendError(res, error instanceof WithdrawalError ? error : mapLedgerError(error) || error, "Withdrawal review");
        }
    });

    router.get("/admin/queue", async (req, res) => {
        const reviewerId = await requireAuthenticatedUser(req, res);
        if (!reviewerId) return;
        res.setHeader("Cache-Control", "private, no-store");

        try {
            await requireWithdrawalQueueDatabase();
            const db = getFirestoreDb();
            const roleSnapshot = await db.doc(adminRoleDocumentPath(reviewerId)).get();
            if (roleSnapshot.data()?.role !== "admin") {
                return res.status(403).json({ success: false, error: "admin_role_required" });
            }

            const requestsSnapshot = await db.collection("withdrawal_requests")
                .where("status", "==", "REQUESTED")
                .limit(50)
                .get();
            const requests = await Promise.all(requestsSnapshot.docs.map(async (doc) => {
                const request = firestoreRequestData(doc.data(), doc.id);
                const dispatch = await ensureDispatchRow(request);
                return {
                    ...publicRequest(request, dispatch),
                    userId: request.uid,
                    walletAddress: request.walletAddress,
                    network: request.network,
                    createdAt: request.createdAt,
                };
            }));
            requests.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
            return res.status(200).json({ success: true, requests });
        } catch (error) {
            return sendError(res, error, "Withdrawal approval queue");
        }
    });

    router.get("/me", async (req, res) => {
        const uid = await requireAuthenticatedUser(req, res);
        if (!uid) return;
        res.setHeader("Cache-Control", "private, no-store");

        try {
            const db = getFirestoreDb();
            const requestsSnapshot = await db.collection("withdrawal_requests")
                .where("uid", "==", uid)
                .get();
            for (const doc of requestsSnapshot.docs) {
                const request = firestoreRequestData(doc.data(), doc.id);
                if (request.dispatchSyncState === "pending") {
                    await ensureDispatchRow(request);
                }
            }
            const dispatchResult = await getWithdrawalSqlPool().query<DispatchRow>(
                `SELECT id, user_id, destination_address, usdt_amount_units::text,
                        status, tx_hash, confirmation_count, last_error_code
                 FROM withdrawal_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
                [uid],
            );
            const dispatchById = new Map(dispatchResult.rows.map((row) => [row.id, row]));
            for (const doc of requestsSnapshot.docs) {
                const dispatch = dispatchById.get(doc.id);
                if (dispatch?.status === "paid") {
                    await reconcilePaidRequest(doc.id, uid, dispatch);
                }
            }
            const requests = requestsSnapshot.docs
                .map((doc) => {
                    const request = firestoreRequestData(doc.data(), doc.id);
                    return publicRequest(request, dispatchById.get(doc.id));
                })
                .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
                .slice(0, 50);
            return res.status(200).json({ success: true, requests });
        } catch (error) {
            return sendError(res, error, "Withdrawal status");
        }
    });

    return router;
}

let queueReconciliationRunning = false;

export function startWithdrawalQueueReconciler(): void {
    if (!process.env.WITHDRAWAL_DATABASE_URL?.trim()) {
        console.error("Withdrawal queue reconciler disabled: WITHDRAWAL_DATABASE_URL is not configured.");
        return;
    }
    const reconcile = async () => {
        if (queueReconciliationRunning) return;
        queueReconciliationRunning = true;
        try {
            const db = getFirestoreDb();
            const pending = await db.collection("withdrawal_requests")
                .where("dispatchSyncState", "==", "pending")
                .limit(50)
                .get();
            for (const doc of pending.docs) {
                try {
                    const request = firestoreRequestData(doc.data(), doc.id);
                    await ensureDispatchRow(request);
                } catch (error) {
                    console.error(`Withdrawal queue reconciliation failed for ${doc.id}:`, error);
                }
            }
        } catch (error) {
            console.error("Withdrawal queue reconciliation pass failed:", error);
        } finally {
            queueReconciliationRunning = false;
        }
    };

    const timer = setInterval(() => void reconcile(), 15_000);
    timer.unref();
    void reconcile();
}
