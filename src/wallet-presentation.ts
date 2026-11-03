import {
    AUTHORITATIVE_CONVERSION_POLICY,
    convertGameCreditsToUsdMinor,
    previewGameCreditConversion,
} from "./conversion-policy.js";
import { roundCoinActivitySummary, type UtcWeek } from "./coin-analytics.js";

const CLIENT_WALLET_FIELDS = [
    "availableEarningsMinor",
    "lockedEarningsMinor",
    "escrowedWagersMinor",
    "pendingWithdrawalMinor",
    "paidOutMinor",
    "currency",
    "currencyExponent",
    "updatedAt",
] as const;

const HIDDEN_COIN_LEDGER_TYPES = new Set([
    "NATIVE_ACTIVITY_CREDIT",
    "ACTIVITY_REWARD_CREDIT",
    "ACTIVITY_REWARD_CAPPED",
    "FUNDED_REWARD_CREDIT",
    "ENGAGEMENT_EARNINGS_CREDIT",
]);

export function createWalletPresentation(
    storedWallet: Record<string, unknown>,
    weeklyActivityCount: number,
    week: UtcWeek,
) {
    const wallet = Object.fromEntries(
        CLIENT_WALLET_FIELDS
            .filter((field) => Object.prototype.hasOwnProperty.call(storedWallet, field))
            .map((field) => [field, storedWallet[field]]),
    );
    const fundedCoins = typeof storedWallet.fundedCoins === "number"
        && Number.isSafeInteger(storedWallet.fundedCoins)
        && storedWallet.fundedCoins >= 0
        ? storedWallet.fundedCoins
        : 0;
    const coins = typeof storedWallet.coins === "number"
        && Number.isSafeInteger(storedWallet.coins)
        && storedWallet.coins >= 0
        ? storedWallet.coins
        : 0;
    const availableEarningsMinor = typeof storedWallet.availableEarningsMinor === "number"
        && Number.isSafeInteger(storedWallet.availableEarningsMinor)
        && storedWallet.availableEarningsMinor >= 0
        ? storedWallet.availableEarningsMinor
        : 0;
    const withdrawalCapacityMinor = availableEarningsMinor
        + (coins > 0 ? convertGameCreditsToUsdMinor(coins) : 0);
    if (!Number.isSafeInteger(withdrawalCapacityMinor)) {
        throw new Error("withdrawal_capacity_overflow");
    }

    const conversionPreview = previewGameCreditConversion(fundedCoins);
    return {
        wallet: {
            ...wallet,
            conversionPreview: {
                eligibleForConversion: conversionPreview.available
                    && fundedCoins >= AUTHORITATIVE_CONVERSION_POLICY.minimumWithdrawalCredits,
                minimumWithdrawalCredits: conversionPreview.minimumWithdrawalCredits,
            },
            withdrawalEligible: withdrawalCapacityMinor >= 300,
        },
        analyticsSummary: {
            weeklyCoinTotal: roundCoinActivitySummary(weeklyActivityCount),
            weekStart: week.start,
            weekEnd: week.end,
        },
    };
}

export function projectWalletLedgerEntry(id: string, data: Record<string, unknown>) {
    const type = typeof data.type === "string" ? data.type : "UNKNOWN";
    if (HIDDEN_COIN_LEDGER_TYPES.has(type)) return null;

    return {
        id,
        type,
        source: typeof data.source === "string" ? data.source : null,
        referenceId: typeof data.referenceId === "string" ? data.referenceId : null,
        amountMinor: Number.isSafeInteger(data.amountMinor) ? data.amountMinor : 0,
        coinStake: Number.isSafeInteger(data.coinStake) ? data.coinStake : null,
        earningsStakeMinor: Number.isSafeInteger(data.earningsStakeMinor) ? data.earningsStakeMinor : null,
        wagerStakeMinor: Number.isSafeInteger(data.wagerStakeMinor) ? data.wagerStakeMinor : null,
        officialScore: Number.isSafeInteger(data.officialScore) ? data.officialScore : null,
        currency: typeof data.currency === "string" ? data.currency : "USD",
        currencyExponent: Number.isInteger(data.currencyExponent) ? data.currencyExponent : 2,
        createdAt: typeof data.createdAt === "string" ? data.createdAt : null,
    };
}
