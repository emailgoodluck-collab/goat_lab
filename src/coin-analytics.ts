export interface UtcWeek {
    start: string;
    end: string;
}

export function getUtcWeek(referenceDate = new Date()): UtcWeek {
    const timestamp = referenceDate.getTime();
    if (!Number.isFinite(timestamp)) throw new Error("invalid_week_reference_date");

    const date = new Date(timestamp);
    const daysSinceMonday = (date.getUTCDay() + 6) % 7;
    const startTimestamp = Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate() - daysSinceMonday,
    );
    return {
        start: new Date(startTimestamp).toISOString(),
        end: new Date(startTimestamp + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
}

export function roundCoinActivitySummary(activityCount: number): number {
    if (!Number.isSafeInteger(activityCount) || activityCount < 0) {
        throw new Error("invalid_activity_count");
    }
    return Math.floor(activityCount / 100) * 100;
}
