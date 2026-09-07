export const MIN_WITHDRAWAL_MINOR_UNITS = 500;

export type WalletBalances = {
    availableEarningsMinor: number;
    lockedEarningsMinor: number;
    escrowedWagersMinor: number;
    pendingWithdrawalMinor: number;
    paidOutMinor: number;
};

export const EMPTY_WALLET_BALANCES: WalletBalances = {
    availableEarningsMinor: 0,
    lockedEarningsMinor: 0,
    escrowedWagersMinor: 0,
    pendingWithdrawalMinor: 0,
    paidOutMinor: 0,
};

export function assertMinorUnits(value: number, fieldName: string): void {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error(`${fieldName} must be a non-negative integer minor-unit amount`);
    }
}

export function normalizeWalletBalances(data: Record<string, unknown>): WalletBalances {
    const balances: WalletBalances = {
        availableEarningsMinor: Number(data.availableEarningsMinor ?? 0),
        lockedEarningsMinor: Number(data.lockedEarningsMinor ?? 0),
        escrowedWagersMinor: Number(data.escrowedWagersMinor ?? 0),
        pendingWithdrawalMinor: Number(data.pendingWithdrawalMinor ?? 0),
        paidOutMinor: Number(data.paidOutMinor ?? 0),
    };

    for (const [fieldName, value] of Object.entries(balances)) {
        assertMinorUnits(value, fieldName);
    }

    return balances;
}

export function reserveWithdrawal(
    data: Record<string, unknown>,
    amountMinor: number,
): WalletBalances {
    assertMinorUnits(amountMinor, "amountMinor");
    if (amountMinor < MIN_WITHDRAWAL_MINOR_UNITS) {
        throw new Error("withdrawal_minimum_not_met");
    }

    const balances = normalizeWalletBalances(data);
    if (balances.availableEarningsMinor < amountMinor) {
        throw new Error("insufficient_available_earnings");
    }

    return {
        ...balances,
        availableEarningsMinor: balances.availableEarningsMinor - amountMinor,
        pendingWithdrawalMinor: balances.pendingWithdrawalMinor + amountMinor,
    };
}

export function releaseWithdrawal(
    data: Record<string, unknown>,
    amountMinor: number,
): WalletBalances {
    const balances = normalizeWalletBalances(data);
    if (balances.pendingWithdrawalMinor < amountMinor) {
        throw new Error("pending_withdrawal_balance_mismatch");
    }

    return {
        ...balances,
        availableEarningsMinor: balances.availableEarningsMinor + amountMinor,
        pendingWithdrawalMinor: balances.pendingWithdrawalMinor - amountMinor,
    };
}

export function completeWithdrawal(
    data: Record<string, unknown>,
    amountMinor: number,
): WalletBalances {
    const balances = normalizeWalletBalances(data);
    if (balances.pendingWithdrawalMinor < amountMinor) {
        throw new Error("pending_withdrawal_balance_mismatch");
    }

    return {
        ...balances,
        pendingWithdrawalMinor: balances.pendingWithdrawalMinor - amountMinor,
        paidOutMinor: balances.paidOutMinor + amountMinor,
    };
}
