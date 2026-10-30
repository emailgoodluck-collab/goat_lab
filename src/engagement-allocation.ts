export interface EngagementUnits {
    userId: string;
    units: number;
}

export interface EngagementAllocation {
    userId: string;
    units: number;
    amountMinor: number;
}

export interface EngagementPoolAllocation {
    poolMinor: number;
    totalUnits: number;
    allocations: EngagementAllocation[];
}

export function allocateEngagementPool(
    poolMinor: number,
    participants: EngagementUnits[],
): EngagementPoolAllocation {
    if (!Number.isSafeInteger(poolMinor) || poolMinor < 0) {
        throw new Error("invalid_engagement_pool");
    }

    const seenUsers = new Set<string>();
    const eligible = participants.filter(({ userId, units }) => {
        if (!userId.trim() || seenUsers.has(userId)) {
            throw new Error("invalid_engagement_participant");
        }
        seenUsers.add(userId);
        if (!Number.isSafeInteger(units) || units < 0) {
            throw new Error("invalid_engagement_units");
        }
        return units > 0;
    });

    const totalUnits = eligible.reduce((total, participant) => total + BigInt(participant.units), 0n);
    if (totalUnits > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error("engagement_units_overflow");
    }
    if (totalUnits === 0n || poolMinor === 0) {
        return {
            poolMinor,
            totalUnits: Number(totalUnits),
            allocations: [],
        };
    }

    const pool = BigInt(poolMinor);
    const shares = eligible.map(({ userId, units }) => {
        const numerator = pool * BigInt(units);
        return {
            userId,
            units,
            amount: numerator / totalUnits,
            remainder: numerator % totalUnits,
        };
    });
    const allocated = shares.reduce((total, share) => total + share.amount, 0n);
    const remainderMinor = Number(pool - allocated);

    [...shares]
        .sort((left, right) => {
            if (left.remainder !== right.remainder) {
                return left.remainder > right.remainder ? -1 : 1;
            }
            return left.userId < right.userId ? -1 : left.userId > right.userId ? 1 : 0;
        })
        .slice(0, remainderMinor)
        .forEach((share) => {
            share.amount += 1n;
        });

    return {
        poolMinor,
        totalUnits: Number(totalUnits),
        allocations: shares
            .map(({ userId, units, amount }) => ({
                userId,
                units,
                amountMinor: Number(amount),
            }))
            .sort((left, right) => left.userId < right.userId ? -1 : left.userId > right.userId ? 1 : 0),
    };
}
