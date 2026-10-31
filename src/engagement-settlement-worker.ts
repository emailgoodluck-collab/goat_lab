import { getFirestoreDb } from "./firebase-admin.js";
import { getFinishedGameweeks } from "./fpl-sync.js";

const SETTLEMENT_INTERVAL_MS = 15 * 60 * 1000;

function configuredSeasonKey(): string {
    return (process.env.FANTASY_SEASON_KEY || "2026/27").replaceAll("/", "-");
}

function gameweekPeriodId(gameweek: number): string {
    return `gw-${configuredSeasonKey()}-${gameweek}`;
}

export function startEngagementSettlementWorker(port: number): void {
    const token = process.env.REWARD_RECONCILIATION_TOKEN?.trim();
    if (!token) {
        console.error("Engagement settlement worker not started: REWARD_RECONCILIATION_TOKEN is not configured.");
        return;
    }

    let running = false;
    const run = async () => {
        if (running) return;
        running = true;
        try {
            const finishedGameweeks = await getFinishedGameweeks();
            if (finishedGameweeks.length === 0) return;

            const db = getFirestoreDb();
            const pools = await db.collection("engagement_reward_pools").get();
            const fundedPeriods = new Set(
                pools.docs
                    .filter((document) => {
                        const amount = Number(document.data().availableMinor ?? 0);
                        return Number.isSafeInteger(amount) && amount > 0;
                    })
                    .map((document) => document.id),
            );

            for (const { gameweek, deadlineTime } of finishedGameweeks) {
                const period = gameweekPeriodId(gameweek);
                const windowRef = db.collection("engagement_period_windows").doc(period);
                await db.runTransaction(async (transaction) => {
                    const snapshot = await transaction.get(windowRef);
                    if (snapshot.exists) return;
                    const startsAt = new Date(deadlineTime);
                    const endsAt = new Date();
                    if (endsAt <= startsAt) return;
                    transaction.create(windowRef, {
                        period,
                        gameweek,
                        startsAt: startsAt.toISOString(),
                        endsAt: endsAt.toISOString(),
                        closureSource: "official_fpl_finished_event",
                        createdAt: endsAt.toISOString(),
                    });
                });

                const priorSettlement = await db
                    .collection("engagement_reward_settlements")
                    .doc(period)
                    .get();
                const priorStatus = priorSettlement.data()?.status;
                if (priorStatus === "completed" || priorStatus === "no_activity") continue;
                if (!fundedPeriods.has(period) && priorStatus !== "reserved") continue;

                const response = await fetch(
                    `http://127.0.0.1:${port}/api/rewards/allocate-engagement-period`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "X-Reward-Reconciliation-Token": token,
                        },
                        body: JSON.stringify({ period }),
                        signal: AbortSignal.timeout(30_000),
                    },
                );
                const responseBody = await response.text();
                if (!response.ok) {
                    throw new Error(
                        `weekly_engagement_settlement_failed:${period}:${response.status}:${responseBody.slice(0, 256)}`,
                    );
                }
                console.info(`Weekly engagement settlement checked for ${period}: ${responseBody}`);
            }
        } catch (error) {
            console.error("Engagement settlement worker run failed:", error);
        } finally {
            running = false;
        }
    };

    const timer = setInterval(() => {
        void run();
    }, SETTLEMENT_INTERVAL_MS);
    timer.unref();
    void run();
    console.info(`Engagement settlement worker started; polling every ${SETTLEMENT_INTERVAL_MS}ms.`);
}
