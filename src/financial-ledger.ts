import { convertGameCreditsToUsdMinor } from "./conversion-policy.js";

export type LedgerType = "USER_VAULT" | "PLATFORM_REVENUE";

export interface EarningsLedger {
    availableEarningsMinor: number;
    lockedEarningsMinor: number;
    escrowedWagersMinor: number;
    pendingWithdrawalMinor: number;
    paidOutMinor: number;
    currency: string;
    currencyExponent: number;
}

export interface FundedCoinWallet extends Partial<EarningsLedger> {
    coins?: number;
    fundedCoins?: number;
    [key: string]: unknown;
}

export interface LedgerEntry {
    ledger_type: LedgerType;
    accountId: string;
    referenceId: string;
    amountMinor: number;
    currency: string;
    currencyExponent: number;
    createdAt: string;
}

export const MIN_WITHDRAWAL_MINOR_UNITS = 300;
export const NATIVE_ACTIVITY_COINS_PER_EVENT = 1;
const CONTEST_POOL_SHARES = [
    { key: "firstPlaceMinor", basisPoints: 5_000 },
    { key: "secondPlaceMinor", basisPoints: 3_000 },
    { key: "thirdPlaceMinor", basisPoints: 1_500 },
    { key: "enterpriseShareMinor", basisPoints: 500 },
] as const;

export interface ContestPoolAllocation {
    grossPoolMinor: number;
    firstPlaceMinor: number;
    secondPlaceMinor: number;
    thirdPlaceMinor: number;
    enterpriseShareMinor: number;
}

export function allocateContestGrossPool(grossPoolMinor: number): ContestPoolAllocation {
    if (!Number.isSafeInteger(grossPoolMinor) || grossPoolMinor <= 0) {
        throw new Error("invalid_contest_pool");
    }

    const denominator = 10_000n;
    const pool = BigInt(grossPoolMinor);
    const shares = CONTEST_POOL_SHARES.map(({ key, basisPoints }, order) => {
        const numerator = pool * BigInt(basisPoints);
        return {
            key,
            order,
            amount: numerator / denominator,
            remainder: numerator % denominator,
        };
    });

    const allocated = shares.reduce((sum, share) => sum + share.amount, 0n);
    const remainderUnits = Number(pool - allocated);
    [...shares]
        .sort((left, right) => {
            if (left.remainder !== right.remainder) {
                return left.remainder > right.remainder ? -1 : 1;
            }
            return left.order - right.order;
        })
        .slice(0, remainderUnits)
        .forEach((share) => {
            share.amount += 1n;
        });

    return {
        grossPoolMinor,
        firstPlaceMinor: Number(shares[0].amount),
        secondPlaceMinor: Number(shares[1].amount),
        thirdPlaceMinor: Number(shares[2].amount),
        enterpriseShareMinor: Number(shares[3].amount),
    };
}

function validateLedger(ledger: EarningsLedger): void {
    if (!/^[A-Z]{3}$/.test(ledger.currency)) {
        throw new Error("invalid_currency");
    }
    if (!Number.isInteger(ledger.currencyExponent) || ledger.currencyExponent < 0 || ledger.currencyExponent > 6) {
        throw new Error("invalid_currency_exponent");
    }
    for (const field of [
        "availableEarningsMinor",
        "lockedEarningsMinor",
        "escrowedWagersMinor",
        "pendingWithdrawalMinor",
        "paidOutMinor",
    ] as const) {
        const amount = ledger[field];
        if (!Number.isSafeInteger(amount) || amount < 0) {
            throw new Error(`invalid_${field}`);
        }
    }
}

export function parseEarningsLedger(value: unknown): EarningsLedger {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("invalid_earnings_ledger");
    }

    const record = value as Record<string, unknown>;
    if (typeof record.currency !== "string") {
        throw new Error("invalid_currency");
    }
    if (typeof record.currencyExponent !== "number") {
        throw new Error("invalid_currency_exponent");
    }

    const readAmount = (field: string): number => {
        const amount = record[field];
        if (typeof amount !== "number") {
            throw new Error(`invalid_${field}`);
        }
        return amount;
    };

    const ledger: EarningsLedger = {
        availableEarningsMinor: readAmount("availableEarningsMinor"),
        lockedEarningsMinor: readAmount("lockedEarningsMinor"),
        escrowedWagersMinor: readAmount("escrowedWagersMinor"),
        pendingWithdrawalMinor: readAmount("pendingWithdrawalMinor"),
        paidOutMinor: readAmount("paidOutMinor"),
        currency: record.currency,
        currencyExponent: record.currencyExponent,
    };
    validateLedger(ledger);
    return ledger;
}

function validateAmount(amountMinor: number): void {
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
        throw new Error("invalid_amount");
    }
}

function addMinorUnits(left: number, right: number): number {
    const sum = left + right;
    if (!Number.isSafeInteger(sum)) {
        throw new Error("ledger_amount_overflow");
    }
    return sum;
}

export function reserveWithdrawal(ledger: EarningsLedger, amountMinor: number): EarningsLedger {
    validateLedger(ledger);
    validateAmount(amountMinor);
    if (amountMinor < MIN_WITHDRAWAL_MINOR_UNITS) {
        throw new Error("below_minimum_withdrawal");
    }
    if (ledger.availableEarningsMinor < amountMinor) {
        throw new Error("insufficient_available_earnings");
    }

    return {
        ...ledger,
        availableEarningsMinor: ledger.availableEarningsMinor - amountMinor,
        pendingWithdrawalMinor: addMinorUnits(ledger.pendingWithdrawalMinor, amountMinor),
    };
}

export function creditFundedCoins(wallet: FundedCoinWallet, amountMinor: number): FundedCoinWallet {
    validateAmount(amountMinor);
    const coins = wallet.coins ?? 0;
    const fundedCoins = wallet.fundedCoins ?? 0;
    if (!Number.isSafeInteger(coins) || coins < 0) throw new Error("invalid_coin_balance");
    if (!Number.isSafeInteger(fundedCoins) || fundedCoins < 0) throw new Error("invalid_funded_coin_balance");
    const ledger = parseEarningsLedger({
        availableEarningsMinor: wallet.availableEarningsMinor ?? 0,
        lockedEarningsMinor: wallet.lockedEarningsMinor ?? 0,
        escrowedWagersMinor: wallet.escrowedWagersMinor ?? 0,
        pendingWithdrawalMinor: wallet.pendingWithdrawalMinor ?? 0,
        paidOutMinor: wallet.paidOutMinor ?? 0,
        currency: wallet.currency ?? "USD",
        currencyExponent: wallet.currencyExponent ?? 2,
    });
    return {
        ...wallet,
        coins: addMinorUnits(coins, amountMinor),
        fundedCoins: addMinorUnits(fundedCoins, amountMinor),
        ...ledger,
    };
}

export function creditNativeActivityCoin(wallet: FundedCoinWallet): FundedCoinWallet {
    return creditFundedCoins(wallet, NATIVE_ACTIVITY_COINS_PER_EVENT);
}
export function convertFundedCoins(
    wallet: FundedCoinWallet,
    amountCoins: number,
): { wallet: FundedCoinWallet; ledger: EarningsLedger; amountMinor: number } {
    validateAmount(amountCoins);
    const coins = wallet.coins;
    const fundedCoins = wallet.fundedCoins;
    if (!Number.isSafeInteger(coins) || (coins ?? -1) < 0) throw new Error("invalid_coin_balance");
    if (!Number.isSafeInteger(fundedCoins) || (fundedCoins ?? -1) < 0) {
        throw new Error("invalid_funded_coin_balance");
    }
    if ((fundedCoins ?? 0) < amountCoins) throw new Error("insufficient_funded_coins");
    if ((coins ?? 0) < amountCoins) throw new Error("insufficient_coin_balance");

    const ledger = parseEarningsLedger({
        availableEarningsMinor: wallet.availableEarningsMinor ?? 0,
        lockedEarningsMinor: wallet.lockedEarningsMinor ?? 0,
        escrowedWagersMinor: wallet.escrowedWagersMinor ?? 0,
        pendingWithdrawalMinor: wallet.pendingWithdrawalMinor ?? 0,
        paidOutMinor: wallet.paidOutMinor ?? 0,
        currency: wallet.currency ?? "USD",
        currencyExponent: wallet.currencyExponent ?? 2,
    });
    return {
        wallet: {
            ...wallet,
            coins: (coins ?? 0) - amountCoins,
            fundedCoins: (fundedCoins ?? 0) - amountCoins,
        },
        ledger: {
            ...ledger,
            availableEarningsMinor: addMinorUnits(
                ledger.availableEarningsMinor,
                convertGameCreditsToUsdMinor(amountCoins),
            ),
        },
        amountMinor: convertGameCreditsToUsdMinor(amountCoins),
    };
}

export function releaseWithdrawal(ledger: EarningsLedger, amountMinor: number): EarningsLedger {
    validateLedger(ledger);
    validateAmount(amountMinor);
    if (ledger.pendingWithdrawalMinor < amountMinor) {
        throw new Error("insufficient_pending_withdrawal");
    }

    return {
        ...ledger,
        availableEarningsMinor: addMinorUnits(ledger.availableEarningsMinor, amountMinor),
        pendingWithdrawalMinor: ledger.pendingWithdrawalMinor - amountMinor,
    };
}

export function completeWithdrawal(ledger: EarningsLedger, amountMinor: number): EarningsLedger {
    validateLedger(ledger);
    validateAmount(amountMinor);
    if (ledger.pendingWithdrawalMinor < amountMinor) {
        throw new Error("insufficient_pending_withdrawal");
    }

    return {
        ...ledger,
        pendingWithdrawalMinor: ledger.pendingWithdrawalMinor - amountMinor,
        paidOutMinor: addMinorUnits(ledger.paidOutMinor, amountMinor),
    };
}
