export const USDT_DECIMALS = 18;
export const USDT_BASE_UNITS_PER_TOKEN = 10n ** BigInt(USDT_DECIMALS);

export const AUTHORITATIVE_CONVERSION_POLICY = Object.freeze({
    enabled: true,
    baseCurrency: "GAME_CREDITS",
    targetToken: "USDT",
    network: "Binance Smart Chain (BSC)",
    creditsPerUsdt: 100,
    minimumWithdrawalCredits: 1_000,
    maxDailyOutflowUsdtBaseUnits: 500_000n * USDT_BASE_UNITS_PER_TOKEN,
});

const USDT_BASE_UNITS_PER_CREDIT =
    USDT_BASE_UNITS_PER_TOKEN / BigInt(AUTHORITATIVE_CONVERSION_POLICY.creditsPerUsdt);
const USD_MINOR_PER_TOKEN = 10 ** 2;

export function convertGameCreditsToUsdMinor(gameCredits: unknown): number {
    if (
        typeof gameCredits !== "number" ||
        !Number.isSafeInteger(gameCredits) ||
        gameCredits <= 0
    ) {
        throw new Error("invalid_game_credits");
    }
    if (USD_MINOR_PER_TOKEN % AUTHORITATIVE_CONVERSION_POLICY.creditsPerUsdt !== 0) {
        throw new Error("conversion_rate_not_representable_in_usd_minor_units");
    }
    const minorUnits = gameCredits * (USD_MINOR_PER_TOKEN / AUTHORITATIVE_CONVERSION_POLICY.creditsPerUsdt);
    if (!Number.isSafeInteger(minorUnits)) throw new Error("conversion_amount_overflow");
    return minorUnits;
}

export interface ConversionPreview {
    available: boolean;
    errorCode?: "invalid_game_credits";
    gameCredits?: number;
    usdtAmount?: string;
    usdtBaseUnits?: string;
    minimumWithdrawalCredits: number;
    minimumWithdrawalUsdt: string;
    eligibleForWithdrawal?: boolean;
    withdrawalsEnabled: false;
}

export function calculateAuthoritativeSettlement(gameCredits: unknown): {
    gameCredits: number;
    usdtPayableBaseUnits: bigint;
} {
    if (!AUTHORITATIVE_CONVERSION_POLICY.enabled) {
        throw new Error("conversion_policy_disabled");
    }
    if (
        typeof gameCredits !== "number" ||
        !Number.isSafeInteger(gameCredits) ||
        gameCredits < AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits
    ) {
        throw new Error("below_minimum_or_invalid_game_credits");
    }

    return {
        gameCredits,
        usdtPayableBaseUnits: BigInt(gameCredits) * USDT_BASE_UNITS_PER_CREDIT,
    };
}

function formatUsdt(baseUnits: bigint): string {
    const whole = baseUnits / USDT_BASE_UNITS_PER_TOKEN;
    const fractional = (baseUnits % USDT_BASE_UNITS_PER_TOKEN)
        .toString()
        .padStart(USDT_DECIMALS, "0")
        .slice(0, 2);
    return `${whole}.${fractional}`;
}

export function previewGameCreditConversion(gameCredits: unknown): ConversionPreview {
    if (
        typeof gameCredits !== "number" ||
        !Number.isSafeInteger(gameCredits) ||
        gameCredits < 0
    ) {
        return {
            available: false,
            errorCode: "invalid_game_credits",
            minimumWithdrawalCredits: AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits,
            minimumWithdrawalUsdt: formatUsdt(
                BigInt(AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits) *
                    USDT_BASE_UNITS_PER_CREDIT,
            ),
            withdrawalsEnabled: false,
        };
    }

    const usdtBaseUnits = BigInt(gameCredits) * USDT_BASE_UNITS_PER_CREDIT;
    return {
        available: true,
        gameCredits,
        usdtAmount: formatUsdt(usdtBaseUnits),
        usdtBaseUnits: usdtBaseUnits.toString(),
        minimumWithdrawalCredits: AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits,
        minimumWithdrawalUsdt: formatUsdt(
            BigInt(AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits) *
                USDT_BASE_UNITS_PER_CREDIT,
        ),
        eligibleForWithdrawal: gameCredits >= AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits,
        withdrawalsEnabled: false,
    };
}

export function assertDailyOutflowWithinPolicy(
    alreadySettledBaseUnits: bigint,
    additionalBaseUnits: bigint,
): void {
    if (alreadySettledBaseUnits < 0n || additionalBaseUnits <= 0n) {
        throw new Error("invalid_daily_outflow_amount");
    }
    if (
        alreadySettledBaseUnits + additionalBaseUnits >
        AUTHORITATIVE_CONVERSION_POLICY.maxDailyOutflowUsdtBaseUnits
    ) {
        throw new Error("daily_outflow_limit_exceeded");
    }
}
