import { Request, Response, Router } from "express";
import { z } from "zod";
import { getFirestoreDb, getFirebaseAdminAuth } from "./firebase-admin.js";
import {
    completeWithdrawal,
    releaseWithdrawal,
    reserveWithdrawal,
    type EarningsLedger,
} from "./financial-ledger.js";

const earningsLedgerSchema = z.object({
    availableEarningsMinor: z.number().int().nonnegative(),
    lockedEarningsMinor: z.number().int().nonnegative(),
    escrowedWagersMinor: z.number().int().nonnegative(),
    pendingWithdrawalMinor: z.number().int().nonnegative(),
    paidOutMinor: z.number().int().nonnegative(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    currencyExponent: z.number().int().min(0).max(6),
});

function readEarningsLedger(value: unknown): EarningsLedger {
    const parsed = earningsLedgerSchema.safeParse(value);
    if (!parsed.success) {
        throw new Error("wallet_ledger_invalid");
    }
    return parsed.data;
}

const withdrawalRequestSchema = z.object({
    amountMinor: z.number().int().positive().max(100_000_000),
    asset: z.enum(["USDT", "USDC", "BTC", "ETH"]),
    walletAddress: z.string().min(8).max(128),
    network: z.string().min(2).max(64),
    note: z.string().max(280).optional(),
});

const reviewSchema = z.object({
    requestId: z.string().min(1).max(128),
    decision: z.enum(["APPROVED", "REJECTED"]),
    reviewerNote: z.string().max(280).optional(),
});

const settleSchema = z.object({
    requestId: z.string().min(1).max(128),
    txHash: z.string().min(1).max(256),
});

const submitSchema = z.object({
    requestId: z.string().min(1).max(128),
    payoutReference: z.string().min(1).max(256),
});

function hasOpsAccess(req: Request) {
    const token = process.env.WITHDRAWAL_OPS_TOKEN?.trim();
    return Boolean(token) && req.header("x-withdrawal-ops-token") === token;
}

function getReviewerId(req: Request): string {
    return req.header("x-withdrawal-reviewer")?.trim() || "configured-operator";
}

function mapLedgerError(error: unknown): { status: number; error: string } {
    const message = error instanceof Error ? error.message : "";
    if (message === "withdrawal_minimum_not_met") {
        return { status: 400, error: "withdrawal_minimum_not_met" };
    }
    if (message === "insufficient_available_earnings") {
        return { status: 409, error: "insufficient_available_earnings" };
    }
    if (message === "pending_withdrawal_balance_mismatch") {
        return { status: 409, error: "wallet_state_mismatch" };
    }
    if (message === "wallet_ledger_invalid") {
        return { status: 409, error: "wallet_ledger_invalid" };
    }
    return { status: 500, error: "financial_ledger_error" };
}

async function requireAuthenticatedUser(req: Request, res: Response): Promise<string | null> {
    const header = req.header("authorization") || "";
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        res.status(401).json({ success: false, error: "auth_required" });
        return null;
    }

    try {
        const decoded = await getFirebaseAdminAuth().verifyIdToken(match[1]);
        return decoded.uid;
    } catch {
        res.status(401).json({ success: false, error: "invalid_auth_token" });
        return null;
    }
}

export function createWithdrawalRouter(): Router {
    const router = Router();

    router.post("/request", async (req, res) => {
        const userId = await requireAuthenticatedUser(req, res);
        if (!userId) return;

        const parsed = withdrawalRequestSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: "invalid_withdrawal_request", details: parsed.error.flatten() });
        }

        const db = getFirestoreDb();
        const requestId = `wd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const walletRef = db.collection("users").doc(userId).collection("wallets").doc("primary");
        const requestRef = db.collection("withdrawal_requests").doc(requestId);
        const now = new Date().toISOString();
        let record: Record<string, unknown> | undefined;

        try {
            await db.runTransaction(async (transaction) => {
                const walletSnapshot = await transaction.get(walletRef);
                const balances = reserveWithdrawal(
                    readEarningsLedger(walletSnapshot.data()),
                    parsed.data.amountMinor,
                );
                record = {
                    requestId,
                    uid: userId,
                    amountMinor: parsed.data.amountMinor,
                    asset: parsed.data.asset,
                    walletAddress: parsed.data.walletAddress,
                    network: parsed.data.network,
                    note: parsed.data.note || "",
                    status: "REQUESTED",
                    createdAt: now,
                    updatedAt: now,
                };
                transaction.set(walletRef, { ...balances, updatedAt: now }, { merge: true });
                transaction.create(requestRef, record);
            });
        } catch (error) {
            const mapped = mapLedgerError(error);
            return res.status(mapped.status).json({ success: false, error: mapped.error });
        }

        if (!record) {
            return res.status(500).json({ success: false, error: "withdrawal_record_not_created" });
        }
        return res.status(201).json({ success: true, request: record });
    });

    router.post("/review", async (req, res) => {
        if (!hasOpsAccess(req)) {
            return res.status(404).end();
        }

        const parsed = reviewSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: "invalid_review_request", details: parsed.error.flatten() });
        }

        const db = getFirestoreDb();
        const ref = db.collection("withdrawal_requests").doc(parsed.data.requestId);
        const snap = await ref.get();
        if (!snap.exists) {
            return res.status(404).json({ success: false, error: "request_not_found" });
        }

        const request = snap.data() as { uid: string; amountMinor: number; status: string };
        if (request.status !== "REQUESTED" && request.status !== "UNDER_REVIEW") {
            return res.status(409).json({ success: false, error: "invalid_withdrawal_state" });
        }

        const walletRef = db.collection("users").doc(request.uid).collection("wallets").doc("primary");
        const now = new Date().toISOString();
        try {
            await db.runTransaction(async (transaction) => {
                const walletSnapshot = await transaction.get(walletRef);
                const walletData = readEarningsLedger(walletSnapshot.data());
                if (parsed.data.decision === "REJECTED") {
                    transaction.set(walletRef, {
                        ...releaseWithdrawal(walletData, request.amountMinor),
                        updatedAt: now,
                    }, { merge: true });
                }
                transaction.update(ref, {
                    status: parsed.data.decision,
                    reviewerNote: parsed.data.reviewerNote || "",
                    reviewedBy: getReviewerId(req),
                    reviewedAt: now,
                    updatedAt: now,
                });
            });
        } catch (error) {
            const mapped = mapLedgerError(error);
            return res.status(mapped.status).json({ success: false, error: mapped.error });
        }

        return res.status(200).json({ success: true, requestId: parsed.data.requestId, decision: parsed.data.decision });
    });

    router.post("/submit", async (req, res) => {
        if (!hasOpsAccess(req)) {
            return res.status(404).end();
        }

        const parsed = submitSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: "invalid_payout_submission", details: parsed.error.flatten() });
        }

        const db = getFirestoreDb();
        const ref = db.collection("withdrawal_requests").doc(parsed.data.requestId);
        const snap = await ref.get();
        if (!snap.exists) {
            return res.status(404).json({ success: false, error: "request_not_found" });
        }
        const request = snap.data() as { status: string };
        if (request.status !== "APPROVED") {
            return res.status(409).json({ success: false, error: "withdrawal_not_approved" });
        }

        const now = new Date().toISOString();
        await ref.update({
            status: "PAYOUT_SUBMITTED",
            payoutReference: parsed.data.payoutReference,
            submittedBy: getReviewerId(req),
            submittedAt: now,
            updatedAt: now,
        });
        return res.status(200).json({ success: true, requestId: parsed.data.requestId, status: "PAYOUT_SUBMITTED" });
    });

    router.post("/settle", async (req, res) => {
        if (!hasOpsAccess(req)) {
            return res.status(404).end();
        }

        const parsed = settleSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: "invalid_settlement_request", details: parsed.error.flatten() });
        }

        const db = getFirestoreDb();
        const ref = db.collection("withdrawal_requests").doc(parsed.data.requestId);
        const snap = await ref.get();
        if (!snap.exists) {
            return res.status(404).json({ success: false, error: "request_not_found" });
        }

        const request = snap.data() as { uid: string; amountMinor: number; status: string };
        if (request.status !== "PAYOUT_SUBMITTED") {
            return res.status(409).json({ success: false, error: "payout_not_submitted" });
        }

        const walletRef = db.collection("users").doc(request.uid).collection("wallets").doc("primary");
        const now = new Date().toISOString();
        try {
            await db.runTransaction(async (transaction) => {
                const walletSnapshot = await transaction.get(walletRef);
                transaction.set(walletRef, {
                    ...completeWithdrawal(
                        readEarningsLedger(walletSnapshot.data()),
                        request.amountMinor,
                    ),
                    updatedAt: now,
                }, { merge: true });
                transaction.update(ref, {
                    status: "CONFIRMED",
                    txHash: parsed.data.txHash,
                    settledAt: now,
                    updatedAt: now,
                });
            });
        } catch (error) {
            const mapped = mapLedgerError(error);
            return res.status(mapped.status).json({ success: false, error: mapped.error });
        }

        return res.status(200).json({ success: true, requestId: parsed.data.requestId, txHash: parsed.data.txHash });
    });

    router.get("/me", async (req, res) => {
        const userId = await requireAuthenticatedUser(req, res);
        if (!userId) return;

        const db = getFirestoreDb();
        const snapshot = await db.collection("withdrawal_requests")
            .where("uid", "==", userId)
            .orderBy("createdAt", "desc")
            .get();

        return res.status(200).json({
            success: true,
            requests: snapshot.docs.map((doc) => doc.data()),
        });
    });

    return router;
}
