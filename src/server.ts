import express, { Request, Response, NextFunction } from "express";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { FieldPath } from "firebase-admin/firestore";
import { getFirestoreDb, getFirebaseAdminAuth } from "./firebase-admin.js";
import {
    buildFantasyAccountIdentity,
    registerFantasyAccountIdentity,
} from "./fantasy-account-identity.js";
import {
    calculateChallengeLineupPoints,
    getChallengeGameweek,
    getFantasyGameweekContext,
    invalidateFantasyLeaderboardCache,
    getFantasyPickGameweekContext,
    getFantasyCurrentMonthGameweeks,
    getFantasyLeaderboard,
    getOfficialGameweekScores,
    rankMonthlyManagerScores,
    resolveChallengeScore,
    type ChallengeLineupPick,
} from "./fantasy-scoring.js";
import {
    getFantasyPlayerNews,
    getFinishedGameweeks,
    getNextGameweekDeadline,
    isPlayerRegistryStale,
    syncPlayersToSql,
} from "./fpl-sync.js";
import { getArenaLiveScores } from "./live-scores.js";
import { reportPulse } from "./sovereign-reporter.js";
import {
    AUTHORITATIVE_CONVERSION_POLICY,
    convertGameCreditsToUsdMinor,
    previewGameCreditConversion,
} from "./conversion-policy.js";
import {
    convertFundedCoins,
    creditFundedCoins,
    NATIVE_ACTIVITY_COINS_PER_EVENT,
    refundWagerStake,
    reserveWagerStake,
    settleContestWagerPool,
    settleWagerStake,
    type WagerStake,
} from "./financial-ledger.js";
import { allocateEngagementPool } from "./engagement-allocation.js";
import { startEngagementSettlementWorker } from "./engagement-settlement-worker.js";
import { createWithdrawalRoutes, startWithdrawalQueueReconciler } from "./withdrawal-routes.js";
import {
    clearFantasySquad,
    confirmFantasySquad,
    lockFantasySeasonRoster,
    replaceFantasySquad,
    type ChallengeAcceptance,
    createFantasyChallenge,
    createFantasyForumPost,
    createFantasyForumReply,
    draftFantasyPlayer,
    getArchivedGameweekScores,
    getArchivedManagerGameweekScores,
    getFantasyChallenge,
    getFantasyEngagementSummary,
    getFantasyEngagementUnits,
    getFantasyManagerGameweekPick,
    getFantasySquad,
    getFantasyUserProgress,
    getFantasyUserDisplayNames,
    isFantasyManager,
    listConfirmedStartingPlayers,
    listArchivedGameweeks,
    listFantasyChallenges,
    listFantasyForumPosts,
    listFantasyForumReplies,
    listFantasyPlayers,
    forumPostExists,
    importFantasyGuestProgress,
    respondToFantasyChallenge,
    saveFantasyUserProgress,
    saveFantasyChallengeScore,
    transferFantasyPlayer,
    upsertFantasyUserProfile,
    undraftFantasyPlayer,
} from "./fantasy-sql.js";

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 8080;
const host = process.env.HOST?.trim() || "0.0.0.0";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const runningInCloudFunction = Boolean(process.env.K_SERVICE || process.env.FUNCTIONS_EMULATOR);

async function getGameweekEditContext() {
    const { event, window } = await getFantasyPickGameweekContext();
    return {
        event,
        window,
        canEdit: Date.now() < Date.parse(window.deadline),
    };
}

app.use(express.json());
if (!runningInCloudFunction) {
    app.use(express.static(path.join(rootDir, "public")));
}

const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || "https://fantasy-edge-2hlqj.web.app")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
);

app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.header("origin");
    if (origin && allowedOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Credentials", "true");
    }

    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Constructor-Token, X-Reward-Reconciliation-Token");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    if (req.method === "OPTIONS") {
        return res.status(204).end();
    }
    next();
});

app.use("/api/withdrawals", createWithdrawalRoutes());

function hasConstructorAccess(req: Request) {
    const token = process.env.CONSTRUCTOR_ADMIN_TOKEN?.trim();
    return Boolean(token) && req.header("x-constructor-token") === token;
}

async function requireFirebaseUser(req: Request, res: Response): Promise<string | null> {
    const header = req.header("authorization") || "";
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        res.status(401).json({ success: false, error: "auth_required" });
        return null;
    }

    let auth: ReturnType<typeof getFirebaseAdminAuth>;
    try {
        auth = getFirebaseAdminAuth();
    } catch (err) {
        console.error("Firebase auth initialization failed:", err);
        res.status(503).json({ success: false, error: "auth_service_unavailable" });
        return null;
    }

    try {
        const decoded = await auth.verifyIdToken(match[1]);
        res.locals.firebaseUser = decoded;
        return decoded.uid;
    } catch (err) {
        console.error("Firebase auth verification failed:", err);
        res.status(401).json({ success: false, error: "invalid_auth_token" });
        return null;
    }
}

const fantasyPlayerIdSchema = z.string().regex(/^player_\d+$/);
const draftRequestSchema = z.object({ playerId: fantasyPlayerIdSchema });
const transferRequestSchema = z.object({
    outgoingPlayerId: fantasyPlayerIdSchema,
    incomingPlayerId: fantasyPlayerIdSchema,
});
const confirmSquadSchema = z.object({
    playerIds: z.array(fantasyPlayerIdSchema).length(15).refine((ids) => new Set(ids).size === ids.length),
    formation: z.string().min(1).max(16),
    captainId: fantasyPlayerIdSchema,
    startingPlayerIds: z.array(fantasyPlayerIdSchema).length(11).refine((ids) => new Set(ids).size === ids.length),
});
const replaceSquadSchema = z.object({
    playerIds: z.array(fantasyPlayerIdSchema).length(15).refine((ids) => new Set(ids).size === ids.length),
});
const forumPostSchema = z.object({
    room: z.literal("banter-ground"),
    text: z.string().trim().min(1).max(500),
});
const fantasyProfileSchema = z.object({
    displayName: z.string().trim().min(1).max(48),
    bio: z.string().trim().max(180),
    payoutAddress: z.string().trim().max(42).regex(/^(?:|0x[a-fA-F0-9]{40})$/)
        .refine((address) => !address || !/^0x0{40}$/i.test(address)),
    payoutNetwork: z.enum(["", "bnb-smart-chain-bep20-usdt"]),
}).refine((profile) => !profile.payoutAddress || profile.payoutNetwork === "bnb-smart-chain-bep20-usdt");
const coinConversionSchema = z.object({
    coinsToConvert: z.number().int().positive().max(1_000_000_000),
    idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
});
const appActivitySchema = z.object({
    eventId: z.string().uuid(),
    actionType: z.enum(["APP_NAVIGATION", "UI_INTERACTION", "TEST_ACTION"]),
}).strict();
const rewardFundingSchema = z.object({
    referenceId: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
    amountMinor: z.number().int().positive().max(1_000_000_000),
    sourceType: z.enum(["cleared_net_revenue", "treasury_reserve"]),
    sourceReference: z.string().trim().min(4).max(256),
    engagementPeriod: z.string()
        .regex(/^(?:\d{4}-(?:0[1-9]|1[0-2])|gw-[A-Za-z0-9-]{1,32}-[1-9]\d{0,2})$/)
        .optional(),
}).superRefine((funding, context) => {
    if (funding.sourceType === "cleared_net_revenue" && !funding.engagementPeriod) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["engagementPeriod"],
            message: "cleared_net_revenue funding requires its closed UTC engagement period",
        });
    }
});
const rewardAllocationSchema = z.object({
    referenceId: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
    userId: z.string().min(1).max(128),
    amountMinor: z.number().int().positive().max(1_000_000_000),
    allocationBasis: z.string().trim().min(1).max(128),
});
const engagementPeriodSchema = z.object({
    period: z.string().regex(/^(?:\d{4}-(?:0[1-9]|1[0-2])|gw-[A-Za-z0-9-]{1,32}-[1-9]\d{0,2})$/),
});

async function getEngagementPeriodWindow(
    period: string,
    db: ReturnType<typeof getFirestoreDb>,
): Promise<{ start: Date; end: Date } | null> {
    const monthMatch = period.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    if (monthMatch) {
        const year = Number(monthMatch[1]);
        const monthIndex = Number(monthMatch[2]) - 1;
        const start = new Date(Date.UTC(year, monthIndex, 1));
        const end = new Date(Date.UTC(year, monthIndex + 1, 1));
        const currentMonthStart = new Date();
        currentMonthStart.setUTCDate(1);
        currentMonthStart.setUTCHours(0, 0, 0, 0);
        return end <= currentMonthStart ? { start, end } : null;
    }

    const gameweekMatch = period.match(/^gw-(.+)-([1-9]\d{0,2})$/);
    if (!gameweekMatch) return null;
    const expectedSeason = (process.env.FANTASY_SEASON_KEY || "2026/27").replaceAll("/", "-");
    const gameweek = Number(gameweekMatch[2]);
    if (gameweekMatch[1] !== expectedSeason) return null;
    const finished = await getFinishedGameweeks();
    const event = finished.find((entry) => entry.gameweek === gameweek);
    if (!event) return null;

    const windowRef = db.collection("engagement_period_windows").doc(period);
    const existing = await windowRef.get();
    const existingData = existing.data();
    if (existing.exists) {
        const start = new Date(String(existingData?.startsAt ?? ""));
        const end = new Date(String(existingData?.endsAt ?? ""));
        if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
            throw new Error("invalid_engagement_period_window");
        }
        return { start, end };
    }

    const start = new Date(event.deadlineTime);
    const closeObservedAt = new Date();
    if (!Number.isFinite(start.getTime()) || closeObservedAt <= start) {
        throw new Error("invalid_engagement_period_window");
    }
    let resolved: { start: Date; end: Date } | null = null;
    await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(windowRef);
        if (snapshot.exists) {
            const data = snapshot.data() || {};
            const savedStart = new Date(String(data.startsAt ?? ""));
            const savedEnd = new Date(String(data.endsAt ?? ""));
            if (!Number.isFinite(savedStart.getTime()) || !Number.isFinite(savedEnd.getTime())
                || savedEnd <= savedStart) {
                throw new Error("invalid_engagement_period_window");
            }
            resolved = { start: savedStart, end: savedEnd };
            return;
        }
        transaction.create(windowRef, {
            period,
            gameweek,
            startsAt: start.toISOString(),
            endsAt: closeObservedAt.toISOString(),
            closureSource: "official_fpl_finished_event",
            createdAt: closeObservedAt.toISOString(),
        });
        resolved = { start, end: closeObservedAt };
    });
    return resolved;
}
const progressArcadeAnswerSchema = z.object({
    choiceId: z.string().min(1).max(64),
    correct: z.boolean(),
    answeredAt: z.string().datetime(),
});
const fantasyProgressSchema = z.object({
    xp: z.number().int().min(0).max(1_000_000_000),
    trustScore: z.number().min(0).max(100),
    arcade: z.object({
        score: z.number().int().min(0).max(1_000_000_000),
        streak: z.number().int().min(0).max(1_000_000),
        round: z.number().int().min(1).max(100),
        answers: z.record(z.string().min(1).max(64), progressArcadeAnswerSchema)
            .refine((answers) => Object.keys(answers).length <= 100),
    }),
});
const fantasyProgressImportSchema = z.object({
    guestId: z.string().min(8).max(128),
    progress: fantasyProgressSchema,
});
const forumReplySchema = z.object({
    text: z.string().trim().min(1).max(500),
    replyToId: z.string().trim().min(1).max(128).optional(),
});
const createChallengeSchema = z.object({
    opponentId: z.string().trim().min(1).max(128),
    sourcePostId: z.string().trim().min(1).max(128).optional(),
});
const respondToChallengeSchema = z.object({
    decision: z.enum(['accepted', 'declined']),
});
const wagerStakeSchema = z.object({
    stakeMinor: z.number().int().positive().max(1_000_000_000),
}).strict();
const headToHeadWagerSchema = z.object({
    opponentId: z.string().trim().min(1).max(128),
    stakeMinor: z.number().int().positive().max(1_000_000_000),
    idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
}).strict();
const wagerResponseSchema = z.object({
    decision: z.enum(["accepted", "declined"]),
}).strict();

type WagerPeriod = "weekly" | "monthly";
type WagerRecord = {
    id: string;
    kind: "pool" | "head_to_head";
    period: WagerPeriod | "head_to_head";
    periodLabel: string;
    stakeMinor: number;
    status: "open" | "pending" | "accepted" | "settled" | "cancelled";
    participantIds: string[];
    gameweek?: number;
    gameweeks?: number[];
    lockAt?: string;
    creatorUid: string;
    creatorName: string;
    targetUid?: string;
    targetName?: string;
    createdAt: string;
    result?: string;
};
type WagerParticipantRecord = {
    uid: string;
    stake: WagerStake;
    lineup?: ChallengeLineupPick[];
};
type WagerPoolSetup = {
    id: string;
    period: WagerPeriod;
    periodKey: string;
    periodLabel: string;
    gameweek?: number;
    gameweeks: number[];
    lockAt: string;
};

const MAX_WAGER_POOL_PARTICIPANTS = 150;
const WAGER_SETTLEMENT_INTERVAL_MS = 5 * 60 * 1000;

function wagerEntryId(wagerId: string, userId: string, suffix: string): string {
    const hash = createHash("sha256").update(`${wagerId}:${userId}:${suffix}`).digest("hex");
    return `wager_${hash}`;
}

async function getWagerPoolSetup(period: WagerPeriod): Promise<WagerPoolSetup | null> {
    if (period === "weekly") {
        const event = await getChallengeGameweek();
        const context = await getFantasyGameweekContext(event.id);
        const lockAt = context.window.deadline;
        if (!Number.isFinite(Date.parse(lockAt))) throw new Error("invalid_wager_lock_time");
        const seasonKey = (process.env.FANTASY_SEASON_KEY || "2026/27").replaceAll("/", "-");
        return {
            id: `pool_weekly_${seasonKey}_${event.id}`,
            period,
            periodKey: `${seasonKey}-${event.id}`,
            periodLabel: event.name,
            gameweek: event.id,
            gameweeks: [event.id],
            lockAt,
        };
    }

    const events = await getFantasyCurrentMonthGameweeks();
    if (events.length === 0) return null;
    const [firstEvent] = events;
    const context = await getFantasyGameweekContext(firstEvent.id);
    const lockAt = context.window.deadline;
    if (!Number.isFinite(Date.parse(lockAt))) throw new Error("invalid_wager_lock_time");
    const now = new Date();
    const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    return {
        id: `pool_monthly_${periodKey}`,
        period,
        periodKey,
        periodLabel: `${new Intl.DateTimeFormat("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        }).format(now)} (UTC)`,
        gameweeks: events.map(({ id }) => id),
        lockAt,
    };
}

async function loadWagerLineup(userId: string, gameweek: number): Promise<ChallengeLineupPick[]> {
    const { window } = await getFantasyGameweekContext(gameweek);
    const confirmedPicks = await listConfirmedStartingPlayers(window);
    const lineup = confirmedPicks
        .filter((pick) => pick.userId === userId)
        .map(({ fplPlayerId, isCaptain }) => ({ fplPlayerId, isCaptain }));
    if (lineup.length !== 11 || lineup.filter(({ isCaptain }) => isCaptain).length !== 1) {
        throw new Error("wager_lineup_not_confirmed");
    }
    return lineup;
}

function mapWagerRecord(id: string, value: Record<string, unknown>): WagerRecord {
    return {
        id,
        kind: value.kind === "head_to_head" ? "head_to_head" : "pool",
        period: value.period === "weekly" || value.period === "monthly"
            ? value.period
            : "head_to_head",
        periodLabel: typeof value.periodLabel === "string" ? value.periodLabel : "",
        stakeMinor: Number.isSafeInteger(value.stakeMinor) ? Number(value.stakeMinor) : 0,
        status: value.status as WagerRecord["status"],
        participantIds: Array.isArray(value.participantIds)
            ? value.participantIds.filter((uid: unknown): uid is string => typeof uid === "string")
            : [],
        ...(Number.isSafeInteger(value.gameweek) ? { gameweek: Number(value.gameweek) } : {}),
        ...(Array.isArray(value.gameweeks)
            ? { gameweeks: value.gameweeks.filter((gameweek): gameweek is number => Number.isSafeInteger(gameweek)) }
            : {}),
        ...(typeof value.lockAt === "string" ? { lockAt: value.lockAt } : {}),
        creatorUid: typeof value.creatorUid === "string" ? value.creatorUid : "",
        creatorName: typeof value.creatorName === "string" ? value.creatorName : "Manager",
        ...(typeof value.targetUid === "string" ? { targetUid: value.targetUid } : {}),
        ...(typeof value.targetName === "string" ? { targetName: value.targetName } : {}),
        createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
        ...(typeof value.result === "string" ? { result: value.result } : {}),
    };
}

function summarizeWager(wager: WagerRecord) {
    return {
        id: wager.id,
        kind: wager.kind,
        period: wager.period,
        periodLabel: wager.periodLabel,
        stakeMinor: wager.stakeMinor,
        status: wager.status,
        participantsCount: wager.participantIds.length,
        creatorName: wager.creatorName,
        ...(wager.targetName ? { targetName: wager.targetName } : {}),
        createdAt: wager.createdAt,
        ...(wager.lockAt ? { lockAt: wager.lockAt } : {}),
        ...(wager.result ? { result: wager.result } : {}),
    };
}

function parseWagerStake(value: unknown): WagerStake {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("invalid_wager_stake");
    }
    const record = value as Record<string, unknown>;
    if (!Number.isSafeInteger(record.amountMinor) || !Number.isSafeInteger(record.coinStake)
        || !Number.isSafeInteger(record.earningsStakeMinor)) {
        throw new Error("invalid_wager_stake");
    }
    const stake = {
        amountMinor: Number(record.amountMinor),
        coinStake: Number(record.coinStake),
        earningsStakeMinor: Number(record.earningsStakeMinor),
    };
    if (stake.amountMinor <= 0 || stake.coinStake < 0 || stake.earningsStakeMinor < 0
        || stake.coinStake + stake.earningsStakeMinor !== stake.amountMinor) {
        throw new Error("invalid_wager_stake");
    }
    return stake;
}

async function getWagerParticipants(wagerId: string): Promise<WagerParticipantRecord[]> {
    const db = getFirestoreDb();
    const snapshot = await db.collection("fantasy_wagers").doc(wagerId)
        .collection("participants").get();
    return snapshot.docs.map((participant) => {
        const data = participant.data();
        const lineup = Array.isArray(data.lineup)
            ? data.lineup.filter((pick: unknown): pick is ChallengeLineupPick =>
                typeof pick === "object" && pick !== null
                && Number.isSafeInteger((pick as Record<string, unknown>).fplPlayerId)
                && typeof (pick as Record<string, unknown>).isCaptain === "boolean")
                .map((pick) => ({
                    fplPlayerId: Number(pick.fplPlayerId),
                    isCaptain: pick.isCaptain,
                }))
            : undefined;
        return {
            uid: participant.id,
            stake: parseWagerStake(data.stake),
            ...(lineup ? { lineup } : {}),
        };
    });
}

function calculateWagerManagerScores(
    picks: Array<{ userId: string; fplPlayerId: number; isCaptain: boolean }>,
    pointsByPlayer: Map<number, number>,
): Map<string, number> {
    const lineups = new Map<string, ChallengeLineupPick[]>();
    for (const pick of picks) {
        const lineup = lineups.get(pick.userId) || [];
        lineup.push({ fplPlayerId: pick.fplPlayerId, isCaptain: pick.isCaptain });
        lineups.set(pick.userId, lineup);
    }
    const scores = new Map<string, number>();
    for (const [userId, lineup] of lineups) {
        if (lineup.length !== 11 || lineup.filter(({ isCaptain }) => isCaptain).length !== 1) continue;
        scores.set(userId, calculateChallengeLineupPoints(lineup, pointsByPlayer));
    }
    return scores;
}

async function finalizeWager(input: {
    wagerId: string;
    allowedStatuses: WagerRecord["status"][];
    status: "settled" | "cancelled";
    refund: boolean;
    payouts?: Map<string, number>;
    enterpriseShareMinor?: number;
    result: string;
    scores?: Map<string, number>;
    requireBeforeLock?: boolean;
}): Promise<"finalized" | "already_final"> {
    const db = getFirestoreDb();
    const wagerRef = db.collection("fantasy_wagers").doc(input.wagerId);
    const now = new Date().toISOString();
    let result: "finalized" | "already_final" = "finalized";

    await db.runTransaction(async (transaction) => {
        const wagerSnapshot = await transaction.get(wagerRef);
        if (!wagerSnapshot.exists) throw new Error("wager_not_found");
        const wager = mapWagerRecord(input.wagerId, wagerSnapshot.data() || {});
        if (wager.status === "settled" || wager.status === "cancelled") {
            result = "already_final";
            return;
        }
        if (!input.allowedStatuses.includes(wager.status)) {
            throw new Error("wager_state_changed");
        }
        if (input.requireBeforeLock) {
            const lockTime = Date.parse(wager.lockAt ?? "");
            if (!Number.isFinite(lockTime) || Date.now() >= lockTime) {
                throw new Error("wager_period_locked");
            }
        }

        const participantSnapshot = await transaction.get(wagerRef.collection("participants"));
        const participantDocs = participantSnapshot.docs;
        if (participantDocs.length > MAX_WAGER_POOL_PARTICIPANTS) {
            throw new Error("wager_pool_too_large_to_settle");
        }
        const participants = participantDocs.map((participant) => ({
            reference: participant.ref,
            uid: participant.id,
            stake: parseWagerStake(participant.data().stake),
        }));
        const walletRefs = participants.map(({ uid }) =>
            db.collection("users").doc(uid).collection("wallets").doc("primary"));
        const ledgerRefs = participants.map(({ uid }) =>
            db.collection("users").doc(uid).collection("ledger_entries")
                .doc(wagerEntryId(input.wagerId, uid, "settlement")));
        const [walletSnapshots, ledgerSnapshots] = await Promise.all([
            Promise.all(walletRefs.map((reference) => transaction.get(reference))),
            Promise.all(ledgerRefs.map((reference) => transaction.get(reference))),
        ]);
        const enterpriseShareMinor = input.enterpriseShareMinor ?? 0;
        const platformEntryRef = enterpriseShareMinor > 0
            ? db.collection("platform_ledger_entries").doc(`contest_${input.wagerId}`)
            : null;
        const platformEntrySnapshot = platformEntryRef
            ? await transaction.get(platformEntryRef)
            : null;
        if (ledgerSnapshots.some((snapshot) => snapshot.exists)
            || platformEntrySnapshot?.exists) {
            throw new Error("wager_ledger_mismatch");
        }

        participants.forEach((participant, index) => {
            const walletSnapshot = walletSnapshots[index];
            if (!walletSnapshot.exists) throw new Error("wallet_not_found");
            const wallet = walletSnapshot.data() || {};
            const payoutMinor = input.payouts?.get(participant.uid) ?? 0;
            const updatedWallet = input.refund
                ? refundWagerStake(wallet, participant.stake)
                : settleWagerStake(wallet, participant.stake, payoutMinor);
            const entryType = input.refund ? "WAGER_REFUND" : "WAGER_SETTLEMENT";
            transaction.set(walletRefs[index], {
                ...updatedWallet,
                updatedAt: now,
            }, { merge: true });
            transaction.create(ledgerRefs[index], {
                type: entryType,
                source: "fantasy_wager",
                referenceId: input.wagerId,
                amountMinor: input.refund ? participant.stake.amountMinor : payoutMinor,
                wagerStakeMinor: participant.stake.amountMinor,
                coinStake: participant.stake.coinStake,
                earningsStakeMinor: participant.stake.earningsStakeMinor,
                ...(input.scores?.has(participant.uid)
                    ? { officialScore: input.scores.get(participant.uid) }
                    : {}),
                currency: typeof wallet.currency === "string" ? wallet.currency : "USD",
                currencyExponent: Number.isInteger(wallet.currencyExponent) ? wallet.currencyExponent : 2,
                createdAt: now,
            });
            transaction.update(participant.reference, {
                outcome: input.refund ? "refunded" : payoutMinor > 0 ? "won" : "settled",
                payoutMinor: input.refund ? participant.stake.amountMinor : payoutMinor,
                ...(input.scores?.has(participant.uid)
                    ? { officialScore: input.scores.get(participant.uid) }
                    : {}),
                settledAt: now,
            });
        });

        if (platformEntryRef && enterpriseShareMinor > 0) {
            transaction.create(platformEntryRef, {
                type: "CONTEST_REVENUE",
                source: "fantasy_wager_pool",
                referenceId: input.wagerId,
                amountMinor: enterpriseShareMinor,
                currency: "USD",
                currencyExponent: 2,
                createdAt: now,
            });
        }
        transaction.update(wagerRef, {
            status: input.status,
            result: input.result,
            enterpriseShareMinor,
            settledAt: now,
            updatedAt: now,
        });
    });

    return result;
}

async function settleWagerIfFinal(wager: WagerRecord): Promise<void> {
    if (wager.kind === "head_to_head") {
        if (wager.status !== "accepted" || !wager.gameweek) return;
        const official = await getOfficialGameweekScores(wager.gameweek);
        if (!official.isFinal) return;
        const participants = await getWagerParticipants(wager.id);
        if (participants.length !== 2 || participants.some(({ lineup }) => !lineup)) {
            throw new Error("wager_lineup_snapshot_unavailable");
        }
        const scores = new Map(participants.map(({ uid, lineup }) => [
            uid,
            calculateChallengeLineupPoints(lineup || [], official.pointsByPlayer),
        ]));
        const [first, second] = participants;
        const firstScore = scores.get(first.uid) ?? 0;
        const secondScore = scores.get(second.uid) ?? 0;
        if (firstScore === secondScore) {
            await finalizeWager({
                wagerId: wager.id,
                allowedStatuses: ["accepted"],
                status: "settled",
                refund: true,
                result: "refunded_tied_scores",
                scores,
            });
            return;
        }
        const winnerUid = firstScore > secondScore ? first.uid : second.uid;
        const grossPoolMinor = first.stake.amountMinor + second.stake.amountMinor;
        if (!Number.isSafeInteger(grossPoolMinor)) throw new Error("wager_pool_overflow");
        await finalizeWager({
            wagerId: wager.id,
            allowedStatuses: ["accepted"],
            status: "settled",
            refund: false,
            payouts: new Map([[winnerUid, grossPoolMinor]]),
            result: "settled_official_head_to_head",
            scores,
        });
        return;
    }

    if (wager.kind !== "pool" || wager.status !== "open" || !wager.gameweeks?.length) return;
    const participants = await getWagerParticipants(wager.id);
    if (participants.length === 0) return;
    if (participants.length > MAX_WAGER_POOL_PARTICIPANTS) {
        throw new Error("wager_pool_too_large_to_settle");
    }

    const scoreSets: Array<Array<{ userId: string; weeklyPoints: number }>> = [];
    for (const gameweek of wager.gameweeks) {
        const official = await getOfficialGameweekScores(gameweek);
        if (!official.isFinal) return;
        const { window } = await getFantasyGameweekContext(gameweek);
        const picks = await listConfirmedStartingPlayers(window);
        const scores = calculateWagerManagerScores(picks, official.pointsByPlayer);
        scoreSets.push(participants.map(({ uid }) => ({
            userId: uid,
            weeklyPoints: scores.get(uid) ?? 0,
        })));
    }
    const rankings = rankMonthlyManagerScores(scoreSets);
    const scoresByUser = new Map(rankings.map(({ userId, totalPoints }) => [userId, totalPoints]));
    const outcome = settleContestWagerPool(participants.map(({ uid, stake }) => ({
        uid,
        score: scoresByUser.get(uid) ?? 0,
        stakeMinor: stake.amountMinor,
    })));
    await finalizeWager({
        wagerId: wager.id,
        allowedStatuses: ["open"],
        status: "settled",
        refund: outcome.refund,
        payouts: outcome.payouts,
        enterpriseShareMinor: outcome.enterpriseShareMinor,
        result: outcome.result,
        scores: new Map(participants.map(({ uid }) => [uid, scoresByUser.get(uid) ?? 0])),
    });
}

function startWagerSettlementWorker(): void {
    let running = false;
    const run = async () => {
        if (running) return;
        running = true;
        try {
            const db = getFirestoreDb();
            for (const status of ["open", "accepted"] as const) {
                let cursorId: string | undefined;
                let pageSize = 0;
                do {
                    let query = db.collection("fantasy_wagers")
                        .where("status", "==", status)
                        .orderBy(FieldPath.documentId())
                        .limit(100);
                    if (cursorId) query = query.startAfter(cursorId);
                    const snapshot = await query.get();
                    pageSize = snapshot.size;
                    if (snapshot.empty) break;
                    cursorId = snapshot.docs[snapshot.docs.length - 1].id;
                    for (const document of snapshot.docs) {
                        try {
                            await settleWagerIfFinal(mapWagerRecord(document.id, document.data()));
                        } catch (error) {
                            console.error(`Wager settlement check failed for ${document.id}:`, error);
                        }
                    }
                } while (pageSize === 100);
            }
        } catch (error) {
            console.error("Wager settlement worker pass failed:", error);
        } finally {
            running = false;
        }
    };

    const timer = setInterval(() => void run(), WAGER_SETTLEMENT_INTERVAL_MS);
    timer.unref();
    void run();
    console.info(`Wager settlement worker started; polling every ${WAGER_SETTLEMENT_INTERVAL_MS}ms.`);
}

function getSquadPlayerError(error: unknown): string {
    return error instanceof Error ? error.message : "";
}

let playerSyncPromise: Promise<void> | null = null;

async function getPlayerRegistry() {
    let players = await listFantasyPlayers();
    const latestSync = players.reduce(
        (latest, player) => Math.max(latest, Date.parse(player.syncedAt) || 0),
        0,
    );
    if (players.length > 0 && !isPlayerRegistryStale(latestSync)) return players;

    if (!playerSyncPromise) {
        playerSyncPromise = syncPlayersToSql()
            .then((result) => {
                if (result.errors.length > 0) {
                    console.error(`Player registry sync had ${result.errors.length} per-player errors.`);
                }
                if (result.synced + result.updated === 0) {
                    throw new Error("player_registry_empty");
                }
            })
            .finally(() => {
                playerSyncPromise = null;
            });
    }

    await playerSyncPromise;
    players = await listFantasyPlayers();
    if (players.length === 0) throw new Error("player_registry_empty");
    const refreshedAt = players.reduce(
        (latest, player) => Math.max(latest, Date.parse(player.syncedAt) || 0),
        0,
    );
    if (isPlayerRegistryStale(refreshedAt)) {
        throw new Error("player_registry_refresh_incomplete");
    }
    return players;
}

app.use((req: Request, res: Response, next: NextFunction) => {
    const start = process.hrtime.bigint();
    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
        console.debug(`${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs.toFixed(2)}ms`);
    });
    next();
});

app.get("/", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "index.html"));
});

// Goal Diggers is one routed fantasy application. Keep stable product URLs
// while the legacy HTML entry points continue to work.
app.get("/fantasy", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#fantasy");
});

app.get("/draft", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#draft");
});

app.get("/community", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#community");
});

app.get("/forum", (_req: Request, res: Response) => {
    res.redirect(302, "/firestorm-odp.html#community");
});

app.get("/predictions", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "predictions.html"));
});

app.get("/api/arena/live-scores", async (req: Request, res: Response) => {
    const rawGameweek = req.query.gameweek;
    if (rawGameweek !== undefined
        && (typeof rawGameweek !== "string" || !/^[1-9]\d{0,2}$/.test(rawGameweek))) {
        return res.status(400).json({ success: false, error: "invalid_gameweek" });
    }
    const gameweek = rawGameweek === undefined ? undefined : Number(rawGameweek);
    if (gameweek !== undefined && gameweek > 100) {
        return res.status(400).json({ success: false, error: "invalid_gameweek" });
    }

    try {
        const scores = await getArenaLiveScores(gameweek);
        res.setHeader("Cache-Control", "public, max-age=15, stale-while-revalidate=30");
        return res.status(200).json({ success: true, scores });
    } catch (error) {
        if (error instanceof Error && error.message === "invalid_gameweek") {
            return res.status(400).json({ success: false, error: error.message });
        }
        console.error("/api/arena/live-scores GET error:", error);
        return res.status(503).json({ success: false, error: "live_scores_unavailable" });
    }
});

app.get("/terms", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "terms.html"));
});

app.get("/privacy", (_req: Request, res: Response) => {
    res.sendFile(path.join(rootDir, "privacy.html"));
});

app.get("/health/live", (_req: Request, res: Response) => {
    res.status(200).json({ status: "live" });
});

app.get("/health/ready", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ready" });
});

app.get("/api/runtime-config", (_req: Request, res: Response) => {
    const firebaseConfig = {
        apiKey: process.env.FIREBASE_WEB_API_KEY?.trim() || "",
        authDomain: process.env.FIREBASE_WEB_AUTH_DOMAIN?.trim() || "",
        projectId: process.env.FIREBASE_WEB_PROJECT_ID?.trim() || "",
        storageBucket: process.env.FIREBASE_WEB_STORAGE_BUCKET?.trim() || "",
        messagingSenderId: process.env.FIREBASE_WEB_MESSAGING_SENDER_ID?.trim() || "",
        appId: process.env.FIREBASE_WEB_APP_ID?.trim() || "",
    };

    const hasFirebaseConfig = Object.values(firebaseConfig).every(Boolean);
    return res.json({
        firebaseConfig: hasFirebaseConfig ? firebaseConfig : null,
    });
});

app.get("/api/fantasy/season-status", async (_req: Request, res: Response) => {
    const deadline = process.env.FANTASY_GAMEWEEK_LOCK?.trim() || "";
    const currentSeason = process.env.FANTASY_SEASON_LABEL?.trim() || "2026/27";
    if (deadline) {
        const configuredDeadline = Date.parse(deadline);
        if (!Number.isFinite(configuredDeadline)) {
            console.error("FANTASY_GAMEWEEK_LOCK is not a valid date.");
            return res.status(503).json({ success: false, error: "invalid_configured_gameweek_lock" });
        }
        return res.json({
            currentSeason,
            nextLockAt: new Date(configuredDeadline).toISOString(),
            source: "configured",
        });
    }

    try {
        const nextGameweek = await getNextGameweekDeadline();
        return res.json({
            currentSeason,
            gameweek: nextGameweek.gameweek,
            gameweekName: nextGameweek.name,
            nextLockAt: nextGameweek.deadlineTime,
            source: "official_fpl",
        });
    } catch (error) {
        console.error("Official gameweek deadline could not be loaded:", error);
        return res.status(503).json({ success: false, error: "gameweek_deadline_unavailable" });
    }
});

const launchEmailSchema = z.object({ email: z.string().email().max(254) });

app.post("/api/launch/subscribe", async (req: Request, res: Response) => {
    const parsed = launchEmailSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "valid_email_required" });

    const apiKey = process.env.MAILCHIMP_API_KEY?.trim();
    const audienceId = process.env.MAILCHIMP_AUDIENCE_ID?.trim();
    const dataCenter = process.env.MAILCHIMP_DATA_CENTER?.trim() || apiKey?.split("-").pop();
    if (!apiKey || !audienceId || !dataCenter) {
        return res.status(503).json({ error: "signup_not_configured" });
    }

    try {
        const response = await fetch(`https://${dataCenter}.api.mailchimp.com/3.0/lists/${encodeURIComponent(audienceId)}/members`, {
            method: "POST",
            headers: {
                Authorization: `Basic ${Buffer.from(`arena:${apiKey}`).toString("base64")}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ email_address: parsed.data.email, status: "pending" }),
        });
        if (!response.ok && response.status !== 400) throw new Error(`mailchimp_${response.status}`);
        return res.status(202).json({ status: "confirmation_sent" });
    } catch (error) {
        console.error("/api/launch/subscribe error:", error);
        return res.status(502).json({ error: "signup_provider_unavailable" });
    }
});

type NewsItem = { title: string; url: string; source: string; publishedAt: string };

app.get("/api/news", async (_req: Request, res: Response) => {
    const feedUrl = process.env.SPORTS_NEWS_FEED_URL?.trim();
    if (!feedUrl) {
        try {
            const articles = await getFantasyPlayerNews();
            res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
            return res.json({ articles, updatedAt: new Date().toISOString() });
        } catch (error) {
            console.error("Official FPL player news could not be loaded:", error);
            return res.status(503).json({ error: "news_feed_unavailable", articles: [] });
        }
    }
    if (!/^https:\/\//i.test(feedUrl)) {
        console.error("SPORTS_NEWS_FEED_URL must use HTTPS.");
        return res.status(503).json({ error: "invalid_news_feed_configuration", articles: [] });
    }

    try {
        const upstream = await fetch(feedUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(7_000) });
        if (!upstream.ok) throw new Error(`news_${upstream.status}`);
        const payload = await upstream.json() as { articles?: unknown[]; data?: unknown[] } | unknown[];
        const rows = Array.isArray(payload) ? payload : payload.articles || payload.data || [];
        const articles: NewsItem[] = rows.slice(0, 12).flatMap((entry): NewsItem[] => {
            if (!entry || typeof entry !== "object") return [];
            const item = entry as Record<string, unknown>;
            const title = String(item.title || item.headline || "").trim();
            const url = String(item.url || item.link || "").trim();
            if (!title || !/^https?:\/\//i.test(url)) return [];
            const sourceValue = item.source;
            const source = sourceValue && typeof sourceValue === "object"
                ? String((sourceValue as Record<string, unknown>).name || "Sports feed")
                : String(sourceValue || "Sports feed");
            return [{ title, url, source, publishedAt: String(item.publishedAt || item.published_at || item.date || "") }];
        });
        res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
        return res.json({ articles, updatedAt: new Date().toISOString() });
    } catch (error) {
        console.error("/api/news error:", error);
        return res.status(502).json({ error: "news_provider_unavailable", articles: [] });
    }
});

app.get("/constructor", (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    return res.sendFile(path.join(rootDir, ".private", "constructor.html"));
});

// Arena bridge: keep the CUPS-style app flow behind the server and persist
// engagement in Firestore without exposing service-account credentials.
const quadrantSchema = z.object({
    quadrant: z.enum(["home_of_truth", "arena_hub", "fantasy_analytics", "matchroom"]),
    query: z.string().max(500).optional(),
});

app.post("/api/arena/quadrant", async (req: Request, res: Response) => {
    const parsed = quadrantSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "invalid_quadrant_request", details: parsed.error.flatten() });
    }

    const now = new Date().toISOString();
    const responses = {
        home_of_truth: {
            quadrant: "Home of Truth",
            status: "LIVE",
            announcements: [
                { id: 1, title: "Arena Prime online", category: "System", timestamp: now },
                { id: 2, title: "Live intelligence channel active", category: "Sports", timestamp: now },
            ],
        },
        arena_hub: {
            quadrant: "Arena Hub",
            community_links: {
                forum: "/forum-updated.html",
                predictions: "/predictions.html",
                premium_anchor: "https://t.me/GoaldigasBot",
            },
        },
        fantasy_analytics: {
            quadrant: "Fantasy & Analytics",
            analysis: parsed.data.query || "Fantasy analytics is ready for the next matchday request.",
            tier_used: "local-arena",
        },
        matchroom: {
            quadrant: "Matchroom Interface",
            telemetry: { latency_ms: 1.2, active_stream: true, engine_status: "READY" },
        },
    };

    return res.json(responses[parsed.data.quadrant]);
});

const payloadSchema = z.object({
    message: z.string().min(1),
    timestamp: z.string().optional(),
});

app.post("/api/echo", (req: Request, res: Response) => {
    const parseResult = payloadSchema.safeParse(req.body);
    if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.format() });
    }

    return res.status(200).json({
        received: parseResult.data,
        serverTime: new Date().toISOString(),
    });
});

// Server-side proxy to the local MCP bridge. Uses MCP_BRIDGE_TOKEN from env.
app.post("/constructor/api/mdrs", async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    const { functionName, payload, context, sessionId } = req.body || {};
    if (!functionName || typeof functionName !== 'string') {
        return res.status(400).json({ error: 'function_name_required', message: 'Please provide the MDRS functionName.' });
    }

    const bridgeUrl = process.env.BRIDGE_URL ?? 'http://127.0.0.1:9090';
    const token = process.env.MCP_BRIDGE_TOKEN ?? '';

    try {
        // dynamic import to support ts-node/esm runtime resolution
        const { MDRSClient: MDRSClientCtor } = await import('./mdrsClient.js');
        const client = new MDRSClientCtor(bridgeUrl, token);
        const result = await client.executeMDRSFunction({ functionName, payload, context, sessionId });
        return res.json(result);
    } catch (err: any) {
        console.error('Proxy /api/mdrs error:', err);
        return res.status(500).json({ error: 'proxy_failed', message: String(err?.message ?? err) });
    }
});

// Session proxies: create and get session
app.post('/constructor/api/session/create', async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    const sessionBody = req.body || {};
    const bridgeUrl = process.env.BRIDGE_URL ?? 'http://127.0.0.1:9090';
    const token = process.env.MCP_BRIDGE_TOKEN ?? '';
    try {
        const r = await fetch(`${bridgeUrl}/session/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(sessionBody),
        });
        const body = await r.json();
        return res.status(r.status).json(body);
    } catch (err: any) {
        console.error('/api/session/create error', err);
        return res.status(500).json({ error: 'proxy_failed', message: String(err?.message ?? err) });
    }
});

app.get('/constructor/api/session/:id', async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    const bridgeUrl = process.env.BRIDGE_URL ?? 'http://127.0.0.1:9090';
    const token = process.env.MCP_BRIDGE_TOKEN ?? '';
    try {
        const r = await fetch(`${bridgeUrl}/session/${encodeURIComponent(req.params.id)}`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${token}` },
        });
        const body = await r.json();
        return res.status(r.status).json(body);
    } catch (err: any) {
        console.error('/api/session/:id error', err);
        return res.status(500).json({ error: 'proxy_failed', message: String(err?.message ?? err) });
    }
});

// ============================================
// Fantasy EPL APIs
// ============================================

/**
 * GET /api/fantasy/players
 * Returns the SQL-backed EPL player registry
 */
app.get('/api/fantasy/players', async (req: Request, res: Response) => {
    try {
        const players = await getPlayerRegistry();
        return res.status(200).json({
            success: true,
            count: players.length,
            players,
            timestamp: new Date().toISOString()
        });
    } catch (err: any) {
        console.error('/api/fantasy/players error:', err);
        if (getSquadPlayerError(err) === "player_registry_empty") {
            return res.status(503).json({ success: false, error: "player_registry_unavailable" });
        }
        if (/FPL API/.test(getSquadPlayerError(err))) {
            return res.status(502).json({ success: false, error: "fpl_feed_unavailable" });
        }
        if (/DATABASE_URL/.test(getSquadPlayerError(err))) {
            return res.status(503).json({ success: false, error: "fantasy_database_not_configured" });
        }
        return respondWithFantasySqlError(res, err, 'Failed to fetch players');
    }
});

/**
 * POST /constructor/api/fantasy/sync
 * Syncs FPL players from official API to the local SQL registry
 * Constructor-only operation. This path is intentionally absent from public navigation.
 */
app.post('/constructor/api/fantasy/sync', async (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    try {
        const result = await syncPlayersToSql();
        return res.status(200).json({
            success: true,
            message: 'Players synced successfully',
            ...result,
            timestamp: new Date().toISOString()
        });
    } catch (err: any) {
        console.error('/api/fantasy/sync SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to sync players');
    }
});

/**
 * POST /api/fantasy/draft
 * Draft a player for a user
 * Body: { playerId: string, userId: string }
 */
app.post('/api/fantasy/draft', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = draftRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'valid_player_id_required' });
    }

    try {
        const playerId = parsed.data.playerId;
        const { window, canEdit } = await getGameweekEditContext();
        const player = await draftFantasyPlayer(userId, playerId, window, canEdit);
        if (canEdit) invalidateFantasyLeaderboardCache();

        return res.status(200).json({
            success: true,
            message: 'Player drafted successfully',
            player,
        });
    } catch (err: any) {
        const errorCode = getSquadPlayerError(err);
        if (errorCode === 'player_not_found') return res.status(404).json({ success: false, error: errorCode });
        if ([
            'player_unavailable',
            'player_already_in_squad',
            'season_roster_locked',
            'squad_limit_reached',
            'position_limit_reached',
            'team_limit_reached',
            'budget_exceeded',
            'invalid_player',
            'invalid_player_position',
        ].includes(errorCode)) {
            return res.status(409).json({ success: false, error: errorCode });
        }
        console.error('/api/fantasy/draft SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to draft player');
    }
});

/**
 * POST /api/fantasy/undraft
 * Undraft a player for a user
 * Body: { playerId: string, userId: string }
 */
app.post('/api/fantasy/undraft', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = draftRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'valid_player_id_required' });
    }

    try {
        const playerId = parsed.data.playerId;
        const { window, canEdit } = await getGameweekEditContext();
        await undraftFantasyPlayer(userId, playerId, window, canEdit);
        if (canEdit) invalidateFantasyLeaderboardCache();

        return res.status(200).json({
            success: true,
            message: 'Player undrafted successfully',
        });
    } catch (err: any) {
        if (getSquadPlayerError(err) === 'player_not_drafted_by_user') {
            return res.status(409).json({ success: false, error: 'player_not_drafted_by_user' });
        }
        if (getSquadPlayerError(err) === 'season_roster_locked') {
            return res.status(409).json({ success: false, error: 'season_roster_locked' });
        }
        console.error('/api/fantasy/undraft SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to undraft player');
    }
});

app.post('/api/fantasy/squad/clear', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const { window, canEdit } = await getGameweekEditContext();
        const clearedCount = await clearFantasySquad(userId, window, canEdit);
        if (clearedCount > 0 && canEdit) invalidateFantasyLeaderboardCache();
        if (clearedCount === 0) {
            return res.status(200).json({ success: true, clearedCount });
        }
        return res.status(200).json({ success: true, clearedCount });
    } catch (err: any) {
        if (getSquadPlayerError(err) === 'season_roster_locked') {
            return res.status(409).json({ success: false, error: 'season_roster_locked' });
        }
        console.error('/api/fantasy/squad/clear SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to clear squad');
    }
});

app.post('/api/fantasy/squad/replace', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = replaceSquadSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_squad_replacement' });
    }

    try {
        const { window, canEdit } = await getGameweekEditContext();
        await replaceFantasySquad(userId, parsed.data.playerIds, window, canEdit);
        if (canEdit) invalidateFantasyLeaderboardCache();
        return res.status(200).json({ success: true, replaced: true });
    } catch (err: any) {
        const errorCode = getSquadPlayerError(err);
        if (errorCode === 'player_not_found') return res.status(404).json({ success: false, error: errorCode });
        if ([
            'player_unavailable',
            'season_roster_locked',
            'invalid_squad_composition',
            'invalid_squad',
            'team_limit_reached',
        ].includes(errorCode)) {
            return res.status(409).json({ success: false, error: errorCode });
        }
        console.error('/api/fantasy/squad/replace SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to replace squad');
    }
});

app.post('/api/fantasy/squad/lock', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const { window, canEdit } = await getGameweekEditContext();
        const rosterLock = await lockFantasySeasonRoster(userId, window, canEdit);
        if (canEdit) invalidateFantasyLeaderboardCache();
        return res.status(200).json({ success: true, status: 'locked', rosterLock });
    } catch (err: any) {
        const errorCode = getSquadPlayerError(err);
        if ([
            'invalid_squad_composition',
            'invalid_squad',
            'team_limit_reached',
        ].includes(errorCode)) {
            return res.status(409).json({ success: false, error: errorCode });
        }
        console.error('/api/fantasy/squad/lock SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to lock season squad');
    }
});

/**
 * POST /api/fantasy/transfer
 * Atomically replace one authenticated user's drafted player.
 */
app.post('/api/fantasy/transfer', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = transferRequestSchema.safeParse(req.body);
    if (!parsed.success || parsed.data.outgoingPlayerId === parsed.data.incomingPlayerId) {
        return res.status(400).json({ success: false, error: 'valid_transfer_required' });
    }

    try {
        const { outgoingPlayerId, incomingPlayerId } = parsed.data;
        const { window, canEdit } = await getGameweekEditContext();
        await transferFantasyPlayer(userId, outgoingPlayerId, incomingPlayerId, window, canEdit);
        if (canEdit) invalidateFantasyLeaderboardCache();

        return res.status(200).json({ success: true, outgoingPlayerId, incomingPlayerId });
    } catch (err: any) {
        const errorCode = String(err?.message || '');
        const knownErrors = new Set([
            'player_not_found',
            'outgoing_not_owned',
            'incoming_unavailable',
            'player_already_in_squad',
            'squad_limit_reached',
            'position_limit_reached',
            'team_limit_reached',
            'budget_exceeded',
            'invalid_player',
            'invalid_player_position',
        ]);
        if (errorCode === 'player_not_found') return res.status(404).json({ success: false, error: errorCode });
        if (knownErrors.has(errorCode)) return res.status(409).json({ success: false, error: errorCode });
        console.error('/api/fantasy/transfer SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to transfer player');
    }
});

async function sendAuthenticatedSquad(req: Request, res: Response, userId: string) {
    try {
        const { event, window } = await getGameweekEditContext();
        const result = await getFantasySquad(userId, window);
        return res.status(200).json({
            success: true,
            userId,
            gameweekName: event.name,
            ...result,
        });
    } catch (err: any) {
        console.error('/api/fantasy/me/squad SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to fetch squad');
    }
}

/**
 * GET /api/fantasy/me/squad
 * Get the authenticated user's drafted squad.
 */
app.get('/api/fantasy/me/squad', async (req: Request, res: Response) => {
    const authenticatedUserId = await requireFirebaseUser(req, res);
    if (!authenticatedUserId) return;
    return sendAuthenticatedSquad(req, res, authenticatedUserId);
});

app.post('/api/fantasy/squad/confirm', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = confirmSquadSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_squad_confirmation' });
    }

    try {
        const { event, window, canEdit } = await getGameweekEditContext();
        if (!canEdit) {
            return res.status(409).json({ success: false, error: 'gameweek_deadline_passed' });
        }
        const confirmedAt = await confirmFantasySquad(
            userId,
            parsed.data.playerIds,
            parsed.data.startingPlayerIds,
            parsed.data.formation,
            parsed.data.captainId,
            window,
        );
        invalidateFantasyLeaderboardCache();

        return res.status(200).json({
            success: true,
            status: 'confirmed',
            gameweekKey: window.gameweekKey,
            gameweekName: event.name,
            confirmedAt,
        });
    } catch (err: any) {
        const errorCode = getSquadPlayerError(err);
        if (errorCode === 'player_not_found') return res.status(404).json({ success: false, error: errorCode });
        if ([
            'player_unavailable',
            'season_roster_not_locked',
            'invalid_saved_squad',
            'invalid_squad_composition',
            'invalid_squad',
            'invalid_formation',
            'invalid_starting_xi',
            'captain_must_start',
            'team_limit_reached',
            'squad_must_match_drafted_players',
        ].includes(errorCode)) {
            return res.status(409).json({ success: false, error: errorCode });
        }
        console.error('/api/fantasy/squad/confirm SQL error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to confirm squad');
    }
});

app.get('/api/fantasy/me/wallet', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const db = getFirestoreDb();
        const identity = buildFantasyAccountIdentity(res.locals.firebaseUser);
        await registerFantasyAccountIdentity(db, identity);
        const userRef = db.collection('users').doc(userId);
        const walletRef = db
            .collection('users')
            .doc(userId)
            .collection('wallets')
            .doc('primary');
        const [walletSnapshot, ledgerSnapshot] = await Promise.all([
            walletRef.get(),
            userRef.collection('ledger_entries').orderBy('createdAt', 'desc').limit(50).get(),
        ]);
        const ledgerEntries = ledgerSnapshot.docs.map((entry) => {
            const data = entry.data();
            return {
                id: entry.id,
                type: typeof data.type === 'string' ? data.type : 'UNKNOWN',
                source: typeof data.source === 'string' ? data.source : null,
                referenceId: typeof data.referenceId === 'string' ? data.referenceId : null,
                amountMinor: Number.isSafeInteger(data.amountMinor) ? data.amountMinor : 0,
                coinsConverted: Number.isSafeInteger(data.coinsConverted) ? data.coinsConverted : null,
                coinStake: Number.isSafeInteger(data.coinStake) ? data.coinStake : null,
                earningsStakeMinor: Number.isSafeInteger(data.earningsStakeMinor) ? data.earningsStakeMinor : null,
                wagerStakeMinor: Number.isSafeInteger(data.wagerStakeMinor) ? data.wagerStakeMinor : null,
                officialScore: Number.isSafeInteger(data.officialScore) ? data.officialScore : null,
                currency: typeof data.currency === 'string' ? data.currency : 'USD',
                currencyExponent: Number.isInteger(data.currencyExponent) ? data.currencyExponent : 2,
                createdAt: typeof data.createdAt === 'string' ? data.createdAt : null,
            };
        });
        if (!walletSnapshot.exists) {
            return res.status(200).json({
                success: true,
                identity,
                exists: false,
                wallet: null,
                ledgerEntries,
            });
        }

        const storedWallet = walletSnapshot.data() || {};
        const walletFields = [
            'coins',
            'fundedCoins',
            'pendingRevenue',
            'claimedRevenue',
            'availableEarningsMinor',
            'lockedEarningsMinor',
            'escrowedWagersMinor',
            'pendingWithdrawalMinor',
            'paidOutMinor',
            'currency',
            'currencyExponent',
            'updatedAt',
        ];
        const wallet = Object.fromEntries(
            walletFields
                .filter((field) => Object.prototype.hasOwnProperty.call(storedWallet, field))
                .map((field) => [field, storedWallet[field]]),
        );
        wallet.conversionPreview = previewGameCreditConversion(
            Number.isSafeInteger(storedWallet.fundedCoins) ? storedWallet.fundedCoins : 0,
        );
        const visibleCoins = Number.isSafeInteger(storedWallet.coins) && storedWallet.coins >= 0
            ? storedWallet.coins
            : 0;
        const availableEarningsMinor = Number.isSafeInteger(storedWallet.availableEarningsMinor)
            && storedWallet.availableEarningsMinor >= 0
            ? storedWallet.availableEarningsMinor
            : 0;
        wallet.withdrawalCapacityMinor = availableEarningsMinor
            + (visibleCoins > 0 ? convertGameCreditsToUsdMinor(visibleCoins) : 0);
        if (!Number.isSafeInteger(wallet.withdrawalCapacityMinor)) {
            throw new Error("withdrawal_capacity_overflow");
        }

        return res.status(200).json({ success: true, identity, exists: true, wallet, ledgerEntries });
    } catch (err) {
        console.error('/api/fantasy/me/wallet GET error:', err);
        return respondWithFirestoreError(res, err, 'Failed to fetch wallet');
    }
});

app.post('/api/fantasy/me/activity', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = appActivitySchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_activity_event' });
    }

    try {
        const db = getFirestoreDb();
        const userRef = db.collection('users').doc(userId);
        const activityRef = userRef.collection('activity_events').doc(parsed.data.eventId);
        const walletRef = userRef.collection('wallets').doc('primary');
        const ledgerRef = userRef.collection('ledger_entries')
            .doc(`native_activity_${parsed.data.eventId}`);
        let result: { coins: number; alreadyProcessed: boolean } | undefined;

        await db.runTransaction(async (transaction) => {
            const [activitySnapshot, walletSnapshot, ledgerSnapshot] = await Promise.all([
                transaction.get(activityRef),
                transaction.get(walletRef),
                transaction.get(ledgerRef),
            ]);
            const wallet = walletSnapshot.data() || {};
            if (ledgerSnapshot.exists) {
                if (ledgerSnapshot.data()?.actionType !== parsed.data.actionType) {
                    throw new Error('activity_event_id_conflict');
                }
                result = { coins: Number(wallet.coins ?? 0), alreadyProcessed: true };
                return;
            }
            if (activitySnapshot.exists
                && activitySnapshot.data()?.actionType !== parsed.data.actionType) {
                throw new Error('activity_event_id_conflict');
            }

            const creditedWallet = creditFundedCoins(wallet, NATIVE_ACTIVITY_COINS_PER_EVENT);
            const now = new Date().toISOString();
            const coins = Number(creditedWallet.coins);
            transaction.set(walletRef, {
                ...creditedWallet,
                currency: 'USD',
                currencyExponent: 2,
                updatedAt: now,
            }, { merge: true });
            if (!activitySnapshot.exists) {
                transaction.create(activityRef, {
                    actionType: parsed.data.actionType,
                    recordedAt: now,
                });
            }
            transaction.create(ledgerRef, {
                type: 'NATIVE_ACTIVITY_CREDIT',
                referenceId: parsed.data.eventId,
                actionType: parsed.data.actionType,
                amountMinor: NATIVE_ACTIVITY_COINS_PER_EVENT,
                coinsCredited: NATIVE_ACTIVITY_COINS_PER_EVENT,
                currency: 'USD',
                currencyExponent: 2,
                createdAt: now,
            });
            result = { coins, alreadyProcessed: false };
        });

        if (!result) throw new Error('native_activity_credit_unavailable');
        reportPulse(
            result.alreadyProcessed ? 'UNCHANGED' : 'COMMITTED',
            parsed.data.actionType,
            `${result.alreadyProcessed ? 0 : NATIVE_ACTIVITY_COINS_PER_EVENT} coin(s)`,
            result.alreadyProcessed ? 'DUPLICATE_EVENT' : 'NATIVE_ACTIVITY_CREDIT',
        );
        return res.status(200).json({
            success: true,
            activity: {
                actionType: parsed.data.actionType,
                coinsCredited: result.alreadyProcessed ? 0 : NATIVE_ACTIVITY_COINS_PER_EVENT,
                ...result,
            },
        });
    } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'activity_event_id_conflict') {
            return res.status(409).json({ success: false, error: message });
        }
        if (message === 'invalid_coin_balance' || message === 'invalid_funded_coin_balance'
            || message === 'invalid_availableEarningsMinor' || message === 'ledger_amount_overflow') {
            return res.status(409).json({ success: false, error: message });
        }
        console.error('/api/fantasy/me/activity POST error:', err);
        return respondWithFirestoreError(res, err, 'Failed to credit app activity');
    }
});

app.get('/api/fantasy/me/engagement', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const activity = await getFantasyEngagementSummary(userId);
        return res.status(200).json({ success: true, activity });
    } catch (err) {
        console.error('/api/fantasy/me/engagement GET error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to fetch engagement activity');
    }
});

app.post('/api/fantasy/me/convert-coins', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = coinConversionSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_coin_conversion' });
    }
    if (parsed.data.coinsToConvert < AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits) {
        return res.status(400).json({ success: false, error: 'below_minimum_conversion' });
    }
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const db = getFirestoreDb();
        const walletRef = db.collection('users').doc(userId).collection('wallets').doc('primary');
        const entryRef = db.collection('users').doc(userId)
            .collection('ledger_entries').doc(`coin_conversion_${parsed.data.idempotencyKey}`);
        let conversionResult: {
            amountMinor: number;
            availableEarningsMinor: number;
            coins: number;
            alreadyProcessed: boolean;
        } | undefined;

        await db.runTransaction(async (transaction) => {
            const [entrySnapshot, walletSnapshot] = await Promise.all([
                transaction.get(entryRef),
                transaction.get(walletRef),
            ]);
            if (entrySnapshot.exists) {
                const prior = entrySnapshot.data() || {};
                if (prior.coinsConverted !== parsed.data.coinsToConvert) {
                    throw new Error('idempotency_key_reused');
                }
                const wallet = walletSnapshot.data() || {};
                conversionResult = {
                    amountMinor: Number(prior.amountMinor),
                    availableEarningsMinor: Number(wallet.availableEarningsMinor ?? 0),
                    coins: Number(wallet.coins ?? 0),
                    alreadyProcessed: true,
                };
                return;
            }

            const wallet = walletSnapshot.data() || {};
            const converted = convertFundedCoins(wallet, parsed.data.coinsToConvert);
            const now = new Date().toISOString();
            transaction.set(walletRef, {
                ...converted.wallet,
                ...converted.ledger,
                updatedAt: now,
            }, { merge: true });
            transaction.create(entryRef, {
                type: 'COIN_CONVERSION_CREDIT',
                referenceId: parsed.data.idempotencyKey,
                coinsConverted: parsed.data.coinsToConvert,
                amountMinor: converted.amountMinor,
                currency: converted.ledger.currency,
                currencyExponent: converted.ledger.currencyExponent,
                createdAt: now,
            });
            conversionResult = {
                amountMinor: converted.amountMinor,
                availableEarningsMinor: converted.ledger.availableEarningsMinor,
                coins: Number(converted.wallet.coins),
                alreadyProcessed: false,
            };
        });

        return res.status(200).json({ success: true, conversion: conversionResult });
    } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'insufficient_funded_coins') {
            return res.status(409).json({ success: false, error: 'insufficient_funded_coins' });
        }
        if (message === 'insufficient_coin_balance') {
            return res.status(409).json({ success: false, error: 'insufficient_coin_balance' });
        }
        if (message === 'idempotency_key_reused') {
            return res.status(409).json({ success: false, error: 'idempotency_key_reused' });
        }
        console.error('/api/fantasy/me/convert-coins error:', err);
        return respondWithFirestoreError(res, err, 'Failed to convert funded coins');
    }
});

function hasRewardReconciliationAccess(req: Request): boolean {
    const token = process.env.REWARD_RECONCILIATION_TOKEN?.trim();
    return Boolean(token) && req.header('x-reward-reconciliation-token') === token;
}

app.post('/api/rewards/fund', async (req: Request, res: Response) => {
    if (!hasRewardReconciliationAccess(req)) return res.status(404).end();
    const parsed = rewardFundingSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_reward_funding' });
    }

    try {
        const db = getFirestoreDb();
        if (parsed.data.engagementPeriod) {
            const periodWindow = await getEngagementPeriodWindow(parsed.data.engagementPeriod, db);
            if (!periodWindow) {
                return res.status(400).json({ success: false, error: 'engagement_period_not_closed' });
            }
        }
        const poolRef = db.collection('reward_pools').doc('primary');
        const engagementPoolRef = parsed.data.engagementPeriod
            ? db.collection('engagement_reward_pools').doc(parsed.data.engagementPeriod)
            : null;
        const engagementSettlementRef = parsed.data.engagementPeriod
            ? db.collection('engagement_reward_settlements').doc(parsed.data.engagementPeriod)
            : null;
        const eventRef = db.collection('reward_funding_events').doc(parsed.data.referenceId);
        const sourceKey = createHash('sha256')
            .update(`${parsed.data.sourceType}:${parsed.data.sourceReference}`)
            .digest('hex');
        const sourceRef = db.collection('reward_funding_sources').doc(sourceKey);
        let result: {
            availableMinor: number;
            engagementAvailableMinor: number;
            alreadyRecorded: boolean;
        } | undefined;
        await db.runTransaction(async (transaction) => {
            const [eventSnapshot, sourceSnapshot, poolSnapshot] = await Promise.all([
                transaction.get(eventRef),
                transaction.get(sourceRef),
                transaction.get(poolRef),
            ]);
            const engagementPoolSnapshot = engagementPoolRef
                ? await transaction.get(engagementPoolRef)
                : null;
            const engagementSettlementSnapshot = engagementSettlementRef
                ? await transaction.get(engagementSettlementRef)
                : null;
            if (eventSnapshot.exists) {
                const event = eventSnapshot.data() || {};
                if (event.amountMinor !== parsed.data.amountMinor
                    || event.sourceReference !== parsed.data.sourceReference
                    || event.sourceType !== parsed.data.sourceType
                    || event.engagementPeriod !== parsed.data.engagementPeriod) {
                    throw new Error('funding_reference_conflict');
                }
                result = {
                    availableMinor: Number(poolSnapshot.data()?.availableMinor ?? 0),
                    engagementAvailableMinor: Number(poolSnapshot.data()?.engagementAvailableMinor ?? 0),
                    alreadyRecorded: true,
                };
                return;
            }
            if (sourceSnapshot.exists) throw new Error('funding_source_already_recorded');
            if (engagementSettlementSnapshot?.exists) {
                throw new Error('engagement_period_already_settled');
            }

            const current = Number(poolSnapshot.data()?.availableMinor ?? 0);
            if (!Number.isSafeInteger(current) || current < 0
                || !Number.isSafeInteger(current + parsed.data.amountMinor)) {
                throw new Error('invalid_reward_pool_balance');
            }
            const now = new Date().toISOString();
            const availableMinor = current + parsed.data.amountMinor;
            const currentEngagement = Number(poolSnapshot.data()?.engagementAvailableMinor ?? 0);
            if (!Number.isSafeInteger(currentEngagement) || currentEngagement < 0) {
                throw new Error('invalid_engagement_reward_pool_balance');
            }
            const engagementAvailableMinor = parsed.data.sourceType === 'cleared_net_revenue'
                ? currentEngagement + parsed.data.amountMinor
                : currentEngagement;
            if (!Number.isSafeInteger(engagementAvailableMinor)) {
                throw new Error('invalid_engagement_reward_pool_balance');
            }
            if (parsed.data.sourceType === 'cleared_net_revenue') {
                if (!engagementPoolRef || !engagementPoolSnapshot) {
                    throw new Error('engagement_revenue_period_required');
                }
                const monthlyAvailableMinor = Number(engagementPoolSnapshot.data()?.availableMinor ?? 0);
                if (!Number.isSafeInteger(monthlyAvailableMinor) || monthlyAvailableMinor < 0
                    || !Number.isSafeInteger(monthlyAvailableMinor + parsed.data.amountMinor)) {
                    throw new Error('invalid_monthly_engagement_pool_balance');
                }
                transaction.set(engagementPoolRef, {
                    period: parsed.data.engagementPeriod,
                    availableMinor: monthlyAvailableMinor + parsed.data.amountMinor,
                    currency: 'USD',
                    currencyExponent: 2,
                    updatedAt: new Date().toISOString(),
                }, { merge: true });
            }
            transaction.set(poolRef, {
                availableMinor,
                ...(parsed.data.sourceType === 'cleared_net_revenue' ? { engagementAvailableMinor } : {}),
                currency: 'USD',
                currencyExponent: 2,
                updatedAt: now,
            }, { merge: true });
            transaction.create(eventRef, {
                ...parsed.data,
                currency: 'USD',
                currencyExponent: 2,
                reconciledBy: 'operator',
                createdAt: now,
            });
            transaction.create(sourceRef, {
                referenceId: parsed.data.referenceId,
                sourceType: parsed.data.sourceType,
                sourceReference: parsed.data.sourceReference,
                amountMinor: parsed.data.amountMinor,
                recordedAt: now,
            });
            result = { availableMinor, engagementAvailableMinor, alreadyRecorded: false };
        });
        return res.status(200).json({ success: true, pool: result });
    } catch (err) {
        if (err instanceof Error && err.message === 'funding_reference_conflict') {
            return res.status(409).json({ success: false, error: 'funding_reference_conflict' });
        }
        if (err instanceof Error && err.message === 'funding_source_already_recorded') {
            return res.status(409).json({ success: false, error: 'funding_source_already_recorded' });
        }
        if (err instanceof Error && err.message === 'engagement_period_already_settled') {
            return res.status(409).json({ success: false, error: 'engagement_period_already_settled' });
        }
        console.error('/api/rewards/fund error:', err);
        return respondWithFirestoreError(res, err, 'Failed to reconcile reward funding');
    }
});

app.post('/api/rewards/allocate', async (req: Request, res: Response) => {
    if (!hasRewardReconciliationAccess(req)) return res.status(404).end();
    const parsed = rewardAllocationSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_reward_allocation' });
    }

    try {
        const db = getFirestoreDb();
        const poolRef = db.collection('reward_pools').doc('primary');
        const eventRef = db.collection('reward_allocation_events').doc(parsed.data.referenceId);
        const walletRef = db.collection('users').doc(parsed.data.userId).collection('wallets').doc('primary');
        let result: { allocatedMinor: number; poolAvailableMinor: number; alreadyRecorded: boolean } | undefined;
        await db.runTransaction(async (transaction) => {
            const [eventSnapshot, poolSnapshot, walletSnapshot] = await Promise.all([
                transaction.get(eventRef),
                transaction.get(poolRef),
                transaction.get(walletRef),
            ]);
            if (eventSnapshot.exists) {
                const event = eventSnapshot.data() || {};
                if (event.userId !== parsed.data.userId || event.amountMinor !== parsed.data.amountMinor) {
                    throw new Error('allocation_reference_conflict');
                }
                result = {
                    allocatedMinor: parsed.data.amountMinor,
                    poolAvailableMinor: Number(poolSnapshot.data()?.availableMinor ?? 0),
                    alreadyRecorded: true,
                };
                return;
            }

            const allocatedCoins = await transaction.get(
                db.collection('users').doc(parsed.data.userId)
                    .collection('ledger_entries').doc(`reward_allocation_${parsed.data.referenceId}`),
            );
            if (allocatedCoins.exists) throw new Error('allocation_reference_conflict');

            const availableMinor = Number(poolSnapshot.data()?.availableMinor ?? 0);
            if (!Number.isSafeInteger(availableMinor) || availableMinor < parsed.data.amountMinor) {
                throw new Error('insufficient_reward_pool');
            }
            const engagementAvailableMinor = Number(poolSnapshot.data()?.engagementAvailableMinor ?? 0);
            if (!Number.isSafeInteger(engagementAvailableMinor) || engagementAvailableMinor < 0
                || engagementAvailableMinor > availableMinor) {
                throw new Error('invalid_engagement_reward_pool_balance');
            }
            if (availableMinor - engagementAvailableMinor < parsed.data.amountMinor) {
                throw new Error('insufficient_reward_pool');
            }
            const wallet = creditFundedCoins(walletSnapshot.data() || {}, parsed.data.amountMinor);
            const now = new Date().toISOString();
            const poolAvailableMinor = availableMinor - parsed.data.amountMinor;
            transaction.set(poolRef, {
                availableMinor: poolAvailableMinor,
                updatedAt: now,
            }, { merge: true });
            transaction.set(walletRef, { ...wallet, currency: 'USD', currencyExponent: 2, updatedAt: now }, { merge: true });
            transaction.create(eventRef, {
                ...parsed.data,
                currency: 'USD',
                currencyExponent: 2,
                createdAt: now,
            });
            transaction.create(
                db.collection('users').doc(parsed.data.userId)
                    .collection('ledger_entries').doc(`reward_allocation_${parsed.data.referenceId}`),
                {
                    type: 'FUNDED_REWARD_CREDIT',
                    referenceId: parsed.data.referenceId,
                    amountMinor: parsed.data.amountMinor,
                    allocationBasis: parsed.data.allocationBasis,
                    currency: 'USD',
                    currencyExponent: 2,
                    createdAt: now,
                },
            );
            result = {
                allocatedMinor: parsed.data.amountMinor,
                poolAvailableMinor,
                alreadyRecorded: false,
            };
        });
        return res.status(200).json({ success: true, allocation: result });
    } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'allocation_reference_conflict') {
            return res.status(409).json({ success: false, error: message });
        }
        if (message === 'insufficient_reward_pool') {
            return res.status(409).json({ success: false, error: message });
        }
        console.error('/api/rewards/allocate error:', err);
        return respondWithFirestoreError(res, err, 'Failed to allocate funded reward');
    }
});

app.post('/api/rewards/allocate-engagement-period', async (req: Request, res: Response) => {
    if (!hasRewardReconciliationAccess(req)) return res.status(404).end();
    const parsed = engagementPeriodSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_engagement_period' });
    }

    try {
        const db = getFirestoreDb();
        const periodWindow = await getEngagementPeriodWindow(parsed.data.period, db);
        if (!periodWindow) {
            return res.status(400).json({ success: false, error: 'engagement_period_not_closed' });
        }
        const { start: periodStart, end: periodEnd } = periodWindow;
        const poolRef = db.collection('reward_pools').doc('primary');
        const settlementRef = db.collection('engagement_reward_settlements').doc(parsed.data.period);
        const engagementPoolRef = db.collection('engagement_reward_pools').doc(parsed.data.period);
        let settlement: {
            status: string;
            poolMinor: number;
            totalUnits: number;
        } | undefined;

        await db.runTransaction(async (transaction) => {
            const settlementSnapshot = await transaction.get(settlementRef);
            if (settlementSnapshot.exists) {
                const current = settlementSnapshot.data() || {};
                settlement = {
                    status: typeof current.status === 'string' ? current.status : 'invalid',
                    poolMinor: Number(current.poolMinor ?? 0),
                    totalUnits: Number(current.totalUnits ?? 0),
                };
                return;
            }

            const [poolSnapshot, engagementPoolSnapshot] = await Promise.all([
                transaction.get(poolRef),
                transaction.get(engagementPoolRef),
            ]);
            const pool = poolSnapshot.data() || {};
            const engagementPool = engagementPoolSnapshot.data() || {};
            const availableMinor = Number(pool.availableMinor ?? 0);
            const engagementAvailableMinor = Number(pool.engagementAvailableMinor ?? 0);
            const engagementReservedMinor = Number(pool.engagementReservedMinor ?? 0);
            const periodAvailableMinor = Number(engagementPool.availableMinor ?? 0);
            const periodReservedMinor = Number(engagementPool.reservedMinor ?? 0);
            if (!Number.isSafeInteger(availableMinor) || availableMinor < 0
                || !Number.isSafeInteger(engagementAvailableMinor) || engagementAvailableMinor < 0
                || !Number.isSafeInteger(engagementReservedMinor) || engagementReservedMinor < 0
                || engagementAvailableMinor > availableMinor
                || !Number.isSafeInteger(periodAvailableMinor) || periodAvailableMinor < 0
                || !Number.isSafeInteger(periodReservedMinor) || periodReservedMinor < 0
                || periodAvailableMinor > engagementAvailableMinor
                || periodAvailableMinor > availableMinor) {
                throw new Error('invalid_engagement_reward_pool_balance');
            }
            if (periodAvailableMinor === 0) {
                throw new Error('no_cleared_revenue_pool');
            }

            const now = new Date().toISOString();
            transaction.set(poolRef, {
                availableMinor: availableMinor - periodAvailableMinor,
                engagementAvailableMinor: engagementAvailableMinor - periodAvailableMinor,
                engagementReservedMinor: engagementReservedMinor + periodAvailableMinor,
                updatedAt: now,
            }, { merge: true });
            transaction.set(engagementPoolRef, {
                availableMinor: 0,
                reservedMinor: periodReservedMinor + periodAvailableMinor,
                updatedAt: now,
            }, { merge: true });
            transaction.create(settlementRef, {
                period: parsed.data.period,
                status: 'reserved',
                poolMinor: periodAvailableMinor,
                totalUnits: 0,
                createdAt: now,
                updatedAt: now,
            });
            settlement = {
                status: 'reserved',
                poolMinor: periodAvailableMinor,
                totalUnits: 0,
            };
        });

        if (!settlement) throw new Error('engagement_settlement_unavailable');
        if (settlement.status === 'completed' || settlement.status === 'no_activity') {
            return res.status(200).json({
                success: true,
                settlement: {
                    period: parsed.data.period,
                    status: settlement.status,
                    poolMinor: settlement.poolMinor,
                    totalUnits: settlement.totalUnits,
                    alreadyProcessed: true,
                },
            });
        }
        if (settlement.status !== 'reserved' || !Number.isSafeInteger(settlement.poolMinor)
            || settlement.poolMinor <= 0) {
            throw new Error('invalid_engagement_settlement_state');
        }
        const reservedSettlement = settlement;

        const participants = await getFantasyEngagementUnits(periodStart, periodEnd);
        const allocation = allocateEngagementPool(reservedSettlement.poolMinor, participants);
        const positiveAllocations = allocation.allocations.filter((entry) => entry.amountMinor > 0);
        if (allocation.totalUnits === 0 || positiveAllocations.length === 0) {
            await db.runTransaction(async (transaction) => {
                const [settlementSnapshot, poolSnapshot, engagementPoolSnapshot] = await Promise.all([
                    transaction.get(settlementRef),
                    transaction.get(poolRef),
                    transaction.get(engagementPoolRef),
                ]);
                if (!settlementSnapshot.exists) throw new Error('engagement_settlement_not_found');
                const current = settlementSnapshot.data() || {};
                if (current.status !== 'reserved') return;
                const pool = poolSnapshot.data() || {};
                const availableMinor = Number(pool.availableMinor ?? 0);
                const engagementAvailableMinor = Number(pool.engagementAvailableMinor ?? 0);
                const engagementReservedMinor = Number(pool.engagementReservedMinor ?? 0);
                const periodAvailableMinor = Number(engagementPoolSnapshot.data()?.availableMinor ?? 0);
                const periodReservedMinor = Number(engagementPoolSnapshot.data()?.reservedMinor ?? 0);
                if (!Number.isSafeInteger(availableMinor) || availableMinor < 0
                    || !Number.isSafeInteger(engagementAvailableMinor) || engagementAvailableMinor < 0
                    || !Number.isSafeInteger(engagementReservedMinor)
                    || engagementReservedMinor < reservedSettlement.poolMinor
                    || !Number.isSafeInteger(periodAvailableMinor) || periodAvailableMinor < 0
                    || !Number.isSafeInteger(periodReservedMinor)
                    || periodReservedMinor < reservedSettlement.poolMinor) {
                    throw new Error('invalid_engagement_reward_pool_balance');
                }
                const now = new Date().toISOString();
                transaction.set(poolRef, {
                    availableMinor: availableMinor + reservedSettlement.poolMinor,
                    engagementAvailableMinor: engagementAvailableMinor + reservedSettlement.poolMinor,
                    engagementReservedMinor: engagementReservedMinor - reservedSettlement.poolMinor,
                    updatedAt: now,
                }, { merge: true });
                transaction.set(engagementPoolRef, {
                    availableMinor: periodAvailableMinor + reservedSettlement.poolMinor,
                    reservedMinor: periodReservedMinor - reservedSettlement.poolMinor,
                    updatedAt: now,
                }, { merge: true });
                transaction.set(settlementRef, {
                    status: 'no_activity',
                    totalUnits: 0,
                    updatedAt: now,
                }, { merge: true });
            });
            return res.status(200).json({
                success: true,
                settlement: {
                    period: parsed.data.period,
                    status: 'no_activity',
                    poolMinor: reservedSettlement.poolMinor,
                    totalUnits: 0,
                    credits: 0,
                },
            });
        }

        for (const entry of positiveAllocations) {
            const userKey = createHash('sha256').update(entry.userId).digest('hex');
            const allocationRef = settlementRef.collection('allocations').doc(userKey);
            const walletRef = db.collection('users').doc(entry.userId)
                .collection('wallets').doc('primary');
            const ledgerRef = db.collection('users').doc(entry.userId)
                .collection('ledger_entries').doc(`engagement_${parsed.data.period}_${userKey.slice(0, 32)}`);
            await db.runTransaction(async (transaction) => {
                const [settlementSnapshot, allocationSnapshot, walletSnapshot, ledgerSnapshot] =
                    await Promise.all([
                        transaction.get(settlementRef),
                        transaction.get(allocationRef),
                        transaction.get(walletRef),
                        transaction.get(ledgerRef),
                    ]);
                if (!settlementSnapshot.exists || settlementSnapshot.data()?.status !== 'reserved') {
                    throw new Error('engagement_settlement_not_reserved');
                }
                if (ledgerSnapshot.exists) {
                    const prior = ledgerSnapshot.data() || {};
                    if (prior.amountMinor !== entry.amountMinor
                        || prior.engagementUnits !== entry.units
                        || prior.period !== parsed.data.period) {
                        throw new Error('engagement_allocation_reference_conflict');
                    }
                    transaction.set(allocationRef, {
                        userId: entry.userId,
                        units: entry.units,
                        amountMinor: entry.amountMinor,
                        status: 'credited',
                        creditedAt: prior.createdAt || new Date().toISOString(),
                    }, { merge: true });
                    return;
                }
                if (allocationSnapshot.exists && allocationSnapshot.data()?.status === 'credited') {
                    throw new Error('engagement_allocation_ledger_missing');
                }

                const now = new Date().toISOString();
                const wallet = creditFundedCoins(walletSnapshot.data() || {}, entry.amountMinor);
                transaction.set(walletRef, {
                    ...wallet,
                    currency: 'USD',
                    currencyExponent: 2,
                    updatedAt: now,
                }, { merge: true });
                transaction.create(ledgerRef, {
                    type: 'ENGAGEMENT_EARNINGS_CREDIT',
                    referenceId: `engagement_${parsed.data.period}_${userKey}`,
                    period: parsed.data.period,
                    engagementUnits: entry.units,
                    amountMinor: entry.amountMinor,
                    coinsCredited: entry.amountMinor,
                    currency: 'USD',
                    currencyExponent: 2,
                    createdAt: now,
                });
                transaction.set(allocationRef, {
                    userId: entry.userId,
                    units: entry.units,
                    amountMinor: entry.amountMinor,
                    status: 'credited',
                    creditedAt: now,
                }, { merge: true });
            });
        }

        await db.runTransaction(async (transaction) => {
            const [settlementSnapshot, poolSnapshot, engagementPoolSnapshot] = await Promise.all([
                transaction.get(settlementRef),
                transaction.get(poolRef),
                transaction.get(engagementPoolRef),
            ]);
            if (!settlementSnapshot.exists) throw new Error('engagement_settlement_not_found');
            const current = settlementSnapshot.data() || {};
            if (current.status === 'completed') return;
            if (current.status !== 'reserved') throw new Error('engagement_settlement_not_reserved');
            const pool = poolSnapshot.data() || {};
            const engagementReservedMinor = Number(pool.engagementReservedMinor ?? 0);
            const periodReservedMinor = Number(engagementPoolSnapshot.data()?.reservedMinor ?? 0);
            if (!Number.isSafeInteger(engagementReservedMinor)
                || engagementReservedMinor < reservedSettlement.poolMinor
                || !Number.isSafeInteger(periodReservedMinor)
                || periodReservedMinor < reservedSettlement.poolMinor) {
                throw new Error('invalid_engagement_reward_pool_balance');
            }
            const now = new Date().toISOString();
            transaction.set(poolRef, {
                engagementReservedMinor: engagementReservedMinor - reservedSettlement.poolMinor,
                updatedAt: now,
            }, { merge: true });
            transaction.set(engagementPoolRef, {
                reservedMinor: periodReservedMinor - reservedSettlement.poolMinor,
                updatedAt: now,
            }, { merge: true });
            transaction.set(settlementRef, {
                status: 'completed',
                totalUnits: allocation.totalUnits,
                recipientCount: positiveAllocations.length,
                completedAt: now,
                updatedAt: now,
            }, { merge: true });
        });

        return res.status(200).json({
            success: true,
            settlement: {
                period: parsed.data.period,
                status: 'completed',
                poolMinor: reservedSettlement.poolMinor,
                totalUnits: allocation.totalUnits,
                recipientCount: positiveAllocations.length,
                coinsCredited: reservedSettlement.poolMinor,
                alreadyProcessed: false,
            },
        });
    } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'no_cleared_revenue_pool') {
            return res.status(409).json({ success: false, error: 'no_cleared_revenue_pool' });
        }
        if (message === 'engagement_allocation_reference_conflict') {
            return res.status(409).json({ success: false, error: message });
        }
        console.error('/api/rewards/allocate-engagement-period error:', err);
        return respondWithFirestoreError(res, err, 'Failed to allocate monthly engagement earnings');
    }
});

app.get('/api/fantasy/me/profile', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const profileSnapshot = await getFirestoreDb().collection('users').doc(userId).get();
        const profile = profileSnapshot.data() || {};
        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        return res.status(200).json({
            success: true,
            profile: {
                displayName: typeof profile.displayName === 'string'
                    ? profile.displayName
                    : typeof claims?.name === 'string' && claims.name.trim()
                        ? claims.name.trim().slice(0, 48)
                        : 'New manager',
                bio: typeof profile.bio === 'string' ? profile.bio : '',
                payoutAddress: typeof profile.payoutAddress === 'string' ? profile.payoutAddress : '',
                payoutNetwork: profile.payoutNetwork === 'bnb-smart-chain-bep20-usdt'
                    ? profile.payoutNetwork
                    : '',
            },
        });
    } catch (err) {
        console.error('/api/fantasy/me/profile GET error:', err);
        return respondWithFirestoreError(res, err, 'Failed to fetch profile');
    }
});

app.put('/api/fantasy/me/profile', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = fantasyProfileSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_fantasy_profile' });
    }

    try {
        res.setHeader('Cache-Control', 'private, no-store');
        await getFirestoreDb().collection('users').doc(userId).set({
            displayName: parsed.data.displayName,
            bio: parsed.data.bio,
            payoutAddress: parsed.data.payoutAddress,
            payoutNetwork: parsed.data.payoutNetwork,
            updatedAt: new Date().toISOString(),
        }, { merge: true });
        return res.status(200).json({ success: true, profile: parsed.data });
    } catch (err) {
        console.error('/api/fantasy/me/profile PUT error:', err);
        return respondWithFirestoreError(res, err, 'Failed to save profile');
    }
});

app.get('/api/fantasy/me/progression', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const progress = await getFantasyUserProgress(userId);
        return res.status(200).json({ success: true, progress });
    } catch (err) {
        console.error('/api/fantasy/me/progression GET error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to fetch account progression');
    }
});

app.put('/api/fantasy/me/progression', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = fantasyProgressSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_fantasy_progression' });
    }
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const progress = await saveFantasyUserProgress(userId, parsed.data);
        return res.status(200).json({ success: true, progress });
    } catch (err) {
        console.error('/api/fantasy/me/progression PUT error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to save account progression');
    }
});

app.post('/api/fantasy/me/progression/import', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = fantasyProgressImportSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_guest_progression_import' });
    }
    res.setHeader('Cache-Control', 'private, no-store');

    try {
        const result = await importFantasyGuestProgress(
            userId,
            parsed.data.guestId,
            parsed.data.progress,
        );
        return res.status(200).json({ success: true, ...result });
    } catch (err) {
        console.error('/api/fantasy/me/progression import error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to import browser progression');
    }
});

app.get('/api/fantasy/managers', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const authUsers = [];
        let pageToken: string | undefined;
        do {
            const page = await getFirebaseAdminAuth().listUsers(1000, pageToken);
            authUsers.push(...page.users.filter((manager) => !manager.disabled));
            pageToken = page.pageToken;
        } while (pageToken);

        const firestore = getFirestoreDb();
        const profileNames = new Map<string, string>();
        for (let offset = 0; offset < authUsers.length; offset += 400) {
            const userBatch = authUsers.slice(offset, offset + 400);
            const profileSnapshots = await firestore.getAll(
                ...userBatch.map((manager) => firestore.collection('users').doc(manager.uid)),
            );
            profileSnapshots.forEach((snapshot, index) => {
                const displayName = snapshot.data()?.displayName;
                if (typeof displayName === 'string' && displayName.trim()) {
                    profileNames.set(userBatch[index].uid, displayName.trim().slice(0, 48));
                }
            });
        }

        const managers = authUsers
            .map((manager) => ({
                id: manager.uid,
                displayName: profileNames.get(manager.uid) || manager.displayName || 'New manager',
            }))
            .sort((left, right) => left.displayName.localeCompare(right.displayName));
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({ success: true, managers });
    } catch (err) {
        console.error('/api/fantasy/managers GET error:', err);
        return respondWithFirestoreError(res, err, 'Failed to load managers');
    }
});

app.get('/api/fantasy/leaderboard', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const leaderboard = await getFantasyLeaderboard();
        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        const authenticatedName = typeof claims?.name === 'string' ? claims.name.trim().slice(0, 64) : '';
        const existingNames = await getFantasyUserDisplayNames([userId]);
        if (!existingNames.has(userId) && authenticatedName) {
            await upsertFantasyUserProfile(userId, authenticatedName);
        }
        const namesById = await getFantasyUserDisplayNames([
            userId,
            ...leaderboard.rankings.map((manager) => manager.userId),
        ]);
        const rankings = leaderboard.rankings.map((manager) => {
            return {
                ...manager,
                name: namesById.get(manager.userId) || (manager.userId === userId ? authenticatedName : '') || 'Manager',
            };
        });

        return res.status(200).json({
            success: true,
            gameweek: leaderboard.gameweek,
            gameweekName: leaderboard.gameweekName,
            rankings,
        });
    } catch (err) {
        console.error('/api/fantasy/leaderboard GET error:', err);
        return res.status(503).json({ success: false, error: 'fantasy_leaderboard_unavailable' });
    }
});

app.get('/api/fantasy/managers/:managerId/gameweeks/:gameweek/lineup', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const managerId = req.params.managerId;
    const gameweek = Number(req.params.gameweek);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(managerId)
        || !/^\d+$/.test(req.params.gameweek)
        || !Number.isSafeInteger(gameweek)
        || gameweek < 1) {
        return res.status(400).json({ success: false, error: 'invalid_manager_gameweek' });
    }

    try {
        const { event, window } = await getFantasyGameweekContext(gameweek);
        const [pick, officialScores, namesById] = await Promise.all([
            getFantasyManagerGameweekPick(managerId, window),
            getOfficialGameweekScores(gameweek),
            getFantasyUserDisplayNames([managerId]),
        ]);
        if (!pick) {
            return res.status(404).json({ success: false, error: 'manager_lineup_not_found' });
        }

        const startingIds = new Set(pick.startingPlayerIds);
        const missingStarter = pick.players.find(
            (player) => startingIds.has(player.playerId)
                && !officialScores.pointsByPlayer.has(player.fplPlayerId),
        );
        if (missingStarter) {
            throw new Error(`Official points are missing for saved starter ${missingStarter.playerId}.`);
        }
        const players = pick.players.map((player) => {
            const isStarting = startingIds.has(player.playerId);
            const isCaptain = player.playerId === pick.captainId;
            const points = officialScores.pointsByPlayer.get(player.fplPlayerId) ?? null;
            return {
                playerId: player.playerId,
                name: player.name,
                position: player.position,
                team: player.team,
                points,
                isStarting,
                isCaptain,
                countedPoints: isStarting && points !== null ? points * (isCaptain ? 2 : 1) : 0,
            };
        });
        const totalPoints = players.reduce((total, player) => total + player.countedPoints, 0);

        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({
            success: true,
            managerId,
            managerName: namesById.get(managerId) || 'Manager',
            gameweek,
            gameweekName: event.name,
            isFinal: event.finished,
            formation: pick.formation,
            captainId: pick.captainId,
            totalPoints,
            players,
        });
    } catch (err) {
        console.error(`/api/fantasy/managers/${managerId}/gameweeks/${gameweek}/lineup GET error:`, err);
        return res.status(503).json({ success: false, error: 'manager_lineup_unavailable' });
    }
});

app.get('/api/fantasy/competitions/standings', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const now = new Date();
        const [weekly, monthEvents, archivedGameweeks] = await Promise.all([
            getFantasyLeaderboard(),
            getFantasyCurrentMonthGameweeks(now),
            listArchivedGameweeks(),
        ]);
        const archivedIds = new Set(archivedGameweeks.map(({ gameweek }) => gameweek));
        const monthlyGameweeks = monthEvents.filter(({ id }) => archivedIds.has(id));
        const archivedMonthlyScores = await Promise.all(
            monthlyGameweeks.map(({ id }) => getArchivedManagerGameweekScores(id)),
        );
        const monthlyScoreSets: Array<Array<{ userId: string; weeklyPoints: number }>> =
            archivedMonthlyScores.map((scores) => scores.map(({ userId, weeklyPoints }) => ({ userId, weeklyPoints })));
        const liveMonthlyGameweek = monthEvents.find(({ id }) => id === weekly.gameweek && !archivedIds.has(id));
        if (liveMonthlyGameweek) {
            monthlyScoreSets.push(weekly.rankings.map(({ userId, weeklyPoints }) => ({ userId, weeklyPoints })));
        }
        const scoredMonthlyGameweeks = [
            ...monthlyGameweeks,
            ...(liveMonthlyGameweek ? [liveMonthlyGameweek] : []),
        ];

        const monthlyRankings = rankMonthlyManagerScores(monthlyScoreSets);
        const allUserIds = [...new Set([
            ...weekly.rankings.map(({ userId }) => userId),
            ...monthlyRankings.map(({ userId }) => userId),
        ])];
        const namesById = await getFantasyUserDisplayNames(allUserIds);
        const weeklyRankings = weekly.rankings.map((manager) => ({
            ...manager,
            name: namesById.get(manager.userId) || 'Manager',
        }));
        const namedMonthlyRankings = monthlyRankings.map((manager) => ({
            ...manager,
            name: namesById.get(manager.userId) || 'Manager',
        }));
        const periodLabel = `${new Intl.DateTimeFormat('en-US', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        }).format(now)} (UTC)`;

        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({
            success: true,
            weekly: {
                gameweek: weekly.gameweek,
                gameweekName: weekly.gameweekName,
                isFinal: weekly.isFinal,
                rankings: weeklyRankings,
            },
            monthly: {
                periodLabel,
                gameweeks: scoredMonthlyGameweeks.map(({ id, name }) => ({ gameweek: id, gameweekName: name })),
                rankings: namedMonthlyRankings,
            },
        });
    } catch (err) {
        console.error('/api/fantasy/competitions/standings GET error:', err);
        return res.status(503).json({ success: false, error: 'fantasy_competition_standings_unavailable' });
    }
});

app.get("/api/fantasy/wagers", async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    res.setHeader("Cache-Control", "private, no-store");

    try {
        const db = getFirestoreDb();
        const [weeklySetup, monthlySetup, mySnapshot, incomingSnapshot] = await Promise.all([
            getWagerPoolSetup("weekly"),
            getWagerPoolSetup("monthly"),
            db.collection("fantasy_wagers").where("participantIds", "array-contains", userId).limit(50).get(),
            db.collection("fantasy_wagers").where("targetUid", "==", userId).limit(50).get(),
        ]);
        const wagerIds = new Set([
            ...mySnapshot.docs.map(({ id }) => id),
            ...incomingSnapshot.docs.map(({ id }) => id),
            ...(weeklySetup ? [weeklySetup.id] : []),
            ...(monthlySetup ? [monthlySetup.id] : []),
        ]);
        const wagerSnapshots = await Promise.all(
            [...wagerIds].map((id) => db.collection("fantasy_wagers").doc(id).get()),
        );
        for (const snapshot of wagerSnapshots) {
            if (!snapshot.exists) continue;
            await settleWagerIfFinal(mapWagerRecord(snapshot.id, snapshot.data() || {}));
        }

        const refreshedSnapshots = await Promise.all(
            [...wagerIds].map((id) => db.collection("fantasy_wagers").doc(id).get()),
        );
        const wagers = new Map<string, WagerRecord>();
        for (const snapshot of refreshedSnapshots) {
            if (snapshot.exists) wagers.set(snapshot.id, mapWagerRecord(snapshot.id, snapshot.data() || {}));
        }
        const renderPool = (setup: WagerPoolSetup | null) => {
            if (!setup) return null;
            const wager = wagers.get(setup.id);
            return {
                period: setup.period,
                periodKey: setup.periodKey,
                periodLabel: setup.periodLabel,
                id: setup.id,
                stakeMinor: wager?.stakeMinor ?? null,
                status: wager?.status ?? "open",
                participantsCount: wager?.participantIds.length ?? 0,
                joined: wager?.participantIds.includes(userId) ?? false,
                lockAt: setup.lockAt,
                acceptsEntries: Date.now() < Date.parse(setup.lockAt)
                    && (!wager || wager.status === "open")
                    && (wager?.participantIds.length ?? 0) < MAX_WAGER_POOL_PARTICIPANTS,
            };
        };
        const myWagers = [...wagers.values()]
            .filter((wager) => wager.participantIds.includes(userId))
            .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
            .map((wager) => ({
                ...summarizeWager(wager),
                canCancel: wager.kind === "pool"
                    ? wager.creatorUid === userId && wager.status === "open"
                    : wager.participantIds.includes(userId)
                        && (wager.status === "pending" || wager.status === "accepted"),
            }));
        const incoming = [...wagers.values()]
            .filter((wager) => wager.kind === "head_to_head"
                && wager.targetUid === userId && wager.status === "pending")
            .map(summarizeWager);

        return res.status(200).json({
            success: true,
            weeklyPool: renderPool(weeklySetup),
            monthlyPool: renderPool(monthlySetup),
            myWagers,
            incoming,
        });
    } catch (err) {
        console.error("/api/fantasy/wagers GET error:", err);
        return respondWithFirestoreError(res, err, "Failed to fetch wagers");
    }
});

app.post("/api/fantasy/wagers/pools/:period/join", async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = wagerStakeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: "invalid_wager_stake" });
    if (req.params.period !== "weekly" && req.params.period !== "monthly") {
        return res.status(400).json({ success: false, error: "invalid_wager_period" });
    }

    try {
        const period = req.params.period as WagerPeriod;
        const setup = await getWagerPoolSetup(period);
        if (!setup) return res.status(409).json({ success: false, error: "wager_period_unavailable" });
        if (Date.now() >= Date.parse(setup.lockAt)) {
            return res.status(409).json({ success: false, error: "wager_period_locked" });
        }
        const gameweek = setup.gameweek ?? setup.gameweeks[0];
        await loadWagerLineup(userId, gameweek);

        const db = getFirestoreDb();
        const wagerRef = db.collection("fantasy_wagers").doc(setup.id);
        const participantRef = wagerRef.collection("participants").doc(userId);
        const walletRef = db.collection("users").doc(userId).collection("wallets").doc("primary");
        const stakeEntryRef = db.collection("users").doc(userId).collection("ledger_entries")
            .doc(wagerEntryId(setup.id, userId, "stake"));
        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        const creatorName = typeof claims?.name === "string" && claims.name.trim()
            ? claims.name.trim().slice(0, 64)
            : "Manager";
        const now = new Date().toISOString();
        let alreadyJoined = false;

        await db.runTransaction(async (transaction) => {
            if (Date.now() >= Date.parse(setup.lockAt)) throw new Error("wager_period_locked");
            const [wagerSnapshot, participantSnapshot, walletSnapshot, entrySnapshot] = await Promise.all([
                transaction.get(wagerRef),
                transaction.get(participantRef),
                transaction.get(walletRef),
                transaction.get(stakeEntryRef),
            ]);
            if (participantSnapshot.exists) {
                const priorStake = parseWagerStake(participantSnapshot.data()?.stake);
                if (priorStake.amountMinor !== parsed.data.stakeMinor) throw new Error("wager_stake_mismatch");
                alreadyJoined = true;
                return;
            }
            if (entrySnapshot.exists) throw new Error("wager_ledger_mismatch");
            if (wagerSnapshot.exists) {
                const wager = mapWagerRecord(setup.id, wagerSnapshot.data() || {});
                if (wager.kind !== "pool" || wager.period !== period) throw new Error("wager_period_mismatch");
                if (wager.status !== "open") throw new Error("wager_not_open");
                if (wager.stakeMinor !== parsed.data.stakeMinor) throw new Error("wager_stake_mismatch");
                if (wager.participantIds.length >= MAX_WAGER_POOL_PARTICIPANTS) {
                    throw new Error("wager_pool_full");
                }
            }
            if (!walletSnapshot.exists) throw new Error("wallet_not_found");

            const wallet = walletSnapshot.data() || {};
            const reserved = reserveWagerStake(wallet, parsed.data.stakeMinor);
            const participantIds = wagerSnapshot.exists
                ? mapWagerRecord(setup.id, wagerSnapshot.data() || {}).participantIds
                : [];
            participantIds.push(userId);
            transaction.set(walletRef, { ...reserved.wallet, updatedAt: now }, { merge: true });
            transaction.create(stakeEntryRef, {
                type: "WAGER_STAKE_DEBIT",
                source: "fantasy_wager",
                referenceId: setup.id,
                amountMinor: parsed.data.stakeMinor,
                coinStake: reserved.stake.coinStake,
                earningsStakeMinor: reserved.stake.earningsStakeMinor,
                currency: typeof wallet.currency === "string" ? wallet.currency : "USD",
                currencyExponent: Number.isInteger(wallet.currencyExponent) ? wallet.currencyExponent : 2,
                createdAt: now,
            });
            transaction.create(participantRef, {
                uid: userId,
                stake: reserved.stake,
                joinedAt: now,
            });
            if (!wagerSnapshot.exists) {
                transaction.create(wagerRef, {
                    id: setup.id,
                    kind: "pool",
                    period,
                    periodKey: setup.periodKey,
                    periodLabel: setup.periodLabel,
                    stakeMinor: parsed.data.stakeMinor,
                    status: "open",
                    participantIds,
                    ...(setup.gameweek ? { gameweek: setup.gameweek } : {}),
                    gameweeks: setup.gameweeks,
                    lockAt: setup.lockAt,
                    creatorUid: userId,
                    creatorName,
                    createdAt: now,
                    updatedAt: now,
                });
            } else {
                transaction.update(wagerRef, { participantIds, updatedAt: now });
            }
        });

        return res.status(alreadyJoined ? 200 : 201).json({
            success: true,
            wagerId: setup.id,
            alreadyJoined,
        });
    } catch (err) {
        const message = err instanceof Error ? err.message : "";
        const conflict = [
            "wager_period_locked",
            "wager_stake_mismatch",
            "wager_period_mismatch",
            "wager_not_open",
            "wager_pool_full",
            "wager_ledger_mismatch",
            "insufficient_coin_balance",
            "invalid_funded_coin_balance",
            "insufficient_available_earnings",
            "wallet_not_found",
            "wager_lineup_not_confirmed",
        ];
        if (conflict.includes(message)) {
            return res.status(message === "wager_lineup_not_confirmed" ? 409 : 409)
                .json({ success: false, error: message });
        }
        console.error("/api/fantasy/wagers/pools/:period/join POST error:", err);
        return respondWithFirestoreError(res, err, "Failed to join wager pool");
    }
});

app.post("/api/fantasy/wagers/head-to-head", async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = headToHeadWagerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: "invalid_head_to_head_wager" });
    if (parsed.data.opponentId === userId) {
        return res.status(400).json({ success: false, error: "cannot_wager_against_self" });
    }

    try {
        if (!await isFantasyManager(parsed.data.opponentId)) {
            return res.status(404).json({ success: false, error: "opponent_not_found" });
        }
        const event = await getChallengeGameweek();
        const context = await getFantasyGameweekContext(event.id);
        if (Date.now() >= Date.parse(context.window.deadline)) {
            return res.status(409).json({ success: false, error: "wager_period_locked" });
        }
        const lineup = await loadWagerLineup(userId, event.id);
        const names = await getFantasyUserDisplayNames([parsed.data.opponentId]);
        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        const creatorName = typeof claims?.name === "string" && claims.name.trim()
            ? claims.name.trim().slice(0, 64)
            : "Manager";
        const targetName = names.get(parsed.data.opponentId) || "Manager";
        const wagerId = `h2h_${createHash("sha256")
            .update(`${userId}:${parsed.data.idempotencyKey}`).digest("hex").slice(0, 40)}`;
        const db = getFirestoreDb();
        const wagerRef = db.collection("fantasy_wagers").doc(wagerId);
        const participantRef = wagerRef.collection("participants").doc(userId);
        const walletRef = db.collection("users").doc(userId).collection("wallets").doc("primary");
        const stakeEntryRef = db.collection("users").doc(userId).collection("ledger_entries")
            .doc(wagerEntryId(wagerId, userId, "stake"));
        const now = new Date().toISOString();
        let alreadyCreated = false;

        await db.runTransaction(async (transaction) => {
            if (Date.now() >= Date.parse(context.window.deadline)) throw new Error("wager_period_locked");
            const [wagerSnapshot, participantSnapshot, walletSnapshot, entrySnapshot] = await Promise.all([
                transaction.get(wagerRef),
                transaction.get(participantRef),
                transaction.get(walletRef),
                transaction.get(stakeEntryRef),
            ]);
            if (wagerSnapshot.exists) {
                const prior = mapWagerRecord(wagerId, wagerSnapshot.data() || {});
                if (prior.creatorUid !== userId || prior.targetUid !== parsed.data.opponentId
                    || prior.stakeMinor !== parsed.data.stakeMinor) {
                    throw new Error("wager_idempotency_key_reused");
                }
                alreadyCreated = true;
                return;
            }
            if (participantSnapshot.exists || entrySnapshot.exists) throw new Error("wager_ledger_mismatch");
            if (!walletSnapshot.exists) throw new Error("wallet_not_found");

            const wallet = walletSnapshot.data() || {};
            const reserved = reserveWagerStake(wallet, parsed.data.stakeMinor);
            transaction.set(walletRef, { ...reserved.wallet, updatedAt: now }, { merge: true });
            transaction.create(stakeEntryRef, {
                type: "WAGER_STAKE_DEBIT",
                source: "fantasy_wager",
                referenceId: wagerId,
                amountMinor: parsed.data.stakeMinor,
                coinStake: reserved.stake.coinStake,
                earningsStakeMinor: reserved.stake.earningsStakeMinor,
                currency: typeof wallet.currency === "string" ? wallet.currency : "USD",
                currencyExponent: Number.isInteger(wallet.currencyExponent) ? wallet.currencyExponent : 2,
                createdAt: now,
            });
            transaction.create(participantRef, {
                uid: userId,
                stake: reserved.stake,
                lineup,
                joinedAt: now,
            });
            transaction.create(wagerRef, {
                id: wagerId,
                kind: "head_to_head",
                period: "head_to_head",
                periodLabel: event.name,
                gameweek: event.id,
                stakeMinor: parsed.data.stakeMinor,
                status: "pending",
                participantIds: [userId],
                lockAt: context.window.deadline,
                creatorUid: userId,
                creatorName,
                targetUid: parsed.data.opponentId,
                targetName,
                createdAt: now,
                updatedAt: now,
            });
        });

        return res.status(alreadyCreated ? 200 : 201).json({
            success: true,
            wagerId,
            alreadyCreated,
        });
    } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if ([
            "wager_period_locked",
            "wager_lineup_not_confirmed",
            "wager_idempotency_key_reused",
            "wager_ledger_mismatch",
            "wallet_not_found",
            "insufficient_coin_balance",
            "invalid_funded_coin_balance",
            "insufficient_available_earnings",
        ].includes(message)) {
            return res.status(409).json({ success: false, error: message });
        }
        console.error("/api/fantasy/wagers/head-to-head POST error:", err);
        return respondWithFirestoreError(res, err, "Failed to create head-to-head wager");
    }
});

app.post("/api/fantasy/wagers/:wagerId/respond", async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    const parsed = wagerResponseSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: "invalid_wager_response" });

    try {
        const db = getFirestoreDb();
        const wagerRef = db.collection("fantasy_wagers").doc(req.params.wagerId);
        const wagerSnapshot = await wagerRef.get();
        if (!wagerSnapshot.exists) return res.status(404).json({ success: false, error: "wager_not_found" });
        const wager = mapWagerRecord(req.params.wagerId, wagerSnapshot.data() || {});
        if (wager.kind !== "head_to_head" || wager.targetUid !== userId) {
            return res.status(403).json({ success: false, error: "wager_response_forbidden" });
        }
        if (wager.status !== "pending") {
            return res.status(409).json({ success: false, error: "wager_already_resolved" });
        }
        if (parsed.data.decision === "declined") {
            await finalizeWager({
                wagerId: wager.id,
                allowedStatuses: ["pending"],
                status: "cancelled",
                refund: true,
                result: "declined_refunded",
            });
            return res.status(200).json({ success: true, status: "declined" });
        }

        if (!wager.gameweek || !wager.lockAt || Date.now() >= Date.parse(wager.lockAt)) {
            return res.status(409).json({ success: false, error: "wager_period_locked" });
        }
        const lineup = await loadWagerLineup(userId, wager.gameweek);
        const participantRef = wagerRef.collection("participants").doc(userId);
        const challengerRef = wagerRef.collection("participants").doc(wager.creatorUid);
        const walletRef = db.collection("users").doc(userId).collection("wallets").doc("primary");
        const stakeEntryRef = db.collection("users").doc(userId).collection("ledger_entries")
            .doc(wagerEntryId(wager.id, userId, "stake"));
        const now = new Date().toISOString();

        await db.runTransaction(async (transaction) => {
            if (Date.now() >= Date.parse(wager.lockAt || "")) throw new Error("wager_period_locked");
            const [currentWagerSnapshot, participantSnapshot, challengerSnapshot, walletSnapshot, entrySnapshot] =
                await Promise.all([
                    transaction.get(wagerRef),
                    transaction.get(participantRef),
                    transaction.get(challengerRef),
                    transaction.get(walletRef),
                    transaction.get(stakeEntryRef),
                ]);
            if (!currentWagerSnapshot.exists) throw new Error("wager_not_found");
            const currentWager = mapWagerRecord(wager.id, currentWagerSnapshot.data() || {});
            if (currentWager.targetUid !== userId) throw new Error("wager_response_forbidden");
            if (currentWager.status !== "pending") throw new Error("wager_already_resolved");
            if (participantSnapshot.exists || entrySnapshot.exists) throw new Error("wager_ledger_mismatch");
            if (!challengerSnapshot.exists || !walletSnapshot.exists) throw new Error("wager_data_unavailable");

            const wallet = walletSnapshot.data() || {};
            const reserved = reserveWagerStake(wallet, currentWager.stakeMinor);
            const participantIds = [...currentWager.participantIds, userId];
            transaction.set(walletRef, { ...reserved.wallet, updatedAt: now }, { merge: true });
            transaction.create(stakeEntryRef, {
                type: "WAGER_STAKE_DEBIT",
                source: "fantasy_wager",
                referenceId: wager.id,
                amountMinor: currentWager.stakeMinor,
                coinStake: reserved.stake.coinStake,
                earningsStakeMinor: reserved.stake.earningsStakeMinor,
                currency: typeof wallet.currency === "string" ? wallet.currency : "USD",
                currencyExponent: Number.isInteger(wallet.currencyExponent) ? wallet.currencyExponent : 2,
                createdAt: now,
            });
            transaction.create(participantRef, {
                uid: userId,
                stake: reserved.stake,
                lineup,
                joinedAt: now,
            });
            transaction.update(wagerRef, {
                status: "accepted",
                participantIds,
                acceptedAt: now,
                updatedAt: now,
            });
        });
        return res.status(200).json({ success: true, status: "accepted" });
    } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if ([
            "wager_period_locked",
            "wager_lineup_not_confirmed",
            "wager_already_resolved",
            "wager_response_forbidden",
            "wager_ledger_mismatch",
            "wager_data_unavailable",
            "wallet_not_found",
            "insufficient_coin_balance",
            "invalid_funded_coin_balance",
            "insufficient_available_earnings",
        ].includes(message)) {
            return res.status(409).json({ success: false, error: message });
        }
        console.error("/api/fantasy/wagers/:wagerId/respond POST error:", err);
        return respondWithFirestoreError(res, err, "Failed to respond to wager");
    }
});

app.post("/api/fantasy/wagers/:wagerId/cancel", async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const db = getFirestoreDb();
        const wagerSnapshot = await db.collection("fantasy_wagers").doc(req.params.wagerId).get();
        if (!wagerSnapshot.exists) return res.status(404).json({ success: false, error: "wager_not_found" });
        const wager = mapWagerRecord(req.params.wagerId, wagerSnapshot.data() || {});
        const canCancel = wager.kind === "pool"
            ? wager.creatorUid === userId
            : wager.participantIds.includes(userId);
        if (!canCancel) return res.status(403).json({ success: false, error: "wager_cancel_forbidden" });
        const allowedStatuses: WagerRecord["status"][] = wager.kind === "pool"
            ? ["open"]
            : wager.status === "pending" ? ["pending"] : ["accepted"];
        if (!allowedStatuses.includes(wager.status)) {
            return res.status(409).json({ success: false, error: "wager_not_cancellable" });
        }
        if (wager.lockAt && Date.now() >= Date.parse(wager.lockAt)) {
            return res.status(409).json({ success: false, error: "wager_period_locked" });
        }
        await finalizeWager({
            wagerId: wager.id,
            allowedStatuses: [...allowedStatuses],
            status: "cancelled",
            refund: true,
            result: "cancelled_by_creator",
            requireBeforeLock: true,
        });
        return res.status(200).json({ success: true, status: "cancelled" });
    } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if ([
            "wager_state_changed",
            "wager_period_locked",
            "insufficient_wager_escrow",
            "wallet_not_found",
        ].includes(message)) {
            return res.status(409).json({ success: false, error: message });
        }
        console.error("/api/fantasy/wagers/:wagerId/cancel POST error:", err);
        return respondWithFirestoreError(res, err, "Failed to cancel wager");
    }
});

app.get('/api/fantasy/history', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const gameweeks = await listArchivedGameweeks();
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({ success: true, gameweeks });
    } catch (err) {
        console.error('/api/fantasy/history GET error:', err);
        return res.status(503).json({ success: false, error: 'fantasy_history_unavailable' });
    }
});

app.get('/api/fantasy/history/:gameweek/scores', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const gameweek = Number(req.params.gameweek);
    if (!/^\d+$/.test(req.params.gameweek) || !Number.isSafeInteger(gameweek) || gameweek < 1) {
        return res.status(400).json({ success: false, error: 'invalid_gameweek' });
    }

    try {
        const scores = await getArchivedGameweekScores(gameweek);
        if (scores.length === 0) {
            return res.status(404).json({ success: false, error: 'gameweek_history_not_found' });
        }
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({ success: true, gameweek, scores });
    } catch (err) {
        console.error(`/api/fantasy/history/${gameweek}/scores GET error:`, err);
        return res.status(503).json({ success: false, error: 'fantasy_history_unavailable' });
    }
});

app.get('/api/fantasy/history/:gameweek/managers', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const gameweek = Number(req.params.gameweek);
    if (!/^\d+$/.test(req.params.gameweek) || !Number.isSafeInteger(gameweek) || gameweek < 1) {
        return res.status(400).json({ success: false, error: 'invalid_gameweek' });
    }

    try {
        const scores = await getArchivedManagerGameweekScores(gameweek);
        const namesById = await getFantasyUserDisplayNames(scores.map((score) => score.userId));
        const rankings = scores.map((score) => ({
            ...score,
            name: namesById.get(score.userId) || 'Manager',
        }));
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).json({ success: true, gameweek, rankings });
    } catch (err) {
        console.error(`/api/fantasy/history/${gameweek}/managers GET error:`, err);
        return res.status(503).json({ success: false, error: 'fantasy_history_unavailable' });
    }
});

app.get('/api/forum/posts', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;
    res.setHeader('Cache-Control', 'private, no-store');

    const limit = req.query.limit === undefined ? 100 : Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ success: false, error: 'invalid_post_limit' });
    }

    try {
        const posts = await listFantasyForumPosts(limit);
        return res.status(200).json({ success: true, posts });
    } catch (err) {
        console.error('/api/forum/posts GET error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to fetch forum posts');
    }
});

app.post('/api/forum/posts', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = forumPostSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_forum_post' });
    }

    try {
        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        const savedNames = await getFantasyUserDisplayNames([userId]);
        const storedProfile = await getFirestoreDb().collection('users').doc(userId).get();
        const storedDisplayName = storedProfile.data()?.displayName;
        const claimedName = typeof claims?.name === 'string' && claims.name.trim()
            ? claims.name.trim().slice(0, 64)
            : 'Manager';
        const authorName = typeof storedDisplayName === 'string' && storedDisplayName.trim()
            ? storedDisplayName.trim().slice(0, 64)
            : savedNames.get(userId) || claimedName;
        if (!savedNames.has(userId) && typeof claims?.name === 'string') {
            await upsertFantasyUserProfile(userId, authorName);
        }
        const post = await createFantasyForumPost({
            authorId: userId,
            authorName,
            room: parsed.data.room,
            text: parsed.data.text,
        });
        return res.status(201).json({ success: true, post });
    } catch (err) {
        console.error('/api/forum/posts POST error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to create forum post');
    }
});

app.get('/api/forum/posts/:postId/replies', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const replies = await listFantasyForumReplies(req.params.postId);
        if (replies === null) {
            return res.status(404).json({ success: false, error: 'forum_post_not_found' });
        }
        return res.status(200).json({ success: true, replies });
    } catch (err) {
        console.error('/api/forum/posts/:postId/replies GET error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to fetch forum replies');
    }
});

app.post('/api/forum/posts/:postId/replies', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = forumReplySchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_forum_reply' });
    }

    try {
        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        const storedProfile = await getFirestoreDb().collection('users').doc(userId).get();
        const storedDisplayName = storedProfile.data()?.displayName;
        const authorName = typeof storedDisplayName === 'string' && storedDisplayName.trim()
            ? storedDisplayName.trim().slice(0, 64)
            : typeof claims?.name === 'string' && claims.name.trim()
            ? claims.name.trim().slice(0, 64)
            : 'Manager';
        if (typeof claims?.name === 'string') await upsertFantasyUserProfile(userId, authorName);
        const reply = await createFantasyForumReply({
            postId: req.params.postId,
            authorId: userId,
            authorName,
            text: parsed.data.text,
            mentions: [...new Set(parsed.data.text.match(/@[a-zA-Z0-9_.-]{1,64}/g) || [])],
            replyToId: parsed.data.replyToId || null,
        });
        return res.status(201).json({ success: true, reply });
    } catch (err) {
        if (err instanceof Error && err.message === 'forum_post_not_found') {
            return res.status(404).json({ success: false, error: 'forum_post_not_found' });
        }
        console.error('/api/forum/posts/:postId/replies POST error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to create forum reply');
    }
});

app.get('/api/fantasy/challenges', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    try {
        const challenges = await listFantasyChallenges(userId);
        const acceptedChallenges = [...challenges.incoming, ...challenges.outgoing]
            .filter((challenge) => challenge.status === 'accepted' && !challenge.finalScore);
        const gameweeks = [...new Set(acceptedChallenges.flatMap(({ gameweek }) =>
            typeof gameweek === 'number' && Number.isInteger(gameweek) ? [gameweek] : []))];
        const scoresByGameweek = new Map<number, Awaited<ReturnType<typeof getOfficialGameweekScores>>>();
        await Promise.all(gameweeks.map(async (gameweek) => {
            try {
                scoresByGameweek.set(gameweek, await getOfficialGameweekScores(gameweek));
            } catch (error) {
                console.warn(`Unable to load official scores for challenge gameweek ${gameweek}:`, error);
            }
        }));
        const finalizeScores = async (items: typeof challenges.incoming) => Promise.all(items.map(async (challenge) => {
                const scores = challenge.gameweek === undefined
                    ? undefined
                    : scoresByGameweek.get(challenge.gameweek);
                let score = challenge.finalScore;
                if (challenge.status === 'accepted' && !score && scores
                    && challenge.challengerLineup && challenge.targetLineup) {
                    try {
                        const computed = resolveChallengeScore(
                            scores.gameweek,
                            scores.gameweekName,
                            scores.isFinal,
                            calculateChallengeLineupPoints(challenge.challengerLineup, scores.pointsByPlayer),
                            calculateChallengeLineupPoints(challenge.targetLineup, scores.pointsByPlayer),
                        );
                        score = computed;
                        if (computed.result === 'won' || computed.result === 'lost' || computed.result === 'draw') {
                            score = await saveFantasyChallengeScore(challenge.id, computed) || computed;
                        }
                    } catch (error) {
                        console.warn(`Unable to calculate score for challenge ${challenge.id}:`, error);
                    }
                }
                return {
                    ...challenge,
                    ...(challenge.status === 'accepted' && score ? { score } : {}),
                    ...(challenge.status === 'accepted' && !score ? {
                        scoreStatus: !challenge.challengerLineup || !challenge.targetLineup
                            ? 'lineup_snapshot_unavailable'
                            : scores ? 'score_calculation_unavailable' : 'official_scores_unavailable',
                    } : {}),
                };
            }));
        return res.status(200).json({
            success: true,
            incoming: await finalizeScores(challenges.incoming),
            outgoing: await finalizeScores(challenges.outgoing),
        });
    } catch (err) {
        console.error('/api/fantasy/challenges GET error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to fetch challenges');
    }
});

app.post('/api/fantasy/challenges', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = createChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_challenge' });
    }
    if (parsed.data.opponentId === userId) {
        return res.status(400).json({ success: false, error: 'cannot_challenge_self' });
    }

    try {
        if (!await isFantasyManager(parsed.data.opponentId)) {
            return res.status(404).json({ success: false, error: 'opponent_not_found' });
        }
        if (parsed.data.sourcePostId) {
            if (!await forumPostExists(parsed.data.sourcePostId)) {
                return res.status(404).json({ success: false, error: 'source_post_not_found' });
            }
        }

        const claims = res.locals.firebaseUser as { name?: unknown } | undefined;
        const challengerName = typeof claims?.name === 'string' && claims.name.trim()
            ? claims.name.trim().slice(0, 64)
            : 'Manager';
        if (typeof claims?.name === 'string') await upsertFantasyUserProfile(userId, challengerName);
        const names = await getFantasyUserDisplayNames([parsed.data.opponentId]);
        const challenge = await createFantasyChallenge({
            challengerUid: userId,
            challengerName,
            targetUid: parsed.data.opponentId,
            targetName: names.get(parsed.data.opponentId) || 'Manager',
            sourcePostId: parsed.data.sourcePostId || null,
        });
        return res.status(201).json({ success: true, challenge });
    } catch (err) {
        console.error('/api/fantasy/challenges POST error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to create challenge');
    }
});

app.post('/api/fantasy/challenges/:challengeId/respond', async (req: Request, res: Response) => {
    const userId = await requireFirebaseUser(req, res);
    if (!userId) return;

    const parsed = respondToChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'invalid_challenge_response' });
    }

    try {
        const challenge = await getFantasyChallenge(req.params.challengeId);
        if (!challenge) return res.status(404).json({ success: false, error: 'challenge_not_found' });
        if (challenge.targetUid !== userId) {
            return res.status(403).json({ success: false, error: 'challenge_response_forbidden' });
        }
        if (challenge.status !== 'pending') {
            return res.status(409).json({ success: false, error: 'challenge_already_resolved' });
        }

        let acceptanceData: ChallengeAcceptance | undefined;
        if (parsed.data.decision === 'accepted') {
            const gameweek = await getChallengeGameweek();
            const { window } = await getFantasyGameweekContext(gameweek.id);
            const confirmedPicks = await listConfirmedStartingPlayers(window);
            const challengerLineup = confirmedPicks
                .filter((pick) => pick.userId === challenge.challengerUid)
                .map((pick) => ({ fplPlayerId: pick.fplPlayerId, isCaptain: pick.isCaptain }));
            const targetLineup = confirmedPicks
                .filter((pick) => pick.userId === userId)
                .map((pick) => ({ fplPlayerId: pick.fplPlayerId, isCaptain: pick.isCaptain }));
            const isValidLineup = (lineup: ChallengeLineupPick[]) =>
                lineup.length === 11 && lineup.filter((pick) => pick.isCaptain).length === 1;
            if (!isValidLineup(challengerLineup)) {
                return res.status(409).json({ success: false, error: 'challenger_lineup_not_confirmed' });
            }
            if (!isValidLineup(targetLineup)) {
                return res.status(409).json({ success: false, error: 'target_lineup_not_confirmed' });
            }
            acceptanceData = {
                gameweek: gameweek.id,
                gameweekName: gameweek.name,
                challengerLineup,
                targetLineup,
            };
        }
        const result = await respondToFantasyChallenge(
            req.params.challengeId,
            userId,
            parsed.data.decision,
            acceptanceData,
        );
        if (result === 'not_found') return res.status(404).json({ success: false, error: 'challenge_not_found' });
        if (result === 'not_allowed') return res.status(403).json({ success: false, error: 'challenge_response_forbidden' });
        if (result === 'already_resolved') return res.status(409).json({ success: false, error: 'challenge_already_resolved' });
        return res.status(200).json({ success: true, status: parsed.data.decision });
    } catch (err) {
        console.error('/api/fantasy/challenges/:challengeId/respond error:', err);
        return respondWithFantasySqlError(res, err, 'Failed to respond to challenge');
    }
});

app.get("/constructor/mdrs-ui", (req: Request, res: Response) => {
    if (!hasConstructorAccess(req)) return res.status(404).end();
    res.type("text/html").send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Local MDRS Designer</title>
    <style>
        body { font-family: Inter, system-ui, sans-serif; margin: 0; padding: 1.5rem; background: #0f172a; color: #e2e8f0; }
        .container { max-width: 980px; margin: 0 auto; }
        h1 { margin-bottom: 0.5rem; }
        .panel { background: #111827; border: 1px solid #334155; border-radius: 16px; padding: 1.25rem; margin-bottom: 1rem; }
        label { display: block; margin-top: 1rem; font-weight: 600; color: #cbd5e1; }
        input, textarea, select { width: 100%; border: 1px solid #334155; border-radius: 12px; background: #0f172a; color: #e2e8f0; padding: 0.75rem; margin-top: 0.5rem; font: inherit; }
        textarea { min-height: 140px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
        button { margin-top: 1rem; border: none; border-radius: 999px; background: #38bdf8; color: #0f172a; font-weight: 700; padding: 0.9rem 1.4rem; cursor: pointer; }
        button:hover { background: #0ea5e9; }
        pre { background: #020617; color: #cbd5e1; padding: 1rem; border-radius: 14px; overflow-x: auto; max-height: 420px; }
        .subtitle { color: #94a3b8; margin-top: 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Local MDRS Designer</h1>
        <p class="subtitle">Run MDRS functions using the local MCP bridge and preview the result instantly.</p>

        <div class="panel">
            <label for="bridgeUrl">Bridge URL</label>
            <input id="bridgeUrl" value="http://127.0.0.1:9090" />

            <label for="token">Access token</label>
            <input id="token" placeholder="Server-managed" value="" readonly />

            <label for="functionName">MDRS Function</label>
            <select id="functionName">
                <option value="machine-driven-reality-synthesis">machine-driven-reality-synthesis</option>
                <option value="multimodal-dynamic-reality-synthesis">multimodal-dynamic-reality-synthesis</option>
            </select>

            <label for="payload">Payload (JSON)</label>
            <textarea id="payload">{
    "input": "Design a collaborative local IDE-style MCP bridge with session awareness.",
    "mode": "architect"
}</textarea>

            <label for="context">Context (JSON)</label>
            <textarea id="context">{
    "user": "developer",
    "purpose": "show design output"
}</textarea>

            <label for="sessionId">Session ID (optional)</label>
            <input id="sessionId" placeholder="session id to preserve workflow state" />

            <button id="runButton">Run MDRS</button>
        </div>

        <div class="panel">
            <h2>Result</h2>
            <pre id="output">Press Run MDRS to execute and display the response.</pre>
        </div>
    </div>

    <script>
        const output = document.getElementById("output");
        const runButton = document.getElementById("runButton");
        const bridgeUrlInput = document.getElementById("bridgeUrl");
        const tokenInput = document.getElementById("token");
        const functionNameInput = document.getElementById("functionName");
        const payloadInput = document.getElementById("payload");
        const contextInput = document.getElementById("context");
        const sessionIdInput = document.getElementById("sessionId");

        // Session helpers
        const createSessionBtn = document.createElement('button');
        createSessionBtn.textContent = 'Create Session';
        createSessionBtn.style.marginLeft = '0.5rem';
        const sessionRow = sessionIdInput.parentElement;
        if (sessionRow) sessionRow.appendChild(createSessionBtn);

        createSessionBtn.addEventListener('click', async () => {
            try {
                const resp = await fetch('/constructor/api/session/create', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: 'ui-session', context: { createdBy: 'mdrs-ui' } }),
                });
                const body = await resp.json();
                if (body && body.id) {
                    sessionIdInput.value = body.id;
                    localStorage.setItem('mdrs.sessionId', body.id);
                } else if (body && body.sessionId) {
                    sessionIdInput.value = body.sessionId;
                    localStorage.setItem('mdrs.sessionId', body.sessionId);
                }
            } catch (e) {
                output.textContent = 'Failed to create session: ' + String(e);
            }
        });

        // Restore saved session
        const saved = localStorage.getItem('mdrs.sessionId');
        if (saved) sessionIdInput.value = saved;

        runButton.addEventListener("click", async () => {
            output.textContent = "Running MDRS...";
            let payload;
            let context;
            try {
                payload = JSON.parse(payloadInput.value);
                context = JSON.parse(contextInput.value);
            } catch (err) {
                output.textContent = "JSON parsing error: " + (err instanceof Error ? err.message : String(err));
                return;
            }

            const request = {
                functionName: functionNameInput.value,
                payload,
                context,
                sessionId: sessionIdInput.value || undefined,
            };

            try {
                const response = await fetch('/constructor/api/mdrs', {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(request),
                });

                const body = await response.json();
                // Pretty render
                const parts = [];
                parts.push('Function: ' + (body.functionName || request.functionName));
                if (body.result && body.result.summary) parts.push('Summary: ' + body.result.summary);
                if (body.result && body.result.payload) parts.push('Payload:\\n' + JSON.stringify(body.result.payload, null, 2));
                if (!body.result && body.payload) parts.push('Payload:\\n' + JSON.stringify(body.payload, null, 2));
                parts.push('Success: ' + body.success);
                parts.push('Timestamp: ' + (body.timestamp || ''));
                output.textContent = parts.join('\\n\\n');

                if (body.sessionId) {
                    sessionIdInput.value = body.sessionId;
                    localStorage.setItem('mdrs.sessionId', body.sessionId);
                }
            } catch (err) {
                output.textContent = "Request failed: " + (err instanceof Error ? err.message : String(err));
            }
        });
    </script>
</body>
</html>
`);
});

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
        console.warn("JSON parse error from client");
        return res.status(400).json({ error: "invalid_json" });
    }

    console.error("Unhandled error:", err);
    return res.status(500).json({ error: "internal_server_error" });
});

function respondWithFirestoreError(res: Response, err: unknown, fallbackMessage: string): Response {
    const message = err instanceof Error ? err.message : String(err);
    const normalized = message.toLowerCase();
    const status = isFirestoreAvailabilityIssue(normalized) ? 503 : 500;
    const error = status === 503 ? "firestore_unavailable" : "request_failed";

    return res.status(status).json({
        success: false,
        error,
        message: message || fallbackMessage,
    });
}

function respondWithFantasySqlError(res: Response, err: unknown, fallbackMessage: string): Response {
    const message = err instanceof Error ? err.message : String(err);
    const normalized = message.toLowerCase();
    const unavailable = /database_url|econnrefused|econnreset|enotfound|etimedout|timeout|57p01|08000/.test(normalized);
    const status = unavailable ? 503 : 500;

    return res.status(status).json({
        success: false,
        error: unavailable ? "fantasy_database_unavailable" : "fantasy_database_error",
        message: message || fallbackMessage,
    });
}

function isFirestoreAvailabilityIssue(message: string): boolean {
    return /firestore .*failed|failed to initialize firebase|firebase_credentials|google_application_credentials|permission-denied|unavailable|deadline-exceeded|no firebase app/.test(message);
}

export default app;

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    app.listen(port, host, () => {
        console.log(`Express server listening on http://localhost:${port}`);
        startWithdrawalQueueReconciler();
        startEngagementSettlementWorker(port);
        startWagerSettlementWorker();
        try {
            const routes: string[] = [];
            app._router.stack.forEach((layer: any) => {
                if (layer.route && layer.route.path) {
                    const methods = Object.keys(layer.route.methods).join(',').toUpperCase();
                    routes.push(`${methods} ${layer.route.path}`);
                }
            });
            console.log('Registered routes:\n' + routes.join('\n'));
        } catch (e) {
            console.warn('Failed to enumerate routes', e);
        }
    });
}
